import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';

import { deliverOrderConfirmationEmail, type OrderEmailStore, type OrderEmailTemplateParams } from './order-email.js';
import { processPaymentWebhookDelivery, type PaymentWebhookTransaction, type WebhookOrder } from './payment-webhook.js';

const secret = 'test-webhook-secret';
const orderId = 'order_test_12345';
const linkId = 'plink_test_12345';
const orderTotal = 420;

function payload(event = 'payment_link.paid') {
  const paid = event === 'payment_link.paid';
  const amount = orderTotal * 100;
  return Buffer.from(JSON.stringify({
    entity: 'event',
    event,
    payload: {
      order: { entity: { id: 'order_rzp_123', amount, amount_paid: paid ? amount : 100, currency: 'INR', status: paid ? 'paid' : 'attempted' } },
      payment: { entity: { id: 'pay_test_12345', amount: paid ? amount : 100, currency: 'INR', status: paid ? 'captured' : 'authorized', captured: paid } },
      payment_link: { entity: {
        id: linkId,
        reference_id: orderId,
        notes: null,
        amount,
        amount_paid: paid ? amount : 100,
        currency: 'INR',
        status: paid ? 'paid' : 'partially_paid',
      } },
    },
  }));
}

function sign(body: Buffer) {
  return createHmac('sha256', secret).update(body).digest('hex');
}

function makeTransaction() {
  const order: WebhookOrder = {
    userId: 'customer-uid', total: orderTotal, paymentStatus: 'pending', status: 'pending', razorpayPaymentLinkId: linkId,
  };
  const eventIds = new Set<string>();
  const notificationIds = new Set<string>();
  let updates = 0;
  let notificationCreates = 0;
  const transaction: PaymentWebhookTransaction = {
    async hasEvent(eventId) { return eventIds.has(eventId); },
    async getOrder(id) { return id === orderId ? order : null; },
    updateOrder(id, update) { assert.equal(id, orderId); updates += 1; Object.assign(order, update); },
    createOrderConfirmationNotification(id) { notificationIds.add(id); notificationCreates += 1; },
    createEvent(eventId) { eventIds.add(eventId); },
  };
  return { order, eventIds, notificationIds, transaction, updates: () => updates, notificationCreates: () => notificationCreates };
}

test('signed paid event resolves reference_id and confirms the matching Firestore order', async () => {
  const store = makeTransaction();
  const body = payload();
  const result = await processPaymentWebhookDelivery(body, sign(body), secret, 'evt_paid_1', store.transaction);
  assert.equal(result.httpStatus, 200);
  assert.equal(result.result, 'applied');
  assert.equal(store.order.paymentStatus, 'paid');
  assert.equal(store.order.status, 'confirmed');
  assert.equal(store.order.razorpayPaymentId, 'pay_test_12345');
  assert.deepEqual([...store.notificationIds], [orderId]);
});

test('invalid signature is rejected without touching order state', async () => {
  const store = makeTransaction();
  const body = payload();
  const result = await processPaymentWebhookDelivery(body, '0'.repeat(64), secret, 'evt_paid_2', store.transaction);
  assert.equal(result.httpStatus, 401);
  assert.equal(result.result, 'invalid_signature');
  assert.equal(store.order.paymentStatus, 'pending');
  assert.equal(store.updates(), 0);
});

test('duplicate delivery is idempotent', async () => {
  const store = makeTransaction();
  const body = payload();
  const signature = sign(body);
  const first = await processPaymentWebhookDelivery(body, signature, secret, 'evt_paid_duplicate', store.transaction);
  const second = await processPaymentWebhookDelivery(body, signature, secret, 'evt_paid_duplicate', store.transaction);
  const sentOrders: string[] = [];
  const emailStatuses = new Map<string, string>([[orderId, 'pending']]);
  const emailStore: OrderEmailStore = {
    async claim(id) {
      if (emailStatuses.get(id) !== 'pending') return false;
      emailStatuses.set(id, 'sending');
      return true;
    },
    async loadTemplateParams(id): Promise<OrderEmailTemplateParams | null> {
      return id === orderId ? { to_email: 'customer@example.test', customer_name: 'Customer', order_id: id, orders: [], cost: { shipping: 0, tax: 0, total: orderTotal } } : null;
    },
    async mark(id, status) { emailStatuses.set(id, status); },
  };
  const testLogger = { info() {}, warn() {} };
  await deliverOrderConfirmationEmail(orderId, emailStore, async () => { sentOrders.push(orderId); }, testLogger);
  await deliverOrderConfirmationEmail(orderId, emailStore, async () => { sentOrders.push(orderId); }, testLogger);
  assert.equal(first.result, 'applied');
  assert.equal(second.result, 'duplicate');
  assert.equal(store.eventIds.size, 1);
  assert.equal(store.updates(), 1);
  assert.equal(store.notificationCreates(), 1);
  assert.deepEqual(sentOrders, [orderId]);
});

test('partial payment remains pending and is not treated as order completion', async () => {
  const store = makeTransaction();
  const body = payload('payment_link.partially_paid');
  const result = await processPaymentWebhookDelivery(body, sign(body), secret, 'evt_partial_1', store.transaction);
  assert.equal(result.httpStatus, 200);
  assert.equal(result.result, 'ignored');
  assert.equal(store.order.paymentStatus, 'pending');
  assert.equal(store.order.status, 'pending');
  assert.equal(store.updates(), 0);
});
