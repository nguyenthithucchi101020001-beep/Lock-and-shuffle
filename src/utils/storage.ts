import type { DriftPreferences, PersistedDriftState, SessionHistoryEntry } from '../types';
import { DEFAULT_DEMO_PIN, PIN_LENGTH, createPinCredential } from './security';
import { createSeedVaultItems } from './vault';

const STORAGE_KEY = 'driftkey_state_v1';
const STATE_VERSION = 1;
const MAX_HISTORY_ITEMS = 8;

export const DEFAULT_PREFERENCES: DriftPreferences = {
  keypadMode: 'randomized',
  verticalDriftEnabled: true,
  stealthTap: false,
  showDemoHint: true,
};

export async function createDefaultState(): Promise<PersistedDriftState> {
  const credential = await createPinCredential(DEFAULT_DEMO_PIN, PIN_LENGTH);
  return {
    version: STATE_VERSION,
    credential,
    preferences: { ...DEFAULT_PREFERENCES },
    vaultItems: createSeedVaultItems(),
    history: [],
  };
}

export function loadPersistedState(): PersistedDriftState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDriftState>;
    if (
      parsed.version !== STATE_VERSION ||
      !parsed.credential ||
      typeof parsed.credential.salt !== 'string' ||
      typeof parsed.credential.hash !== 'string' ||
      !Array.isArray(parsed.vaultItems) ||
      !parsed.preferences
    ) {
      return null;
    }

    return {
      version: STATE_VERSION,
      credential: {
        salt: parsed.credential.salt,
        hash: parsed.credential.hash,
        length: typeof parsed.credential.length === 'number' ? parsed.credential.length : PIN_LENGTH,
      },
      preferences: {
        keypadMode: parsed.preferences.keypadMode === 'fixed' ? 'fixed' : 'randomized',
        verticalDriftEnabled: Boolean(parsed.preferences.verticalDriftEnabled),
        stealthTap: Boolean(parsed.preferences.stealthTap),
        showDemoHint:
          typeof parsed.preferences.showDemoHint === 'boolean'
            ? parsed.preferences.showDemoHint
            : true,
      },
      vaultItems: parsed.vaultItems,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, MAX_HISTORY_ITEMS) : [],
    };
  } catch {
    return null;
  }
}

export function savePersistedState(state: PersistedDriftState): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...state,
        history: state.history.slice(0, MAX_HISTORY_ITEMS),
      }),
    );
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function appendHistoryEntry(
  history: readonly SessionHistoryEntry[],
  entry: Omit<SessionHistoryEntry, 'id'>,
): SessionHistoryEntry[] {
  const newEntry: SessionHistoryEntry = {
    ...entry,
    id: `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  };
  return [newEntry, ...history].slice(0, MAX_HISTORY_ITEMS);
}
