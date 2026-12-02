import assert from 'node:assert/strict';
import test from 'node:test';

import { getAdminRetryCorsHeaders, getAdminRetryCorsRejectionReason } from './admin-retry-cors.js';

test('allows the configured admin panel origin and required retry preflight headers', () => {
  assert.deepEqual(getAdminRetryCorsHeaders('https://califnco-admin.vercel.app', 'https://califnco-admin.vercel.app'), {
    'Access-Control-Allow-Origin': 'https://califnco-admin.vercel.app',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  });
});

test('rejects missing, unconfigured, or mismatched admin origins', () => {
  assert.equal(getAdminRetryCorsHeaders(undefined, 'https://califnco-admin.vercel.app'), null);
  assert.equal(getAdminRetryCorsHeaders('https://califnco-admin.vercel.app', ''), null);
  assert.equal(getAdminRetryCorsHeaders('https://other.vercel.app', 'https://califnco-admin.vercel.app'), null);
  assert.equal(getAdminRetryCorsRejectionReason(undefined, 'https://califnco-admin.vercel.app'), 'origin_missing');
  assert.equal(getAdminRetryCorsRejectionReason('https://califnco-admin.vercel.app', ''), 'origin_not_configured');
  assert.equal(getAdminRetryCorsRejectionReason('https://other.vercel.app', 'https://califnco-admin.vercel.app'), 'origin_mismatch');
});
