import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createEmailJsOrderSender,
  deliverOrderConfirmationEmail,
  type OrderEmailStore,
  type OrderEmailTemplateParams,
} from './order-email.js';

const templateParams: OrderEmailTemplateParams = {
  to_email: 'customer@example.test',
  customer_name: 'Califnco Customer',
  order_id: 'order_test_12345',
  orders: [{ image_url: 'https://example.test/purifier.png', name: 'Purifier', units: 2, price: 420 }],
  cost: { shipping: 0, tax: 0, total: 840 },
};

function makeStore() {
  let status = 'pending';
  let failureReason: string | undefined;
  const store: OrderEmailStore = {
    async claim() {
      if (status !== 'pending') return false;
      status = 'sending';
      return true;
    },
    async loadTemplateParams() { return templateParams; },
    async mark(_orderId, nextStatus, reason) { status = nextStatus; failureReason = reason; },
  };
  return { store, status: () => status, failureReason: () => failureReason };
}

test('sends the trusted template parameters through the EmailJS REST API', async () => {
  const saved = makeStore();
  let requestBody: Record<string, unknown> | undefined;
  const send = createEmailJsOrderSender({
    serviceId: 'service_test', templateId: 'template_test', publicKey: 'public_test', privateKey: 'private_test',
  }, async (_url, init) => {
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response('OK', { status: 200 });
  }, async () => undefined);

  const result = await deliverOrderConfirmationEmail(templateParams.order_id, saved.store, send);

  assert.deepEqual(result, { status: 'sent' });
  assert.equal(saved.status(), 'sent');
  assert.equal(requestBody?.service_id, 'service_test');
  assert.equal(requestBody?.template_id, 'template_test');
  assert.equal(requestBody?.user_id, 'public_test');
  assert.equal(requestBody?.accessToken, 'private_test');
  assert.deepEqual(requestBody?.template_params, templateParams);
});

test('EmailJS failure is recorded safely and is not retried by another delivery attempt', async () => {
  const saved = makeStore();
  let sends = 0;
  const send = createEmailJsOrderSender({
    serviceId: 'service_test', templateId: 'template_test', publicKey: 'public_test', privateKey: 'private_test',
  }, async () => {
    sends += 1;
    return new Response('Private provider detail is not logged or stored', { status: 503 });
  }, async () => undefined);

  const first = await deliverOrderConfirmationEmail(templateParams.order_id, saved.store, send);
  const second = await deliverOrderConfirmationEmail(templateParams.order_id, saved.store, send);

  assert.deepEqual(first, { status: 'failed', reason: 'emailjs_server_error' });
  assert.deepEqual(second, { status: 'duplicate' });
  assert.equal(saved.status(), 'failed');
  assert.equal(saved.failureReason(), 'emailjs_server_error');
  assert.equal(sends, 1);
});
