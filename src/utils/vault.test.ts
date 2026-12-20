import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addVaultItem,
  createSeedVaultItems,
  deleteVaultItem,
  filterVaultItems,
  maskSecret,
  updateVaultItem,
  validateVaultDraft,
} from './vault';

test('createSeedVaultItems produces 3 valid starter items', () => {
  const items = createSeedVaultItems('2026-12-19T12:00:00.000Z');
  assert.equal(items.length, 3);
  assert.ok(items.some((item) => item.category === 'code'));
  assert.ok(items.some((item) => item.category === 'note'));
});

test('filterVaultItems filters by category and search query', () => {
  const items = createSeedVaultItems();
  assert.equal(filterVaultItems(items, 'all', '').length, 3);
  assert.equal(filterVaultItems(items, 'note', '').length, 1);
  assert.equal(filterVaultItems(items, 'code', '').length, 2);
  assert.equal(filterVaultItems(items, 'all', 'wifi').length, 1);
  assert.equal(filterVaultItems(items, 'note', 'wifi').length, 0);
});

test('validateVaultDraft rejects blank title or secret', () => {
  const res = validateVaultDraft({
    title: '  ',
    category: 'code',
    secretValue: '',
    hint: '',
    maskedByDefault: true,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.title);
  assert.ok(res.errors.secretValue);
});

test('addVaultItem, updateVaultItem, and deleteVaultItem manage records cleanly', () => {
  const initial = createSeedVaultItems();
  const added = addVaultItem(
    initial,
    {
      title: 'Bike Lock',
      category: 'code',
      secretValue: '9104',
      hint: 'Garage rack',
      maskedByDefault: true,
    },
    '2026-12-19T12:05:00.000Z',
    'test-bike-1',
  );
  assert.equal(added.length, 4);
  assert.equal(added[0].id, 'test-bike-1');

  const updated = updateVaultItem(
    added,
    'test-bike-1',
    {
      title: 'Bike U-Lock',
      category: 'code',
      secretValue: '5512',
      hint: 'Front rack',
      maskedByDefault: false,
    },
    '2026-12-19T12:10:00.000Z',
  );
  assert.equal(updated[0].title, 'Bike U-Lock');
  assert.equal(updated[0].secretValue, '5512');
  assert.equal(updated[0].maskedByDefault, false);

  const removed = deleteVaultItem(updated, 'test-bike-1');
  assert.equal(removed.length, 3);
  assert.equal(removed.some((item) => item.id === 'test-bike-1'), false);
});

test('maskSecret masks values with consistent bullet dots', () => {
  assert.equal(maskSecret(''), '');
  assert.equal(maskSecret('1234'), '••••••');
  assert.equal(maskSecret('super-long-recovery-seed-phrase'), '••••••••••••••');
});
