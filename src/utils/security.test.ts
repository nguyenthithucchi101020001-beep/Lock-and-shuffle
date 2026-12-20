import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DEMO_PIN,
  PBKDF2_ITERATIONS,
  STANDARD_KEYPAD_ORDER,
  computeVerticalOffset,
  countMovedKeys,
  createInitialLockoutState,
  createPinCredential,
  evaluatePinStrength,
  formatOffsetPx,
  getAutoLockDelayMs,
  getKeyGridCoordinate,
  getLockoutDurationMs,
  getLockoutRemainingMs,
  getPinKeyspace,
  isValidPin,
  ordersEqual,
  recordFailedAttempt,
  shouldAutoLock,
  shuffleDigits,
  verifyPin,
} from './security';

test('shuffleDigits returns an exact permutation of 0-9', () => {
  const shuffled = shuffleDigits();
  assert.equal(shuffled.length, 10);
  assert.deepEqual([...shuffled].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('shuffleDigits guarantees a different order from previousOrder even with constant RNG', () => {
  const zeroRng = () => 0;
  const next = shuffleDigits(STANDARD_KEYPAD_ORDER, zeroRng);
  assert.equal(ordersEqual(next, STANDARD_KEYPAD_ORDER), false);
  assert.deepEqual([...next].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('countMovedKeys accurately counts changed key positions', () => {
  assert.equal(countMovedKeys(STANDARD_KEYPAD_ORDER, STANDARD_KEYPAD_ORDER), 0);
  const swapped = [2, 1, 3, 4, 5, 6, 7, 8, 9, 0];
  assert.equal(countMovedKeys(STANDARD_KEYPAD_ORDER, swapped), 2);
});

test('computeVerticalOffset returns 0 when disabled', () => {
  assert.equal(computeVerticalOffset({ enabled: false }), 0);
});

test('computeVerticalOffset clamps inside bounds and shifts away from previous offset', () => {
  for (let i = 0; i < 40; i += 1) {
    const val = computeVerticalOffset({
      enabled: true,
      minPx: -34,
      maxPx: 34,
      stepPx: 2,
      previousOffsetPx: 0,
      minDeltaPx: 10,
    });
    assert.ok(val >= -34 && val <= 34, `offset ${val} out of bounds`);
    assert.ok(Math.abs(val - 0) >= 10, `offset ${val} too close to previous`);
  }
});

test('formatOffsetPx formats positive, negative, and zero offsets clearly', () => {
  assert.equal(formatOffsetPx(0), '0 px');
  assert.equal(formatOffsetPx(18), '+18 px');
  assert.equal(formatOffsetPx(-24), '-24 px');
});

test('isValidPin and getPinKeyspace support 4, 6, and 8 digits', () => {
  assert.equal(isValidPin('2480', 4), true);
  assert.equal(isValidPin('248059', 6), true);
  assert.equal(isValidPin('24805917', 8), true);
  assert.equal(isValidPin('248', 4), false);
  assert.equal(isValidPin('24a0', 4), false);
  assert.equal(getPinKeyspace(4), 10_000);
  assert.equal(getPinKeyspace(6), 1_000_000);
  assert.equal(getPinKeyspace(8), 100_000_000);
});

test('evaluatePinStrength blocks weak/common/sequential/repeated PINs and rates entropy honestly', () => {
  assert.equal(evaluatePinStrength('1234').blocked, true);
  assert.equal(evaluatePinStrength('0000').blocked, true);
  assert.equal(evaluatePinStrength('2580').blocked, true);
  assert.equal(evaluatePinStrength('1212').blocked, true);
  assert.equal(evaluatePinStrength('864219').blocked, false);
  assert.equal(evaluatePinStrength('864219').level, 'strong');
  assert.equal(evaluatePinStrength('4829').level, 'moderate');
  assert.equal(evaluatePinStrength('4829').blocked, false);
});

test('exponential lockout policy triggers progressive cooldowns after 3 failures', () => {
  const now = 1_000_000;
  let state = createInitialLockoutState();
  state = recordFailedAttempt(state, now);
  state = recordFailedAttempt(state, now);
  assert.equal(getLockoutRemainingMs(state, now), 0);

  state = recordFailedAttempt(state, now);
  assert.equal(getLockoutDurationMs(state.failedAttempts), 5_000);
  assert.equal(getLockoutRemainingMs(state, now), 5_000);
  assert.equal(getLockoutRemainingMs(state, now + 5_000), 0);

  state = recordFailedAttempt(state, now + 6_000);
  assert.equal(getLockoutDurationMs(state.failedAttempts), 15_000);
  assert.equal(getLockoutRemainingMs(state, now + 6_000), 15_000);
});

test('createPinCredential uses PBKDF2-HMAC-SHA256 and verifies matching PINs only', async () => {
  const credential = await createPinCredential(DEFAULT_DEMO_PIN, 4);
  assert.equal(credential.kdf, 'pbkdf2-sha256');
  assert.equal(credential.iterations, PBKDF2_ITERATIONS);
  assert.notEqual(credential.hash, DEFAULT_DEMO_PIN);
  assert.equal(await verifyPin(DEFAULT_DEMO_PIN, credential), true);
  assert.equal(await verifyPin('1111', credential), false);

  const sixDigit = await createPinCredential('739154', 6);
  assert.equal(sixDigit.length, 6);
  assert.equal(await verifyPin('739154', sixDigit), true);
  assert.equal(await verifyPin('739155', sixDigit), false);
});

test('getKeyGridCoordinate maps 0-9 keypad indices to 4x3 grid rows and columns', () => {
  assert.deepEqual(getKeyGridCoordinate(STANDARD_KEYPAD_ORDER, 1), { row: 0, col: 0 });
  assert.deepEqual(getKeyGridCoordinate(STANDARD_KEYPAD_ORDER, 5), { row: 1, col: 1 });
  assert.deepEqual(getKeyGridCoordinate(STANDARD_KEYPAD_ORDER, 9), { row: 2, col: 2 });
  assert.deepEqual(getKeyGridCoordinate(STANDARD_KEYPAD_ORDER, 0), { row: 3, col: 1 });
});

test('getAutoLockDelayMs and shouldAutoLock handle all auto-lock timings and boundaries', () => {
  assert.equal(getAutoLockDelayMs('immediate'), 0);
  assert.equal(getAutoLockDelayMs('30s'), 30_000);
  assert.equal(getAutoLockDelayMs('2m'), 120_000);
  assert.equal(getAutoLockDelayMs('off'), null);

  assert.equal(shouldAutoLock('immediate', null, 1_000), false);
  assert.equal(shouldAutoLock('off', 1_000, 999_999), false);
  assert.equal(shouldAutoLock('immediate', 1_000, 1_000), true);

  assert.equal(shouldAutoLock('30s', 1_000, 30_999), false);
  assert.equal(shouldAutoLock('30s', 1_000, 31_000), true);

  assert.equal(shouldAutoLock('2m', 1_000, 120_999), false);
  assert.equal(shouldAutoLock('2m', 1_000, 121_000), true);
});

