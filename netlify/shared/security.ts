/**
 * Serverless HTTP security headers, sliding-window IP rate limiter, and safe error envelopes.
 */

import { RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_MS } from '../../shared/constants';

/** Netlify Function event shape compatible with AWS Lambda / Netlify v1 runtime. */
export interface NetlifyEvent {
  httpMethod?: string;
  path?: string;
  headers?: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined>;
  body?: string | null;
}

/** Netlify Function JSON response envelope. */
export interface NetlifyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

/** Typed domain error for malformed or missing JSON bodies. */
export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadRequestError';
  }
}

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
};

const rateBuckets = new Map<string, number[]>();

/** Reset in-memory rate-limit buckets (for isolated test suites). */
export function resetRateLimits(): void {
  rateBuckets.clear();
}

/** Check and record an AI endpoint hit for a given client IP. */
export function checkRateLimit(clientIp: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const recent = (rateBuckets.get(clientIp) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfter = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - recent[0])) / 1000));
    rateBuckets.set(clientIp, recent);
    return { allowed: false, retryAfter };
  }
  recent.push(now);
  rateBuckets.set(clientIp, recent);
  return { allowed: true, retryAfter: 0 };
}

/** Extract client IP safely from Netlify or proxy headers. */
export function extractClientIp(event: NetlifyEvent): string {
  const nfIp = event.headers?.['x-nf-client-connection-ip'];
  if (nfIp) return nfIp.trim();
  const forwarded = event.headers?.['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

/** Parse JSON request body safely without throwing raw SyntaxError leaks. */
export function parseJsonBody(rawBody: string | null | undefined): Record<string, unknown> {
  if (!rawBody || !rawBody.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new BadRequestError('Request body must be a JSON object.');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof BadRequestError) throw err;
    throw new BadRequestError('Malformed JSON payload.');
  }
}

/** Build a standardized JSON response with strict HTTP security headers. */
export function jsonResponse(
  statusCode: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
): NetlifyResponse {
  return {
    statusCode,
    headers: { ...SECURITY_HEADERS, ...extraHeaders },
    body: JSON.stringify(body),
  };
}

/** Build a standardized, secret-free error JSON envelope. */
export function errorResponse(
  statusCode: number,
  error: string,
  detail: string,
  code: string,
  extraHeaders: Record<string, string> = {},
): NetlifyResponse {
  return jsonResponse(statusCode, { error, detail, code }, extraHeaders);
}
