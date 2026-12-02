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
  | 'emailjs_recipient_rejected'
  | 'emailjs_template_rejected'
  | 'emailjs_service_rejected'
  | 'emailjs_credentials_rejected'
  | 'emailjs_http_rejected'
  | 'emailjs_network_error'
  | 'notification_data_unavailable'
  | 'notification_store_unavailable'
  | 'notification_status_update_failed';

export class OrderEmailFailure extends Error {
  constructor(readonly reason: OrderEmailFailureReason, readonly httpStatus?: number) {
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
  mark(orderId: string, status: 'sent' | 'failed', reason?: OrderEmailFailureReason, httpStatus?: number): Promise<void>;
}

export type OrderEmailDeliveryResult =
  | { status: 'sent' | 'duplicate' }
  | { status: 'failed'; reason: OrderEmailFailureReason; httpStatus?: number };

export type OrderEmailLogFields = {
  orderId: string;
  outcome: 'started' | 'sent' | 'failed';
  reason?: OrderEmailFailureReason;
  httpStatus?: number;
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

function getSafeEmailJsErrorReason(status: number, body: string): OrderEmailFailureReason {
  let message = body;
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === 'string') message = parsed;
    else if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      const candidate = [record.text, record.message, record.error, record.code, record.description]
        .find((value): value is string => typeof value === 'string');
      if (candidate) message = candidate;
    }
  } catch { /* EmailJS may return plain text. */ }

  const normalized = message.toLowerCase();
  if (/recipient.*(corrupt|invalid|missing|required)/.test(normalized)) return 'emailjs_recipient_rejected';
  if (/template(?:_id| id)?.*(invalid|not found|does not exist|required|missing)/.test(normalized)) return 'emailjs_template_rejected';
  if (/service(?:_id| id)?.*(invalid|not found|does not exist|required|missing)/.test(normalized)) return 'emailjs_service_rejected';
  if (/(user_id|public key|access.?token|private key|unauthori[sz]ed|forbidden)/.test(normalized)) return 'emailjs_credentials_rejected';
  if (status === 429) return 'emailjs_rate_limited';
  if (status >= 500) return 'emailjs_server_error';
  if (status === 400 || status === 422) return 'emailjs_http_rejected';
  return 'emailjs_rejected';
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
      let responseBody = '';
      try { responseBody = (await response.text()).slice(0, 4096); } catch { /* Keep status-based diagnostics if body reading fails. */ }
      throw new OrderEmailFailure(getSafeEmailJsErrorReason(response.status, responseBody), response.status);
    }
  };
}

export async function deliverOrderConfirmationEmail(
  orderId: string,
  store: OrderEmailStore,
  send: (params: OrderEmailTemplateParams) => Promise<void>,
  logger: OrderEmailLogger = console,
): Promise<OrderEmailDeliveryResult> {
  const logFailure = (reason: OrderEmailFailureReason, httpStatus?: number) => {
    try { logger.warn('email_notification_failed', { orderId, outcome: 'failed', reason, ...(httpStatus ? { httpStatus } : {}) }); } catch { /* Logging must not affect payment handling. */ }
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
    const httpStatus = error instanceof OrderEmailFailure ? error.httpStatus : undefined;
    try {
      await store.mark(orderId, 'failed', reason, httpStatus);
    } catch {
      logFailure('notification_status_update_failed');
      return { status: 'failed', reason: 'notification_status_update_failed' };
    }
    logFailure(reason, httpStatus);
    return { status: 'failed', reason, ...(httpStatus ? { httpStatus } : {}) };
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
