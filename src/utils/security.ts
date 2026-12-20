import type { LockoutState, PinCredential } from '../types';

export const STANDARD_KEYPAD_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

export const DEFAULT_DEMO_PIN = '2480';

export const PIN_LENGTH = 4;

export const ALLOWED_PIN_LENGTHS = [4, 6, 8] as const;

export const PBKDF2_ITERATIONS = 100_000;

export const TOTAL_KEYPAD_PERMUTATIONS = 3_628_800; // 10!

export const DEFAULT_VERTICAL_RANGE = {
  minPx: -34,
  maxPx: 34,
  stepPx: 2,
} as const;

const COMMON_WEAK_PINS = new Set([
  '0000',
  '1111',
  '2222',
  '3333',
  '4444',
  '5555',
  '6666',
  '7777',
  '8888',
  '9999',
  '1234',
  '4321',
  '1212',
  '1122',
  '2580',
  '0852',
  '1379',
  '2000',
  '1990',
  '1999',
  '2024',
  '2025',
  '2026',
  '123456',
  '654321',
  '000000',
  '111111',
  '121212',
  '123123',
  '12345678',
  '87654321',
  '00000000',
  '11111111',
]);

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
 * Shuffling protects only against visual observation; it does not increase
 * secret keyspace entropy.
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

  return [...candidate.slice(1), candidate[0]];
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

/**
 * Actual keyspace size (10^length). Independent of visual button shuffling.
 */
export function getPinKeyspace(length: number): number {
  return 10 ** length;
}

export interface PinStrengthAssessment {
  level: 'weak' | 'moderate' | 'strong';
  blocked: boolean;
  reason: string;
}

function isSequentialDigits(pin: string): boolean {
  if (pin.length < 4) return false;
  let ascending = true;
  let descending = true;
  for (let i = 1; i < pin.length; i += 1) {
    const prev = Number(pin[i - 1]);
    const curr = Number(pin[i]);
    if (curr !== (prev + 1) % 10) ascending = false;
    if (curr !== (prev + 9) % 10) descending = false;
  }
  return ascending || descending;
}

function isAllSameDigit(pin: string): boolean {
  return /^(\d)\1+$/.test(pin);
}

function hasRepeatedBlock(pin: string): boolean {
  if (pin.length === 4) {
    return pin.slice(0, 2) === pin.slice(2, 4);
  }
  if (pin.length === 6) {
    return pin.slice(0, 3) === pin.slice(3, 6) || (pin.slice(0, 2) === pin.slice(2, 4) && pin.slice(2, 4) === pin.slice(4, 6));
  }
  if (pin.length === 8) {
    return pin.slice(0, 4) === pin.slice(4, 8);
  }
  return false;
}

/**
 * Evaluates secret strength strictly on the PIN itself (ignoring button layout).
 */
export function evaluatePinStrength(pin: string): PinStrengthAssessment {
  if (!/^\d+$/.test(pin)) {
    return { level: 'weak', blocked: true, reason: 'Use digits 0–9 only.' };
  }
  if (COMMON_WEAK_PINS.has(pin) || isAllSameDigit(pin) || isSequentialDigits(pin)) {
    return {
      level: 'weak',
      blocked: true,
      reason: 'Common or sequential PIN — choose a harder combination.',
    };
  }
  if (hasRepeatedBlock(pin)) {
    return {
      level: 'weak',
      blocked: true,
      reason: 'Repeated pattern detected — avoid repeating digit groups.',
    };
  }
  if (pin.length <= 4) {
    return {
      level: 'moderate',
      blocked: false,
      reason: '4 digits have only 10,000 possibilities. 6 or 8 digits are much safer.',
    };
  }
  return {
    level: 'strong',
    blocked: false,
    reason: `${getPinKeyspace(pin.length).toLocaleString()} combinations.`,
  };
}

/**
 * Exponential brute-force cooldown policy.
 * Attempts 1–2: no delay
 * Attempt 3: 5s, Attempt 4: 15s, Attempt 5: 30s, Attempt 6+: 60s
 */
export function getLockoutDurationMs(failedAttempts: number): number {
  if (failedAttempts < 3) return 0;
  if (failedAttempts === 3) return 5_000;
  if (failedAttempts === 4) return 15_000;
  if (failedAttempts === 5) return 30_000;
  return 60_000;
}

export function createInitialLockoutState(): LockoutState {
  return { failedAttempts: 0, lockedUntilMs: null };
}

export function recordFailedAttempt(prev: LockoutState, nowMs: number = Date.now()): LockoutState {
  const failedAttempts = prev.failedAttempts + 1;
  const durationMs = getLockoutDurationMs(failedAttempts);
  return {
    failedAttempts,
    lockedUntilMs: durationMs > 0 ? nowMs + durationMs : null,
  };
}

export function getLockoutRemainingMs(lockout: LockoutState, nowMs: number = Date.now()): number {
  if (!lockout.lockedUntilMs) return 0;
  return Math.max(0, lockout.lockedUntilMs - nowMs);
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

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(Math.floor(hex.length / 2)));
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fallbackHashHex(input: string, iterations: number): string {
  let acc = input;
  const rounds = Math.min(Math.max(iterations, 1), 2000);
  for (let r = 0; r < rounds; r += 1) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < acc.length; i += 1) {
      const c = acc.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= c + i * 31 + r;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    acc = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  }
  return acc;
}

export async function derivePinHashPBKDF2(
  pin: string,
  saltHex: string,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<string> {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.subtle && typeof cryptoObj.subtle.importKey === 'function') {
    const keyMaterial = await cryptoObj.subtle.importKey(
      'raw',
      new TextEncoder().encode(pin),
      { name: 'PBKDF2' },
      false,
      ['deriveBits'],
    );
    const derivedBits = await cryptoObj.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: hexToBytes(saltHex),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return bytesToHex(new Uint8Array(derivedBits));
  }
  return fallbackHashHex(`${saltHex}:${pin}`, iterations);
}

/**
 * Legacy single-pass SHA-256 check solely so existing local browser profiles
 * migrate smoothly to PBKDF2-HMAC-SHA256 on first unlock.
 */
export async function hashPinLegacy(pin: string, salt: string): Promise<string> {
  const payload = `${salt}:${pin}`;
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.subtle && typeof cryptoObj.subtle.digest === 'function') {
    const encoded = new TextEncoder().encode(payload);
    const digest = await cryptoObj.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  return fallbackHashHex(payload, 1);
}

export async function createPinCredential(
  pin: string,
  length: number = pin.length,
): Promise<PinCredential> {
  if (!isValidPin(pin, length)) {
    throw new Error(`PIN must be exactly ${length} digits`);
  }
  const salt = generateSalt(16);
  const hash = await derivePinHashPBKDF2(pin, salt, PBKDF2_ITERATIONS);
  return {
    salt,
    hash,
    length,
    kdf: 'pbkdf2-sha256',
    iterations: PBKDF2_ITERATIONS,
  };
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyPin(pin: string, credential: PinCredential): Promise<boolean> {
  if (!isValidPin(pin, credential.length)) return false;
  const computed =
    credential.kdf === 'pbkdf2-sha256'
      ? await derivePinHashPBKDF2(pin, credential.salt, credential.iterations || PBKDF2_ITERATIONS)
      : await hashPinLegacy(pin, credential.salt);
  return timingSafeHexEqual(computed, credential.hash);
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
  if (index === -1 || index === 9) return { row: 3, col: 1 };
  return { row: Math.floor(index / 3), col: index % 3 };
}

export function getAutoLockDelayMs(setting: 'immediate' | '30s' | '2m' | 'off'): number | null {
  switch (setting) {
    case 'immediate':
      return 0;
    case '30s':
      return 30_000;
    case '2m':
      return 120_000;
    case 'off':
      return null;
  }
}

export function shouldAutoLock(
  setting: 'immediate' | '30s' | '2m' | 'off',
  hiddenAtMs: number | null,
  nowMs: number = Date.now(),
): boolean {
  if (hiddenAtMs === null) return false;
  const delayMs = getAutoLockDelayMs(setting);
  if (delayMs === null) return false;
  return nowMs - hiddenAtMs >= delayMs;
}
