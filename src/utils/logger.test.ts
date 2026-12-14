import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import test from 'node:test';
import {
  createSanitizingLogger,
  sanitizeLogString,
  sanitizeLogValue,
} from './logger.js';

test('logger sanitizer masks bearer tokens, API keys, and 16-digit numbers', () => {
  const sanitized = sanitizeLogString(
    'Authorization: Bearer abc.def-123, api_key=secret-value card 1234 5678 9012 3456'
  );

  assert.doesNotMatch(sanitized, /abc\.def-123|secret-value|1234 5678 9012 3456/);
  assert.match(sanitized, /Bearer \[REDACTED\]/);
  assert.match(sanitized, /api_key=\[REDACTED\]/);
  assert.match(sanitized, /\[REDACTED_16_DIGIT\]/);
});

test('logger sanitizer redacts sensitive object fields and nested strings', () => {
  const sanitized = sanitizeLogValue({
    apiKey: 'secret',
    detail: ['token=secret-token', 'customer 1234567890123456'],
  }) as { apiKey: string; detail: string[] };

  assert.equal(sanitized.apiKey, '[REDACTED]');
  assert.doesNotMatch(sanitized.detail.join(' '), /secret-token|1234567890123456/);
});

test('info, warn, and error output are sanitized by the logger hook', () => {
  let output = '';
  const destination = new Writable({
    write(chunk, _encoding, callback) {
      output += chunk.toString();
      callback();
    },
  });
  const testLogger = createSanitizingLogger({ level: 'trace' }, destination);
  testLogger.info({ apiKey: 'secret-api-key' }, 'Bearer info-token');
  testLogger.warn('card 1234567890123456');
  testLogger.error({ access_token: 'secret-access-token' }, 'request failed');

  assert.doesNotMatch(output, /secret-api-key|info-token|1234567890123456|secret-access-token/);
  assert.equal((output.match(/\[REDACTED\]/g) ?? []).length >= 3, true);
  assert.match(output, /\[REDACTED_16_DIGIT\]/);
});
