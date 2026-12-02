import type { MergeRequestAuthor } from '@/frontend/modules/reviewQueue/entities/queueSources.js';

/** Lenient readers of server records: the legacy page read these fields without validation. */

export type PayloadRecord = Readonly<Record<string, unknown>>;

export function isPayloadRecord(value: unknown): value is PayloadRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function recordsOf(value: unknown): readonly PayloadRecord[] {
  return Array.isArray(value) ? value.filter(isPayloadRecord) : [];
}

export function textOf(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

export function textOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/** A non-empty string, else `null` (legacy truthiness checks). */
export function filledTextOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function countOf(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function authorOf(value: unknown): MergeRequestAuthor | null {
  if (!isPayloadRecord(value)) return null;
  const username = filledTextOrNull(value.username);
  if (username === null) return null;
  return { username, displayName: filledTextOrNull(value.displayName) };
}

export function errorOf(body: unknown): string | null {
  if (!isPayloadRecord(body)) return null;
  return body.error === undefined || body.error === null ? null : String(body.error);
}

export function succeeded(body: unknown): boolean {
  return isPayloadRecord(body) && body.success === true;
}

export function idsOf(value: unknown): readonly string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

/** Legacy `response.json()` rejected an empty or non-JSON answer: the action then failed like a network error. */
export function jsonBodyOf(response: { readonly body: unknown }): unknown {
  if (response.body === null || typeof response.body === 'string') {
    throw new Error('The server answered without JSON');
  }
  return response.body;
}
