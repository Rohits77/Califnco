import { createHmac, timingSafeEqual } from 'node:crypto';

export type PaymentLinkWebhookEvent = {
  event: string;
  orderId: string;
  linkId: string;
  userId?: string;
  amount: unknown;
  amountPaid: unknown;
  currency: unknown;
  paymentAmount: unknown;
  paymentCurrency: unknown;
  paymentStatus: unknown;
  linkStatus: unknown;
  paymentId?: string;
};

export type WebhookOrder = {
  userId: unknown;
  total: unknown;
  paymentStatus: unknown;
  status: unknown;
  razorpayPaymentLinkId: unknown;
  razorpayPaymentId?: unknown;
};

export type OrderPaymentUpdate = Record<string, unknown>;
export type PaymentWebhookResult = 'applied' | 'duplicate' | 'ignored' | 'order_missing' | 'association_mismatch' | 'amount_mismatch' | 'currency_mismatch' | 'payment_status_mismatch';
export type PaymentWebhookDelivery = {
  httpStatus: number;
  result: PaymentWebhookResult | 'invalid_signature' | 'invalid_payload' | 'invalid_event_id';
  event?: PaymentLinkWebhookEvent;
};

export interface PaymentWebhookTransaction {
  hasEvent(eventId: string): Promise<boolean>;
  getOrder(orderId: string): Promise<WebhookOrder | null>;
  updateOrder(orderId: string, update: OrderPaymentUpdate): void;
  createOrderConfirmationNotification(orderId: string, userId: string): void;
  createEvent(eventId: string, details: { event: string; orderId: string }): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  if (!/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function parsePaymentLinkWebhook(rawBody: Buffer): PaymentLinkWebhookEvent | null {
  let body: unknown;
  try { body = JSON.parse(rawBody.toString('utf8')); }
  catch { return null; }
  if (!isRecord(body) || typeof body.event !== 'string' || !isRecord(body.payload)
    || !isRecord(body.payload.payment_link) || !isRecord(body.payload.payment_link.entity)) return null;
  const link = body.payload.payment_link.entity;
  const notes = isRecord(link.notes) ? link.notes : {};
  const orderId = typeof notes.orderId === 'string' && notes.orderId.trim()
    ? notes.orderId.trim()
    : typeof link.reference_id === 'string' ? link.reference_id.trim() : '';
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(orderId) || typeof link.id !== 'string' || !link.id) return null;

  const paymentLink = isRecord(body.payload.payment) && isRecord(body.payload.payment.entity)
    ? body.payload.payment.entity : {};
  return {
    event: body.event,
    orderId,
    linkId: link.id,
    userId: typeof notes.userId === 'string' && notes.userId ? notes.userId : undefined,
    amount: link.amount,
    amountPaid: link.amount_paid,
    currency: link.currency,
    paymentAmount: paymentLink.amount,
    paymentCurrency: paymentLink.currency,
    paymentStatus: paymentLink.status,
    linkStatus: link.status,
    paymentId: typeof paymentLink.id === 'string' ? paymentLink.id : undefined,
  };
}

export async function applyPaymentLinkWebhookOnce(
  transaction: PaymentWebhookTransaction,
  eventId: string,
  event: PaymentLinkWebhookEvent,
): Promise<PaymentWebhookResult> {
  if (!['payment_link.paid', 'payment_link.expired', 'payment_link.cancelled'].includes(event.event)) return 'ignored';
  if (await transaction.hasEvent(eventId)) return 'duplicate';
  const order = await transaction.getOrder(event.orderId);
  if (!order) return 'order_missing';
  if (order.razorpayPaymentLinkId !== event.linkId || (event.userId && order.userId !== event.userId)) return 'association_mismatch';

  const update: OrderPaymentUpdate = {};
  if (event.event === 'payment_link.paid') {
    if (event.currency !== 'INR' || event.paymentCurrency !== 'INR') return 'currency_mismatch';
    if (event.linkStatus !== 'paid' || event.paymentStatus !== 'captured') return 'payment_status_mismatch';
    const expectedAmount = typeof order.total === 'number' ? order.total * 100 : NaN;
    if (!Number.isSafeInteger(expectedAmount) || event.amount !== expectedAmount
      || event.amountPaid !== expectedAmount || event.paymentAmount !== expectedAmount) return 'amount_mismatch';
    if (order.paymentStatus === 'paid' && order.status === 'confirmed') return 'duplicate';
    update.paymentStatus = 'paid';
    update.status = 'confirmed';
    update.razorpayPaymentId = event.paymentId ?? null;
  } else if (order.paymentStatus === 'pending') {
    update.paymentStatus = 'cancelled';
    update.status = 'cancelled';
  }

  if (Object.keys(update).length > 0) transaction.updateOrder(event.orderId, update);
  if (update.paymentStatus === 'paid' && typeof order.userId === 'string') {
    transaction.createOrderConfirmationNotification(event.orderId, order.userId);
  }
  transaction.createEvent(eventId, { event: event.event, orderId: event.orderId });
  return 'applied';
}

export async function processPaymentWebhookDelivery(
  rawBody: Buffer,
  signature: string,
  secret: string,
  eventId: string | undefined,
  transaction: PaymentWebhookTransaction,
): Promise<PaymentWebhookDelivery> {
  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) return { httpStatus: 401, result: 'invalid_signature' };
  const event = parsePaymentLinkWebhook(rawBody);
  if (!event) return { httpStatus: 400, result: 'invalid_payload' };
  if (!['payment_link.paid', 'payment_link.expired', 'payment_link.cancelled'].includes(event.event)) {
    return { httpStatus: 200, result: 'ignored', event };
  }
  if (!eventId || !/^[A-Za-z0-9_-]{1,128}$/.test(eventId)) return { httpStatus: 400, result: 'invalid_event_id', event };
  const result = await applyPaymentLinkWebhookOnce(transaction, eventId, event);
  const httpStatus = ['applied', 'duplicate', 'ignored'].includes(result) ? 200 : 400;
  return { httpStatus, result, event };
}
