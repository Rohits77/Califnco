export type AdminRetryCorsHeaders = {
  'Access-Control-Allow-Origin': string;
  'Access-Control-Allow-Methods': string;
  'Access-Control-Allow-Headers': string;
  'Access-Control-Max-Age': string;
  Vary: string;
};

export function getAdminRetryCorsHeaders(origin: string | undefined, allowedOrigin: string): AdminRetryCorsHeaders | null {
  if (!origin || !allowedOrigin || origin !== allowedOrigin) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export function getAdminRetryCorsRejectionReason(origin: string | undefined, allowedOrigin: string): string {
  if (!origin) return 'origin_missing';
  if (!allowedOrigin) return 'origin_not_configured';
  return 'origin_mismatch';
}
