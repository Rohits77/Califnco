export type OrderEmailItem = { image_url: string; name: string; units: number; price: number };
export type OrderEmailTemplateParams = {
  to_email: string;
  customer_name: string;
  order_id: string;
  orders: OrderEmailItem[];
  cost: { shipping: number; tax: number; total: number };
};

export type OrderEmailFailureReason =
  | 'emailjs_not_configured'
  | 'emailjs_rate_limited'
  | 'emailjs_server_error'
  | 'emailjs_rejected'
  | 'emailjs_network_error'
  | 'notification_data_unavailable'
  | 'notification_store_unavailable'
  | 'notification_status_update_failed';

export class OrderEmailFailure extends Error {
  constructor(readonly reason: OrderEmailFailureReason) {
    super(reason);
    this.name = 'OrderEmailFailure';
  }
}

export type EmailJsConfig = {
  serviceId?: string;
  templateId?: string;
  publicKey?: string;
  privateKey?: string;
};

export interface OrderEmailStore {
  claim(orderId: string): Promise<boolean>;
  loadTemplateParams(orderId: string): Promise<OrderEmailTemplateParams | null>;
  mark(orderId: string, status: 'sent' | 'failed', reason?: OrderEmailFailureReason): Promise<void>;
}

export type OrderEmailDeliveryResult =
  | { status: 'sent' | 'duplicate' }
  | { status: 'failed'; reason: OrderEmailFailureReason };

export type OrderEmailLogFields = {
  orderId: string;
  outcome: 'started' | 'sent' | 'failed';
  reason?: OrderEmailFailureReason;
};

export interface OrderEmailLogger {
  info(event: string, fields: OrderEmailLogFields): void;
  warn(event: string, fields: OrderEmailLogFields): void;
}

let nextEmailJsRequestAt = 0;
let emailJsQueue: Promise<void> = Promise.resolve();

async function waitForEmailJsRateLimit(): Promise<void> {
  const slot = emailJsQueue.then(async () => {
    const delay = Math.max(0, nextEmailJsRequestAt - Date.now());
    if (delay > 0) await new Promise<void>((resolve) => setTimeout(resolve, delay));
    nextEmailJsRequestAt = Date.now() + 1100;
  });
  emailJsQueue = slot.then(() => undefined, () => undefined);
  await slot;
}

export function createEmailJsOrderSender(
  config: EmailJsConfig,
  fetcher: typeof fetch = fetch,
  waitForRateLimit: () => Promise<void> = waitForEmailJsRateLimit,
): (params: OrderEmailTemplateParams) => Promise<void> {
  return async (params) => {
    const serviceId = config.serviceId?.trim();
    const templateId = config.templateId?.trim();
    const publicKey = config.publicKey?.trim();
    const privateKey = config.privateKey?.trim();
    if (!serviceId || !templateId || !publicKey || !privateKey) {
      throw new OrderEmailFailure('emailjs_not_configured');
    }

    await waitForRateLimit();
    let response: Response;
    try {
      response = await fetcher('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          accessToken: privateKey,
          template_params: params,
        }),
      });
    } catch {
      throw new OrderEmailFailure('emailjs_network_error');
    }
    if (!response.ok) {
      throw new OrderEmailFailure(response.status === 429
        ? 'emailjs_rate_limited'
        : response.status >= 500 ? 'emailjs_server_error' : 'emailjs_rejected');
    }
  };
}

export async function deliverOrderConfirmationEmail(
  orderId: string,
  store: OrderEmailStore,
  send: (params: OrderEmailTemplateParams) => Promise<void>,
  logger: OrderEmailLogger = console,
): Promise<OrderEmailDeliveryResult> {
  const logFailure = (reason: OrderEmailFailureReason) => {
    try { logger.warn('email_notification_failed', { orderId, outcome: 'failed', reason }); } catch { /* Logging must not affect payment handling. */ }
  };

  let claimed: boolean;
  try {
    claimed = await store.claim(orderId);
  } catch {
    logFailure('notification_store_unavailable');
    return { status: 'failed', reason: 'notification_store_unavailable' };
  }
  if (!claimed) return { status: 'duplicate' };

  try { logger.info('email_notification_started', { orderId, outcome: 'started' }); } catch { /* Logging must not affect email delivery. */ }

  try {
    const params = await store.loadTemplateParams(orderId);
    if (!params) throw new OrderEmailFailure('notification_data_unavailable');
    await send(params);
  } catch (error) {
    const reason = error instanceof OrderEmailFailure ? error.reason : 'notification_data_unavailable';
    try {
      await store.mark(orderId, 'failed', reason);
    } catch {
      logFailure('notification_status_update_failed');
      return { status: 'failed', reason: 'notification_status_update_failed' };
    }
    logFailure(reason);
    return { status: 'failed', reason };
  }

  try { logger.info('email_notification_sent', { orderId, outcome: 'sent' }); } catch { /* Logging must not affect payment handling. */ }
  try {
    await store.mark(orderId, 'sent');
    return { status: 'sent' };
  } catch {
    logFailure('notification_status_update_failed');
    return { status: 'failed', reason: 'notification_status_update_failed' };
  }
}
