import type { PinCredential } from '../types';

export const STANDARD_KEYPAD_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

export const DEFAULT_DEMO_PIN = '2480';

export const PIN_LENGTH = 4;

export const TOTAL_KEYPAD_PERMUTATIONS = 3_628_800; // 10!

export const DEFAULT_VERTICAL_RANGE = {
  minPx: -34,
  maxPx: 34,
  stepPx: 2,
} as const;

export type RandomIntFn = (maxExclusive: number) => number;

/**
 * Unbiased integer generator in [0, maxExclusive) using crypto.getRandomValues
 * with rejection sampling to eliminate modulo bias.
 */
export function createCryptoRandomInt(): RandomIntFn {
  return (maxExclusive: number): number => {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new Error(`maxExclusive must be a positive integer, received ${maxExclusive}`);
    }
    if (maxExclusive === 1) return 0;

    const cryptoObj = globalThis.crypto;
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      const range = 0x1_0000_0000;
      const limit = range - (range % maxExclusive);
      const buffer = new Uint32Array(1);
      let candidate = 0;
      do {
        cryptoObj.getRandomValues(buffer);
        candidate = buffer[0];
      } while (candidate >= limit);
      return candidate % maxExclusive;
    }

    return Math.floor(Math.random() * maxExclusive);
  };
}

export function ordersEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function countMovedKeys(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  let moved = 0;
  for (let i = 0; i < len; i += 1) {
    if (a[i] !== b[i]) moved += 1;
  }
  return moved;
}

/**
 * Generates an unbiased Fisher-Yates permutation of digits 0–9.
 * Guarantees the resulting order differs from previousOrder when provided.
 */
export function shuffleDigits(
  previousOrder?: readonly number[],
  rngInt: RandomIntFn = createCryptoRandomInt(),
): number[] {
  const runFisherYates = (): number[] => {
    const arr = [...STANDARD_KEYPAD_ORDER];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = rngInt(i + 1);
      const temp = arr[i];
      arr[i] = arr[j];
      arr[j] = temp;
    }
    return arr;
  };

  let candidate = runFisherYates();
  if (!previousOrder || !ordersEqual(candidate, previousOrder)) {
    return candidate;
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    candidate = runFisherYates();
    if (!ordersEqual(candidate, previousOrder)) {
      return candidate;
    }
  }

  // Deterministic guarantee if an injected RNG repeatedly returned the same order.
  const rotated = [...candidate.slice(1), candidate[0]];
  return rotated;
}

export interface VerticalOffsetOptions {
  enabled: boolean;
  minPx?: number;
  maxPx?: number;
  stepPx?: number;
  previousOffsetPx?: number;
  minDeltaPx?: number;
  rngInt?: RandomIntFn;
}

/**
 * Computes a bounded vertical offset (in CSS px) for transform: translateY(...)
 * so the keypad moves cleanly inside safe header/bottom margins.
 */
export function computeVerticalOffset(options: VerticalOffsetOptions): number {
  const {
    enabled,
    minPx = DEFAULT_VERTICAL_RANGE.minPx,
    maxPx = DEFAULT_VERTICAL_RANGE.maxPx,
    stepPx = DEFAULT_VERTICAL_RANGE.stepPx,
    previousOffsetPx,
    minDeltaPx = 10,
    rngInt = createCryptoRandomInt(),
  } = options;

  if (!enabled) return 0;

  const safeMin = Math.min(minPx, maxPx);
  const safeMax = Math.max(minPx, maxPx);
  const safeStep = Math.max(1, Math.round(stepPx));

  const values: number[] = [];
  for (let v = safeMin; v <= safeMax; v += safeStep) {
    values.push(v);
  }
  if (values.length === 0) return 0;
  if (values.length === 1) return values[0];

  const pick = () => values[rngInt(values.length)];

  let candidate = pick();
  if (previousOffsetPx === undefined || Math.abs(candidate - previousOffsetPx) >= minDeltaPx) {
    return candidate;
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    candidate = pick();
    if (Math.abs(candidate - previousOffsetPx) >= minDeltaPx) {
      return candidate;
    }
  }

  const farValues = values.filter((v) => Math.abs(v - previousOffsetPx) >= minDeltaPx);
  if (farValues.length > 0) {
    return farValues[0];
  }
  return candidate;
}

export function formatOffsetPx(offsetPx: number): string {
  if (offsetPx === 0) return '0 px';
  return offsetPx > 0 ? `+${offsetPx} px` : `${offsetPx} px`;
}

export function isValidPin(pin: string, length: number = PIN_LENGTH): boolean {
  if (typeof pin !== 'string') return false;
  return new RegExp(`^\\d{${length}}$`).test(pin);
}

export function generateSalt(byteLength: number = 16): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(byteLength);
    cryptoObj.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let fallback = '';
  for (let i = 0; i < byteLength; i += 1) {
    fallback += Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0');
  }
  return fallback;
}

/**
 * Pure JS FNV-1a double-width digest fallback used only when Web Crypto subtle
 * API is unavailable (e.g., insecure HTTP origins).
 */
function fallbackHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i * 31;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const payload = `${salt}:${pin}`;
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.subtle && typeof cryptoObj.subtle.digest === 'function') {
    const encoded = new TextEncoder().encode(payload);
    const digest = await cryptoObj.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return fallbackHashHex(payload);
}

export async function createPinCredential(
  pin: string,
  length: number = PIN_LENGTH,
): Promise<PinCredential> {
  if (!isValidPin(pin, length)) {
    throw new Error(`PIN must be exactly ${length} digits`);
  }
  const salt = generateSalt(16);
  const hash = await hashPin(pin, salt);
  return { salt, hash, length };
}

export async function verifyPin(pin: string, credential: PinCredential): Promise<boolean> {
  if (!isValidPin(pin, credential.length)) return false;
  const computed = await hashPin(pin, credential.salt);
  if (computed.length !== credential.hash.length) return false;
  // Constant-time style comparison
  let diff = 0;
  for (let i = 0; i < computed.length; i += 1) {
    diff |= computed.charCodeAt(i) ^ credential.hash.charCodeAt(i);
  }
  return diff === 0;
}

export function getDistinctVerticalStops(
  minPx: number = DEFAULT_VERTICAL_RANGE.minPx,
  maxPx: number = DEFAULT_VERTICAL_RANGE.maxPx,
  stepPx: number = DEFAULT_VERTICAL_RANGE.stepPx,
): number[] {
  const stops: number[] = [];
  for (let v = minPx; v <= maxPx; v += stepPx) {
    stops.push(v);
  }
  return stops;
}

export function getKeyGridCoordinate(order: readonly number[], digit: number): { row: number; col: number } {
  const index = order.indexOf(digit);
  if (index === -1) return { row: 3, col: 1 };
  if (index === 9) return { row: 3, col: 1 };
  return { row: Math.floor(index / 3), col: index % 3 };
}
