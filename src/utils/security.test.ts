import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DEMO_PIN,
  STANDARD_KEYPAD_ORDER,
  computeVerticalOffset,
  countMovedKeys,
  createPinCredential,
  formatOffsetPx,
  getKeyGridCoordinate,
  isValidPin,
  ordersEqual,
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

test('isValidPin enforces exact numeric length', () => {
  assert.equal(isValidPin('2480'), true);
  assert.equal(isValidPin('248'), false);
  assert.equal(isValidPin('24801'), false);
  assert.equal(isValidPin('24a0'), false);
});

test('createPinCredential and verifyPin authenticate matching PINs only', async () => {
  const credential = await createPinCredential(DEFAULT_DEMO_PIN);
  assert.notEqual(credential.hash, DEFAULT_DEMO_PIN);
  assert.equal(await verifyPin(DEFAULT_DEMO_PIN, credential), true);
  assert.equal(await verifyPin('1111', credential), false);
  assert.equal(await verifyPin('248', credential), false);
});

test('getKeyGridCoordinate maps 0-9 keypad indices to 4x3 grid rows and columns', () => {
  assert.deepEqual(getKeyGridCoordinate(STANDARD_KEYPAD_ORDER, 1), { row: 0, col: 0 });
  assert.deepEqual(getKeyGridCoordinate(STANDARD_KEYPAD_ORDER, 5), { row: 1, col: 1 });
  assert.deepEqual(getKeyGridCoordinate(STANDARD_KEYPAD_ORDER, 9), { row: 2, col: 2 });
  assert.deepEqual(getKeyGridCoordinate(STANDARD_KEYPAD_ORDER, 0), { row: 3, col: 1 });
});
