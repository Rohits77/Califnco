import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { cert, getApp, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import Razorpay from 'razorpay';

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
        amount: total * 100, currency: 'INR', accept_partial: false, description: `Califnco order ${orderRef.id}`,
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
  if (typeof signature !== 'string') { sendJson(response, 400, { error: 'Missing payment signature.' }); return; }
  let rawBody: Buffer;
  try { rawBody = await readBody(request); }
  catch { sendJson(response, 413, { error: 'Webhook body is too large.' }); return; }
  const expected = createHmac('sha256', razorpayWebhookSecret).update(rawBody).digest();
  const supplied = Buffer.from(signature, 'hex');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    sendJson(response, 401, { error: 'Invalid payment signature.' }); return;
  }

  let eventBody: unknown;
  try { eventBody = JSON.parse(rawBody.toString('utf8')); }
  catch { sendJson(response, 400, { error: 'Invalid webhook payload.' }); return; }
  if (!isRecord(eventBody) || typeof eventBody.event !== 'string' || !isRecord(eventBody.payload)) {
    sendJson(response, 400, { error: 'Invalid webhook payload.' }); return;
  }
  const eventPayload = eventBody.payload;
  if (!isRecord(eventPayload.payment_link) || !isRecord(eventPayload.payment_link.entity)) {
    sendJson(response, 400, { error: 'Invalid webhook payload.' }); return;
  }
  const link = eventPayload.payment_link.entity;
  const notes = isRecord(link.notes) ? link.notes : {};
  const eventId = request.headers['x-razorpay-event-id'];
  const orderId = notes.orderId;
  const userId = notes.userId;
  if (typeof eventId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(eventId)
    || typeof link.id !== 'string' || typeof orderId !== 'string' || typeof userId !== 'string') {
    sendJson(response, 400, { error: 'Invalid webhook reference.' }); return;
  }
  if (!['payment_link.paid', 'payment_link.expired', 'payment_link.cancelled'].includes(eventBody.event)) {
    sendJson(response, 200, { received: true }); return;
  }

  const orderRef = db.collection('orders').doc(orderId);
  const eventRef = db.collection('razorpayWebhookEvents').doc(eventId);
  try {
    await db.runTransaction(async (transaction) => {
      const [eventSnapshot, orderSnapshot] = await Promise.all([transaction.get(eventRef), transaction.get(orderRef)]);
      if (eventSnapshot.exists) return;
      if (!orderSnapshot.exists) throw new Error('Order not found.');
      const order = orderSnapshot.data()!;
      if (order.razorpayPaymentLinkId !== link.id || order.userId !== userId) throw new Error('Payment link mismatch.');
      const updates: JsonRecord = { updatedAt: FieldValue.serverTimestamp() };
      if (eventBody.event === 'payment_link.paid') {
        if (link.amount_paid !== Number(order.total) * 100 || link.amount !== Number(order.total) * 100) throw new Error('Paid amount mismatch.');
        const payment = isRecord(eventPayload.payment) && isRecord(eventPayload.payment.entity) ? eventPayload.payment.entity : {};
        updates.paymentStatus = 'paid'; updates.status = 'confirmed'; updates.paidAt = FieldValue.serverTimestamp();
        updates.razorpayPaymentId = typeof payment.id === 'string' ? payment.id : null;
      } else if (order.paymentStatus === 'pending') {
        updates.paymentStatus = 'cancelled'; updates.status = 'cancelled';
      }
      transaction.update(orderRef, updates);
      transaction.create(eventRef, { event: eventBody.event, orderId, receivedAt: FieldValue.serverTimestamp() });
    });
    sendJson(response, 200, { received: true });
  } catch {
    sendJson(response, 400, { error: 'Payment event could not be applied.' });
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (request.method === 'GET' && url.pathname === '/health') { sendJson(response, 200, { ok: true }); return; }
  if (request.method === 'POST' && url.pathname === '/api/checkout/create') { await createCheckout(request, response); return; }
  if (request.method === 'POST' && url.pathname === '/api/razorpay/webhook') { await handleWebhook(request, response); return; }
  sendJson(response, 404, { error: 'Not found.' });
});

server.listen(Number(process.env.PORT) || 10000, '0.0.0.0');
