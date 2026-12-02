import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createEmailJsOrderSender,
  deliverOrderConfirmationEmail,
  type OrderEmailLogFields,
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
  let failureHttpStatus: number | undefined;
  const store: OrderEmailStore = {
    async claim() {
      if (status !== 'pending') return false;
      status = 'sending';
      return true;
    },
    async loadTemplateParams() { return templateParams; },
    async mark(_orderId, nextStatus, reason, httpStatus) { status = nextStatus; failureReason = reason; failureHttpStatus = httpStatus; },
  };
  return { store, status: () => status, failureReason: () => failureReason, failureHttpStatus: () => failureHttpStatus };
}

function makeLogger() {
  const entries: Array<{ event: string; fields: OrderEmailLogFields }> = [];
  return {
    entries,
    info(event: string, fields: OrderEmailLogFields) { entries.push({ event, fields }); },
    warn(event: string, fields: OrderEmailLogFields) { entries.push({ event, fields }); },
  };
}

test('sends the trusted template parameters through the EmailJS REST API', async () => {
  const saved = makeStore();
  const logger = makeLogger();
  let requestBody: Record<string, unknown> | undefined;
  const send = createEmailJsOrderSender({
    serviceId: 'service_test', templateId: 'template_test', publicKey: 'public_test', privateKey: 'private_test',
  }, async (_url, init) => {
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response('OK', { status: 200 });
  }, async () => undefined);

  const result = await deliverOrderConfirmationEmail(templateParams.order_id, saved.store, send, logger);

  assert.deepEqual(result, { status: 'sent' });
  assert.equal(saved.status(), 'sent');
  assert.equal(requestBody?.service_id, 'service_test');
  assert.equal(requestBody?.template_id, 'template_test');
  assert.equal(requestBody?.user_id, 'public_test');
  assert.equal(requestBody?.accessToken, 'private_test');
  assert.deepEqual(requestBody?.template_params, templateParams);
  assert.deepEqual(logger.entries, [
    { event: 'email_notification_started', fields: { orderId: templateParams.order_id, outcome: 'started' } },
    { event: 'email_notification_sent', fields: { orderId: templateParams.order_id, outcome: 'sent' } },
  ]);
});

test('EmailJS failure is recorded safely and is not retried by another delivery attempt', async () => {
  const saved = makeStore();
  const logger = makeLogger();
  let sends = 0;
  const send = createEmailJsOrderSender({
    serviceId: 'service_test', templateId: 'template_test', publicKey: 'public_test', privateKey: 'private_test',
  }, async () => {
    sends += 1;
    return new Response('Private provider detail is not logged or stored', { status: 503 });
  }, async () => undefined);

  const first = await deliverOrderConfirmationEmail(templateParams.order_id, saved.store, send, logger);
  const second = await deliverOrderConfirmationEmail(templateParams.order_id, saved.store, send, logger);

  assert.deepEqual(first, { status: 'failed', reason: 'emailjs_server_error', httpStatus: 503 });
  assert.deepEqual(second, { status: 'duplicate' });
  assert.equal(saved.status(), 'failed');
  assert.equal(saved.failureReason(), 'emailjs_server_error');
  assert.equal(saved.failureHttpStatus(), 503);
  assert.equal(sends, 1);
  assert.deepEqual(logger.entries, [
    { event: 'email_notification_started', fields: { orderId: templateParams.order_id, outcome: 'started' } },
    { event: 'email_notification_failed', fields: { orderId: templateParams.order_id, outcome: 'failed', reason: 'emailjs_server_error', httpStatus: 503 } },
  ]);
});

test('maps EmailJS 422 recipient rejection to a safe code without logging the response body', async () => {
  const saved = makeStore();
  const logger = makeLogger();
  const sensitiveResponseText = 'The recipients address is corrupted for private-customer@example.test';
  const send = createEmailJsOrderSender({
    serviceId: 'service_test', templateId: 'template_test', publicKey: 'public_test', privateKey: 'private_test',
  }, async () => new Response(JSON.stringify({ text: sensitiveResponseText }), { status: 422 }), async () => undefined);

  const result = await deliverOrderConfirmationEmail(templateParams.order_id, saved.store, send, logger);

  assert.deepEqual(result, { status: 'failed', reason: 'emailjs_recipient_rejected', httpStatus: 422 });
  assert.equal(saved.failureReason(), 'emailjs_recipient_rejected');
  assert.equal(saved.failureHttpStatus(), 422);
  assert.equal(JSON.stringify(logger.entries).includes('private-customer@example.test'), false);
  assert.equal(JSON.stringify(logger.entries).includes(sensitiveResponseText), false);
});

test('missing EmailJS configuration is recorded and logged without making a request', async () => {
  const saved = makeStore();
  const logger = makeLogger();
  let requests = 0;
  const send = createEmailJsOrderSender({}, async () => {
    requests += 1;
    return new Response('unexpected', { status: 200 });
  }, async () => undefined);

  const result = await deliverOrderConfirmationEmail(templateParams.order_id, saved.store, send, logger);

  assert.deepEqual(result, { status: 'failed', reason: 'emailjs_not_configured' });
  assert.equal(saved.status(), 'failed');
  assert.equal(saved.failureReason(), 'emailjs_not_configured');
  assert.equal(requests, 0);
  assert.deepEqual(logger.entries, [
    { event: 'email_notification_started', fields: { orderId: templateParams.order_id, outcome: 'started' } },
    { event: 'email_notification_failed', fields: { orderId: templateParams.order_id, outcome: 'failed', reason: 'emailjs_not_configured' } },
  ]);
});
