import { createHmac, timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import Razorpay from 'razorpay';

initializeApp();
const db = getFirestore();
const keyId = defineSecret('RAZORPAY_KEY_ID');
const keySecret = defineSecret('RAZORPAY_KEY_SECRET');
const webhookSecret = defineSecret('RAZORPAY_WEBHOOK_SECRET');

type CheckoutItem = { productId: string; quantity: number };
type DeliveryAddress = { name: string; phone: string; line: string; city: string; postalCode: string };

export const createCheckout = onCall({ region: 'asia-south1', secrets: [keyId, keySecret] }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in before checkout.');

  const items = request.data?.items as CheckoutItem[] | undefined;
  const address = request.data?.address as DeliveryAddress | undefined;
  const requestId = request.data?.requestId;
  if (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{10,64}$/.test(requestId)) {
    throw new HttpsError('invalid-argument', 'Invalid checkout reference.');
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 30
    || items.some((item) => typeof item.productId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,99}$/.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100)) {
    throw new HttpsError('invalid-argument', 'Check the products and quantities in your cart.');
  }
  if (!address || !address.name?.trim() || !/^\d{10}$/.test(address.phone ?? '') || !address.line?.trim()
    || !address.city?.trim() || !/^\d{6}$/.test(address.postalCode ?? '')) {
    throw new HttpsError('invalid-argument', 'Enter a valid delivery name, phone and address.');
  }

  const profile = await db.collection('users').doc(uid).get();
  const account = profile.data();
  if (!profile.exists || !account || !['customer', 'dealer'].includes(account.role)) {
    throw new HttpsError('failed-precondition', 'Your Califnco account profile is incomplete. Contact support before checkout.');
  }
  const dealer = account.role === 'dealer';
  if (dealer && account.dealerStatus !== 'approved') {
    throw new HttpsError('permission-denied', 'Dealer checkout is available only after your application is approved.');
  }
  const quantitiesByProduct = new Map<string, number>();
  for (const item of items) {
    quantitiesByProduct.set(item.productId, (quantitiesByProduct.get(item.productId) ?? 0) + item.quantity);
  }
  const orderItems = [...quantitiesByProduct].map(([productId, quantity]) => ({ productId, quantity }));
  const totalQuantity = orderItems.reduce((total, item) => total + item.quantity, 0);
  if (!dealer && totalQuantity > 10) {
    throw new HttpsError('failed-precondition', 'Customer orders are limited to 10 total units. Approved dealers may place larger orders.');
  }
  if (dealer && orderItems.some((item) => item.quantity > 100)) {
    throw new HttpsError('failed-precondition', 'Approved dealer orders are limited to 100 units of each product.');
  }

  const orderRef = db.collection('orders').doc(requestId);
  const prior = await orderRef.get();
  if (prior.exists) {
    const existing = prior.data();
    if (existing?.userId !== uid) throw new HttpsError('permission-denied', 'Checkout reference is already in use.');
    if (existing?.paymentUrl && existing.paymentStatus === 'pending') {
      return { orderId: orderRef.id, paymentUrl: existing.paymentUrl as string, total: existing.total as number, items: existing.items as Array<{ productId: string; name: string; brand: string; quantity: number; unitPrice: number }> };
    }
    throw new HttpsError('failed-precondition', 'This checkout reference cannot be reused.');
  }

  const uniqueIds = orderItems.map((item) => item.productId);
  const productDocs = await db.getAll(...uniqueIds.map((id) => db.collection('products').doc(id)));
  const productData = new Map(productDocs.filter((snapshot) => snapshot.exists).map((snapshot) => [snapshot.id, snapshot.data()!]));
  const lines: Array<{ productId: string; name: string; brand: string; quantity: number; unitPrice: number }> = [];

  for (const item of orderItems) {
    const product = productData.get(item.productId);
    if (!product || product.stockStatus === 'out-of-stock') {
      throw new HttpsError('failed-precondition', 'A cart product is unavailable. Refresh your cart and try again.');
    }
    let price = product.price;
    if (dealer) {
      const dealerPrice = await db.collection('dealerPrices').doc(item.productId).get();
      if (!dealerPrice.exists || typeof dealerPrice.data()?.price !== 'number') {
        throw new HttpsError('failed-precondition', 'A dealer price is not set for one of the products in your cart.');
      }
      price = dealerPrice.data()!.price as number;
    }
    if (typeof price !== 'number' || !Number.isInteger(price) || price < 1) {
      throw new HttpsError('failed-precondition', 'A product does not have a valid current price.');
    }
    lines.push({ productId: item.productId, name: String(product.name ?? item.productId), brand: String(product.brand ?? ''), quantity: item.quantity, unitPrice: price });
  }

  const total = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  if (!Number.isSafeInteger(total) || total < 1 || total > 500000) throw new HttpsError('invalid-argument', 'The order total is outside the supported limit.');

  const user = request.auth?.token;
  const razorpay = new Razorpay({ key_id: keyId.value(), key_secret: keySecret.value() });
  let paymentLink: { id: string; short_url: string };
  try {
    paymentLink = await razorpay.paymentLink.create({
      amount: total * 100, currency: 'INR', accept_partial: false, description: `Califnco order ${orderRef.id}`,
      customer: { name: address.name.trim(), email: typeof user?.email === 'string' ? user.email : undefined, contact: address.phone },
      notify: { sms: false, email: false }, reminder_enable: false,
      notes: { orderId: orderRef.id, userId: uid },
    }) as { id: string; short_url: string };
  } catch {
    throw new HttpsError('unavailable', 'Secure checkout could not be started. Please try again.');
  }

  await orderRef.set({
    userId: uid, items: lines, subtotal: total, total, deliveryAddress: { ...address, name: address.name.trim(), line: address.line.trim(), city: address.city.trim() },
    paymentStatus: 'pending', status: 'pending', paymentProvider: 'razorpay', razorpayPaymentLinkId: paymentLink.id,
    paymentUrl: paymentLink.short_url, createdAt: FieldValue.serverTimestamp(),
  });
  return { orderId: orderRef.id, paymentUrl: paymentLink.short_url, total, items: lines };
});

export const razorpayWebhook = onRequest({ region: 'asia-south1', secrets: [webhookSecret] }, async (request, response) => {
  if (request.method !== 'POST') { response.status(405).send('Method not allowed'); return; }
  const signature = request.header('x-razorpay-signature');
  if (!signature || !request.rawBody) { response.status(400).send('Missing signature'); return; }
  const expected = createHmac('sha256', webhookSecret.value()).update(request.rawBody).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(signature, 'hex'); } catch { response.status(400).send('Invalid signature'); return; }
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) { response.status(401).send('Invalid signature'); return; }

  const eventId = request.header('x-razorpay-event-id');
  const event = request.body as { event?: string; payload?: { payment_link?: { entity?: { id?: string; notes?: { orderId?: string; userId?: string }; amount_paid?: number; amount?: number } }; payment?: { entity?: { id?: string } } } };
  const link = event.payload?.payment_link?.entity;
  const orderId = link?.notes?.orderId;
  if (!eventId || !link?.id || !orderId) { response.status(400).send('Invalid event payload'); return; }
  const orderRef = db.collection('orders').doc(orderId);
  const eventRef = db.collection('razorpayWebhookEvents').doc(eventId);
  try {
    await db.runTransaction(async (transaction) => {
      const [eventSnapshot, orderSnapshot] = await Promise.all([transaction.get(eventRef), transaction.get(orderRef)]);
      if (eventSnapshot.exists) return;
      if (!orderSnapshot.exists) throw new Error('Order not found');
      const order = orderSnapshot.data()!;
      if (order.razorpayPaymentLinkId !== link.id || order.userId !== link.notes?.userId) throw new Error('Payment link does not match order');
      const updates: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
      if (event.event === 'payment_link.paid') {
        if (link.amount_paid !== order.total * 100 || link.amount !== order.total * 100) throw new Error('Paid amount mismatch');
        updates.paymentStatus = 'paid'; updates.status = 'confirmed'; updates.paidAt = FieldValue.serverTimestamp();
        updates.razorpayPaymentId = event.payload?.payment?.entity?.id ?? null;
      } else if (event.event === 'payment_link.expired' || event.event === 'payment_link.cancelled') {
        if (order.paymentStatus === 'pending') { updates.paymentStatus = 'cancelled'; updates.status = 'cancelled'; }
      }
      transaction.update(orderRef, updates);
      transaction.create(eventRef, { event: event.event ?? 'unknown', orderId, receivedAt: FieldValue.serverTimestamp() });
    });
    response.status(200).send('ok');
  } catch {
    response.status(400).send('Event could not be applied');
  }
});
