import type { VaultFilter, VaultItem, VaultItemDraft } from '../types';

export function createSeedVaultItems(nowIso: string = new Date().toISOString()): VaultItem[] {
  return [
    {
      id: 'seed-locker-code',
      title: 'Travel Locker Code',
      category: 'code',
      secretValue: '7429',
      hint: 'Airport Terminal B · carry-on strap lock',
      maskedByDefault: true,
      updatedAt: nowIso,
    },
    {
      id: 'seed-wifi-key',
      title: 'Home Wi-Fi Key',
      category: 'code',
      secretValue: 'calm-frost-814',
      hint: 'Living room fiber router · guest network',
      maskedByDefault: true,
      updatedAt: nowIso,
    },
    {
      id: 'seed-recovery-note',
      title: 'Backup Recovery Note',
      category: 'note',
      secretValue: 'Harbor-44 / Cedar-19 / Glass-72 / Pine-08',
      hint: 'Mirrored in paper notebook · desk drawer',
      maskedByDefault: true,
      updatedAt: nowIso,
    },
  ];
}

function normalizeSearch(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function filterVaultItems(
  items: readonly VaultItem[],
  filter: VaultFilter,
  query: string,
): VaultItem[] {
  const trimmed = query.trim().toLowerCase();
  const normalizedQuery = normalizeSearch(trimmed);
  return items.filter((item) => {
    if (filter !== 'all' && item.category !== filter) return false;
    if (!trimmed) return true;
    const fields = [item.title, item.hint, item.category];
    return fields.some(
      (field) =>
        field.toLowerCase().includes(trimmed) ||
        (normalizedQuery.length > 0 && normalizeSearch(field).includes(normalizedQuery)),
    );
  });
}

export interface VaultValidationResult {
  valid: boolean;
  errors: {
    title?: string;
    secretValue?: string;
  };
}

export function validateVaultDraft(draft: VaultItemDraft): VaultValidationResult {
  const errors: VaultValidationResult['errors'] = {};
  if (!draft.title.trim()) {
    errors.title = 'Enter a short title for this item.';
  } else if (draft.title.trim().length > 60) {
    errors.title = 'Keep the title under 60 characters.';
  }

  if (!draft.secretValue.trim()) {
    errors.secretValue = 'Enter the secret code or note text.';
  } else if (draft.secretValue.trim().length > 400) {
    errors.secretValue = 'Keep the value under 400 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateVaultId(nowMs: number = Date.now()): string {
  const rand = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, '0');
  return `item-${nowMs.toString(36)}-${rand}`;
}

export function addVaultItem(
  items: readonly VaultItem[],
  draft: VaultItemDraft,
  nowIso: string = new Date().toISOString(),
  id: string = generateVaultId(),
): VaultItem[] {
  const validation = validateVaultDraft(draft);
  if (!validation.valid) {
    throw new Error(validation.errors.title ?? validation.errors.secretValue ?? 'Invalid vault item');
  }
  const newItem: VaultItem = {
    id,
    title: draft.title.trim(),
    category: draft.category,
    secretValue: draft.secretValue.trim(),
    hint: draft.hint.trim(),
    maskedByDefault: draft.maskedByDefault,
    updatedAt: nowIso,
  };
  return [newItem, ...items];
}

export function updateVaultItem(
  items: readonly VaultItem[],
  id: string,
  draft: VaultItemDraft,
  nowIso: string = new Date().toISOString(),
): VaultItem[] {
  const validation = validateVaultDraft(draft);
  if (!validation.valid) {
    throw new Error(validation.errors.title ?? validation.errors.secretValue ?? 'Invalid vault item');
  }
  return items.map((item) =>
    item.id === id
      ? {
          ...item,
          title: draft.title.trim(),
          category: draft.category,
          secretValue: draft.secretValue.trim(),
          hint: draft.hint.trim(),
          maskedByDefault: draft.maskedByDefault,
          updatedAt: nowIso,
        }
      : item,
  );
}

export function deleteVaultItem(items: readonly VaultItem[], id: string): VaultItem[] {
  return items.filter((item) => item.id !== id);
}

export function maskSecret(value: string): string {
  if (!value) return '';
  const visibleLen = Math.min(Math.max(value.length, 6), 14);
  return '•'.repeat(visibleLen);
}
