import { createRequire } from 'node:module';
import pino from 'pino';
import { config } from '../config/index.js';

const require = createRequire(import.meta.url);

function resolvePrettyTransport(): pino.LoggerOptions['transport'] | undefined {
  try {
    require.resolve('pino-pretty');
    return {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'yyyy-mm-dd HH:MM:ss',
        ignore: 'pid,hostname',
      },
    };
  } catch {
    return undefined;
  }
}

const sensitiveKeyPattern = /^(?:api[_-]?key|x-api-key|access[_-]?token|refresh[_-]?token|authorization|token|secret|password)$/i;

export function sanitizeLogString(value: string): string {
  return value
    .replace(
      /\b(authorization)(\s*[:=]\s*["']?)(?:Bearer\s+)?[A-Za-z0-9._~+/-]+=*/gi,
      (match, key: string, separator: string) =>
        `${key}${separator}${/\bBearer\b/i.test(match) ? 'Bearer ' : ''}[REDACTED]`
    )
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(
      /(api[_-]?key|x-api-key|access[_-]?token|refresh[_-]?token|token|secret|password|[?&]key)(\s*[:=]\s*["']?)[^&\s"'`,;]+/gi,
      '$1$2[REDACTED]'
    )
    .replace(/\b(?:\d[ -]?){15}\d\b/g, '[REDACTED_16_DIGIT]');
}

function sanitizeLogArguments<T extends unknown[]>(arguments_: T): T {
  return arguments_.map((argument) => sanitizeLogValue(argument)) as T;
}

export function sanitizeLogValue<T>(value: T, seen = new WeakMap<object, unknown>()): T {
  if (typeof value === 'string') return sanitizeLogString(value) as T;
  if (value === null || typeof value !== 'object' || Buffer.isBuffer(value)) return value as T;

  const cached = seen.get(value);
  if (cached !== undefined) return cached as T;

  if (value instanceof Error) {
    const sanitizedError = new Error(sanitizeLogString(value.message));
    sanitizedError.name = sanitizeLogString(value.name);
    if (value.stack) sanitizedError.stack = sanitizeLogString(value.stack);
    seen.set(value, sanitizedError);
    for (const [key, item] of Object.entries(value)) {
      Object.defineProperty(sanitizedError, key, {
        value: sensitiveKeyPattern.test(key) ? '[REDACTED]' : sanitizeLogValue(item, seen),
        configurable: true,
        enumerable: true,
        writable: true,
      });
    }
    return sanitizedError as T;
  }

  if (Array.isArray(value)) {
    const sanitizedArray: unknown[] = [];
    seen.set(value, sanitizedArray);
    for (const item of value) sanitizedArray.push(sanitizeLogValue(item, seen));
    return sanitizedArray as T;
  }

  const sanitizedObject: Record<string, unknown> = {};
  seen.set(value, sanitizedObject);
  for (const [key, item] of Object.entries(value)) {
    sanitizedObject[key] = sensitiveKeyPattern.test(key)
      ? '[REDACTED]'
      : sanitizeLogValue(item, seen);
  }
  return sanitizedObject as T;
}

export function createSanitizingLogger(
  options: pino.LoggerOptions,
  destination?: pino.DestinationStream
) {
  return pino({
    ...options,
    hooks: {
      ...options.hooks,
      logMethod(inputArgs, method) {
        return method.apply(this, sanitizeLogArguments(inputArgs));
      },
    },
  }, destination);
}

const prettyTransport = resolvePrettyTransport();

export const logger = createSanitizingLogger({
  level: config.logLevel,
  serializers: {
    err: pino.stdSerializers.err,
    error: pino.stdSerializers.err,
    soundError: pino.stdSerializers.err,
    reason: pino.stdSerializers.err,
  },
  ...(prettyTransport ? { transport: prettyTransport } : {}),
});
