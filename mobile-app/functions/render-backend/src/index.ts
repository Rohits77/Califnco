import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { cert, getApp, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import Razorpay from 'razorpay';
import { getAdminRetryCorsHeaders, getAdminRetryCorsRejectionReason } from './admin-retry-cors.js';
import { createEmailJsOrderSender, deliverOrderConfirmationEmail, handleAdminOrderEmailRetry, type ManualOrderEmailRetryStore, type OrderEmailFailureReason, type OrderEmailTemplateParams } from './order-email.js';
import { processPaymentWebhookDelivery } from './payment-webhook.js';

type CheckoutItem = { productId: string; quantity: number };
type DeliveryAddress = { name: string; phone: string; line: string; city: string; postalCode: string };
type OrderLine = { productId: string; name: string; brand: string; quantity: number; unitPrice: number };
type CheckoutPayload = { requestId: string; items: CheckoutItem[]; address: DeliveryAddress };
type JsonRecord = Record<string, unknown>;

const projectId = process.env.FIREBASE_PROJECT_ID?.trim().toLowerCase();
const serviceAccountValue = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;
const razorpayWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? '';
const adminPanelOrigin = (() => {
  const configuredOrigin = process.env.ADMIN_PANEL_ORIGIN?.trim();
  if (!configuredOrigin) return '';
  try {
    const url = new URL(configuredOrigin);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : '';
  } catch { return ''; }
})();
const adminRetryPath = '/api/admin/order-confirmation/retry';

if (!projectId || !serviceAccountValue || !razorpayKeyId || !razorpayKeySecret || !razorpayWebhookSecret) {
  throw new Error('Required Firebase and Razorpay server environment is missing.');
}
if (!razorpayKeyId.startsWith('rzp_test_')) throw new Error('Checkout must use Razorpay Test Mode credentials.');

const parsedServiceAccount: unknown = JSON.parse(serviceAccountValue);
if (!isRecord(parsedServiceAccount)
  || typeof parsedServiceAccount.project_id !== 'string'
  || typeof parsedServiceAccount.client_email !== 'string'
  || typeof parsedServiceAccount.private_key !== 'string') {
  throw new Error('Firebase service-account JSON is missing required fields.');
}
const serviceAccountProjectId = parsedServiceAccount.project_id.trim().toLowerCase();
if (!projectId || serviceAccountProjectId !== projectId) {
  throw new Error('Firebase service account project does not match FIREBASE_PROJECT_ID.');
}
const serviceAccount: ServiceAccount = {
  projectId: serviceAccountProjectId,
  clientEmail: parsedServiceAccount.client_email.trim(),
  privateKey: parsedServiceAccount.private_key.replace(/\\n/g, '\n'),
};
const firebaseApp = getApps().length ? getApp() : initializeApp({ credential: cert(serviceAccount), projectId });
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const razorpay = new Razorpay({ key_id: razorpayKeyId, key_secret: razorpayKeySecret });
const emailJsOrderSender = createEmailJsOrderSender({
  serviceId: process.env.EMAILJS_SERVICE_ID,
  templateId: process.env.EMAILJS_ORDER_TEMPLATE_ID,
  publicKey: process.env.EMAILJS_PUBLIC_KEY,
  privateKey: process.env.EMAILJS_PRIVATE_KEY,
});

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeRazorpayErrorDetails(error: unknown): JsonRecord {
  const outer = isRecord(error) ? error : {};
  const apiError = isRecord(outer.error) ? outer.error : {};
  const status = outer.statusCode ?? outer.status ?? apiError.statusCode;
  const secrets = [razorpayKeyId, razorpayKeySecret, razorpayWebhookSecret, serviceAccount.privateKey];
  const safeText = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined;
    let text = value
      .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/gi, '[REDACTED_PRIVATE_KEY]')
      .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
      .replace(/\beyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED_TOKEN]')
      .replace(/rzp_(?:test|live)_[A-Za-z0-9]+/gi, '[REDACTED_RAZORPAY_KEY]')
      .replace(/[\r\n\t]+/g, ' ');
    for (const secret of secrets) {
      if (secret) text = text.split(secret).join('[REDACTED]');
    }
    return text.slice(0, 300);
  };
  return {
    httpStatus: typeof status === 'number' ? status : undefined,
    errorCode: safeText(apiError.code ?? outer.code),
    description: safeText(apiError.description ?? outer.description),
  };
}

function sendJson(response: ServerResponse, status: number, data: JsonRecord) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(data));
}

async function loadOrderEmailTemplateParams(orderId: string): Promise<OrderEmailTemplateParams | null> {
  const orderSnapshot = await db.collection('orders').doc(orderId).get();
  if (!orderSnapshot.exists) return null;
  const order = orderSnapshot.data()!;
  if (order.paymentStatus !== 'paid' || order.status !== 'confirmed' || typeof order.userId !== 'string'
    || typeof order.total !== 'number' || !Number.isSafeInteger(order.total)) return null;

  const userSnapshot = await db.collection('users').doc(order.userId).get();
  const profile = userSnapshot.data();
  if (!userSnapshot.exists || !profile || typeof profile.email !== 'string' || !profile.email.trim()) return null;

  const lines = Array.isArray(order.items) ? order.items.filter((line): line is JsonRecord => isRecord(line)) : [];
  if (!lines.length || lines.some((line) => typeof line.productId !== 'string' || !line.productId
    || typeof line.name !== 'string' || typeof line.quantity !== 'number' || !Number.isSafeInteger(line.quantity) || line.quantity < 1
    || typeof line.unitPrice !== 'number' || !Number.isSafeInteger(line.unitPrice) || line.unitPrice < 0)) return null;
  const products = await db.getAll(...lines.map((line) => db.collection('products').doc(line.productId as string)));
  const productById = new Map(products.map((snapshot) => [snapshot.id, snapshot.data()]));
  const deliveryAddress = isRecord(order.deliveryAddress) ? order.deliveryAddress : {};
  const customerName = typeof profile.displayName === 'string' && profile.displayName.trim()
    ? profile.displayName.trim()
    : typeof deliveryAddress.name === 'string' && deliveryAddress.name.trim() ? deliveryAddress.name.trim() : 'Customer';
  const amountOrZero = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;

  return {
    to_email: profile.email.trim(),
    customer_name: customerName,
    order_id: orderSnapshot.id,
    orders: lines.map((line) => {
      const product = productById.get(line.productId as string);
      return {
        image_url: typeof product?.imageUrl === 'string' ? product.imageUrl : '',
        name: line.name as string,
        units: line.quantity as number,
        price: line.unitPrice as number,
      };
    }),
    cost: {
      shipping: amountOrZero(order.shipping),
      tax: amountOrZero(order.tax),
      total: order.total,
    },
  };
}

const orderEmailStore: ManualOrderEmailRetryStore = {
  async claim(orderId) {
    const notificationRef = db.collection('orderConfirmationEmails').doc(orderId);
    return db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(notificationRef);
      if (!snapshot.exists || snapshot.data()?.status !== 'pending') return false;
      transaction.update(notificationRef, {
        status: 'sending', attemptedAt: FieldValue.serverTimestamp(), failureReason: FieldValue.delete(),
      });
      return true;
    });
  },
  async claimManualRetry(orderId) {
    const orderRef = db.collection('orders').doc(orderId);
    const notificationRef = db.collection('orderConfirmationEmails').doc(orderId);
    return db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) return 'order_not_found';
      const order = orderSnapshot.data()!;
      if (order.paymentStatus !== 'paid') return 'order_not_paid';
      if (order.status !== 'confirmed' && order.status !== 'shipped') return 'order_not_confirmed';

      const notificationSnapshot = await transaction.get(notificationRef);
      if (!notificationSnapshot.exists) return 'notification_not_found';
      const notification = notificationSnapshot.data()!;
      if (notification.status !== 'failed') return 'notification_not_failed';
      if (notification.manualRetryUsed === true) return 'manual_retry_already_used';

      transaction.update(notificationRef, {
        status: 'sending', manualRetryUsed: true,
        manualRetryAt: FieldValue.serverTimestamp(), attemptedAt: FieldValue.serverTimestamp(),
        failureReason: FieldValue.delete(), failureHttpStatus: FieldValue.delete(),
      });
      return 'claimed';
    });
  },
  loadTemplateParams: loadOrderEmailTemplateParams,
  async mark(orderId, status, reason?: OrderEmailFailureReason, httpStatus?: number) {
    const notificationRef = db.collection('orderConfirmationEmails').doc(orderId);
    await notificationRef.set({
      status,
      failureReason: reason ?? FieldValue.delete(),
      failureHttpStatus: httpStatus ?? FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
      ...(status === 'sent' ? { sentAt: FieldValue.serverTimestamp() } : {}),
    }, { merge: true });
  },
};

async function sendOrderConfirmationEmail(orderId: string) {
  await deliverOrderConfirmationEmail(orderId, orderEmailStore, emailJsOrderSender);
}

async function handleManualOrderEmailRetry(request: IncomingMessage, response: ServerResponse) {
  let body: unknown;
  try { body = JSON.parse((await readBody(request)).toString('utf8')); }
  catch { sendJson(response, 400, { error: 'Invalid retry request.' }); return; }

  const result = await handleAdminOrderEmailRetry(
    request.headers.authorization,
    body,
    async (token) => {
      const decoded = await auth.verifyIdToken(token, true);
      return { admin: decoded.admin };
    },
    orderEmailStore,
    emailJsOrderSender,
  );
  sendJson(response, result.httpStatus, result.body);
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 128_000) throw new Error('Request body is too large.');
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function parseCheckout(body: unknown): CheckoutPayload | null {
  if (!isRecord(body) || typeof body.requestId !== 'string'
    || !/^[A-Za-z0-9_-]{10,64}$/.test(body.requestId) || !Array.isArray(body.items)
    || body.items.length < 1 || body.items.length > 30 || !isRecord(body.address)) return null;
  const items: CheckoutItem[] = [];
  for (const value of body.items) {
    if (!isRecord(value) || typeof value.productId !== 'string'
      || !/^[a-z0-9][a-z0-9_-]{0,99}$/.test(value.productId)
      || !Number.isInteger(value.quantity) || Number(value.quantity) < 1 || Number(value.quantity) > 100) return null;
    items.push({ productId: value.productId, quantity: Number(value.quantity) });
  }
  const address = body.address;
  if (typeof address.name !== 'string' || !address.name.trim()
    || typeof address.phone !== 'string' || !/^\d{10}$/.test(address.phone)
    || typeof address.line !== 'string' || !address.line.trim()
    || typeof address.city !== 'string' || !address.city.trim()
    || typeof address.postalCode !== 'string' || !/^\d{6}$/.test(address.postalCode)) return null;
  return {
    requestId: body.requestId, items,
    address: { name: address.name.trim(), phone: address.phone, line: address.line.trim(), city: address.city.trim(), postalCode: address.postalCode },
  };
}

async function createCheckout(request: IncomingMessage, response: ServerResponse) {
  const authorization = request.headers.authorization;
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) { sendJson(response, 401, { error: 'Sign in before checkout.' }); return; }

  let uid: string;
  let email: string | undefined;
  try {
    const decoded = await auth.verifyIdToken(token, true);
    uid = decoded.uid;
    email = decoded.email;
  } catch {
    sendJson(response, 401, { error: 'Your session is invalid or expired. Sign in again.' }); return;
  }

  let body: unknown;
  try { body = JSON.parse((await readBody(request)).toString('utf8')); }
  catch { sendJson(response, 400, { error: 'Invalid checkout request.' }); return; }
  const payload = parseCheckout(body);
  if (!payload) { sendJson(response, 400, { error: 'Check the products, quantities and delivery address.' }); return; }

  try {
    const userSnapshot = await db.collection('users').doc(uid).get();
    const profile = userSnapshot.data();
    if (!userSnapshot.exists || !profile || !['customer', 'dealer'].includes(String(profile.role))) {
      sendJson(response, 403, { error: 'Your Califnco account profile is incomplete.' }); return;
    }
    const dealer = profile.role === 'dealer';
    if (dealer && profile.dealerStatus !== 'approved') {
      sendJson(response, 403, { error: 'Dealer checkout is available only after approval.' }); return;
    }

    const quantityByProduct = new Map<string, number>();
    for (const item of payload.items) quantityByProduct.set(item.productId, (quantityByProduct.get(item.productId) ?? 0) + item.quantity);
    const orderItems = [...quantityByProduct].map(([productId, quantity]) => ({ productId, quantity }));
    const totalQuantity = orderItems.reduce((sum, item) => sum + item.quantity, 0);
    if (!dealer && totalQuantity > 10) {
      sendJson(response, 400, { error: 'Customer orders are limited to 10 total units.' }); return;
    }
    if (orderItems.some((item) => item.quantity > 100)) {
      sendJson(response, 400, { error: 'Orders are limited to 100 units per product.' }); return;
    }

    const orderRef = db.collection('orders').doc(payload.requestId);
    const prior = await orderRef.get();
    if (prior.exists) {
      const existing = prior.data();
      if (existing?.userId !== uid) { sendJson(response, 403, { error: 'Checkout reference is already in use.' }); return; }
      if (existing?.paymentUrl && existing.paymentStatus === 'pending') {
        sendJson(response, 200, { orderId: orderRef.id, paymentUrl: existing.paymentUrl, total: existing.total, items: existing.items }); return;
      }
      sendJson(response, 409, { error: 'This checkout reference cannot be reused.' }); return;
    }

    const productDocs = await db.getAll(...orderItems.map((item) => db.collection('products').doc(item.productId)));
    const products = new Map(productDocs.filter((snapshot) => snapshot.exists).map((snapshot) => [snapshot.id, snapshot.data()!]));
    const lines: OrderLine[] = [];
    for (const item of orderItems) {
      const product = products.get(item.productId);
      if (!product || product.stockStatus === 'out-of-stock') {
        sendJson(response, 409, { error: 'A cart product is unavailable. Refresh your cart and try again.' }); return;
      }
      let price: unknown = product.price;
      if (dealer) {
        const priceSnapshot = await db.collection('dealerPrices').doc(item.productId).get();
        price = priceSnapshot.data()?.price;
        if (!priceSnapshot.exists || typeof price !== 'number' || price >= Number(product.price)) {
          sendJson(response, 409, { error: 'A valid dealer price is not set for one of these products.' }); return;
        }
      }
      if (typeof price !== 'number' || !Number.isInteger(price) || price < 1) {
        sendJson(response, 409, { error: 'A product does not have a valid current price.' }); return;
      }
      lines.push({ productId: item.productId, name: String(product.name ?? item.productId), brand: String(product.brand ?? ''), quantity: item.quantity, unitPrice: price });
    }

    const total = lines.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    if (!Number.isSafeInteger(total) || total < 1 || total > 500_000) {
      sendJson(response, 400, { error: 'The order total is outside the supported limit.' }); return;
    }
    let paymentLink: { id: string; short_url: string };
    try {
      paymentLink = await razorpay.paymentLink.create({
        amount: total * 100, currency: 'INR', accept_partial: false, reference_id: orderRef.id, description: `Califnco order ${orderRef.id}`,
        customer: { name: payload.address.name, email, contact: payload.address.phone },
        notify: { sms: false, email: false }, reminder_enable: false,
        notes: { orderId: orderRef.id, userId: uid },
      }) as { id: string; short_url: string };
    } catch (error: unknown) {
      console.error('Razorpay payment-link creation failed', safeRazorpayErrorDetails(error));
      sendJson(response, 502, { error: 'Razorpay could not start secure checkout. Please try again.' }); return;
    }

    const order = {
      userId: uid, items: lines, subtotal: total, total, deliveryAddress: payload.address,
      paymentStatus: 'pending', status: 'pending', paymentProvider: 'razorpay',
      razorpayPaymentLinkId: paymentLink.id, paymentUrl: paymentLink.short_url,
      createdAt: FieldValue.serverTimestamp(),
    };
    try { await orderRef.create(order); }
    catch { sendJson(response, 409, { error: 'This checkout reference was already used. Please retry checkout.' }); return; }
    sendJson(response, 200, { orderId: orderRef.id, paymentUrl: paymentLink.short_url, total, items: lines });
  } catch {
    sendJson(response, 500, { error: 'Secure checkout is temporarily unavailable.' });
  }
}

async function handleWebhook(request: IncomingMessage, response: ServerResponse) {
  const signature = request.headers['x-razorpay-signature'];
  if (typeof signature !== 'string') {
    console.warn('Razorpay webhook was not applied', { reason: 'missing_signature' });
    sendJson(response, 400, { error: 'Missing payment signature.' }); return;
  }
  let rawBody: Buffer;
  try { rawBody = await readBody(request); }
  catch {
    console.warn('Razorpay webhook was not applied', { reason: 'body_too_large' });
    sendJson(response, 413, { error: 'Webhook body is too large.' }); return;
  }
  const eventId = request.headers['x-razorpay-event-id'];
  let delivery: Awaited<ReturnType<typeof processPaymentWebhookDelivery>>;
  try {
    delivery = await db.runTransaction((transaction) => processPaymentWebhookDelivery(
      rawBody,
      signature,
      razorpayWebhookSecret,
      typeof eventId === 'string' ? eventId : undefined,
      {
        hasEvent: async (id) => (await transaction.get(db.collection('razorpayWebhookEvents').doc(id))).exists,
        getOrder: async (id) => {
          const snapshot = await transaction.get(db.collection('orders').doc(id));
          if (!snapshot.exists) return null;
          const order = snapshot.data()!;
          return {
            userId: order.userId, total: order.total, paymentStatus: order.paymentStatus,
            status: order.status, razorpayPaymentLinkId: order.razorpayPaymentLinkId,
          };
        },
        updateOrder: (id, update) => {
          const saved: JsonRecord = { ...update, updatedAt: FieldValue.serverTimestamp() };
          if (update.paymentStatus === 'paid') saved.paidAt = FieldValue.serverTimestamp();
          delete saved.razorpayPaymentId;
          const paymentId = update.razorpayPaymentId;
          if (paymentId !== undefined) saved.razorpayPaymentId = paymentId;
          transaction.update(db.collection('orders').doc(id), saved);
        },
        createOrderConfirmationNotification: (id, userId) => transaction.create(db.collection('orderConfirmationEmails').doc(id), {
          orderId: id, userId, status: 'pending', createdAt: FieldValue.serverTimestamp(),
        }),
        createEvent: (id, details) => transaction.create(db.collection('razorpayWebhookEvents').doc(id), {
          ...details, receivedAt: FieldValue.serverTimestamp(),
        }),
      },
    ));
  } catch {
    console.error('Razorpay webhook processing failed', { reason: 'firestore_transaction_failed' });
    sendJson(response, 500, { error: 'Payment event could not be processed. Razorpay may retry.' });
    return;
  }

  if (delivery.result !== 'applied' && delivery.result !== 'duplicate' && delivery.result !== 'ignored') {
    console.warn('Razorpay webhook was not applied', { reason: delivery.result, event: delivery.event?.event });
  }
  if (delivery.httpStatus === 200 && delivery.event?.event === 'payment_link.paid'
    && (delivery.result === 'applied' || delivery.result === 'duplicate')) {
    try {
      await sendOrderConfirmationEmail(delivery.event.orderId);
    } catch {
      console.warn('email_notification_failed', {
        orderId: delivery.event.orderId, outcome: 'failed', reason: 'notification_store_unavailable',
      });
    }
  }
  if (delivery.httpStatus === 200) {
    sendJson(response, 200, { received: true });
  } else {
    sendJson(response, delivery.httpStatus, { error: 'Payment event could not be applied.' });
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (url.pathname === adminRetryPath && request.method === 'OPTIONS') {
    const corsHeaders = getAdminRetryCorsHeaders(request.headers.origin, adminPanelOrigin);
    if (!corsHeaders) {
      console.warn('admin_retry_cors_rejected', {
        reason: getAdminRetryCorsRejectionReason(request.headers.origin, adminPanelOrigin),
      });
      sendJson(response, 403, { error: 'Admin panel origin is not allowed.' });
      return;
    }
    response.writeHead(204, corsHeaders);
    response.end();
    return;
  }
  if (url.pathname === adminRetryPath && request.method === 'POST') {
    const origin = request.headers.origin;
    const corsHeaders = getAdminRetryCorsHeaders(origin, adminPanelOrigin);
    if (origin && !corsHeaders) {
      console.warn('admin_retry_cors_rejected', {
        reason: getAdminRetryCorsRejectionReason(origin, adminPanelOrigin),
      });
      sendJson(response, 403, { error: 'Admin panel origin is not allowed.' });
      return;
    }
    if (corsHeaders) {
      for (const [name, value] of Object.entries(corsHeaders)) response.setHeader(name, value);
    }
    await handleManualOrderEmailRetry(request, response);
    return;
  }
  if (request.method === 'GET' && url.pathname === '/health') { sendJson(response, 200, { ok: true }); return; }
  if (request.method === 'POST' && url.pathname === '/api/checkout/create') { await createCheckout(request, response); return; }
  if (request.method === 'POST' && url.pathname === '/api/razorpay/webhook') { await handleWebhook(request, response); return; }
  sendJson(response, 404, { error: 'Not found.' });
});

server.listen(Number(process.env.PORT) || 10000, '0.0.0.0');
