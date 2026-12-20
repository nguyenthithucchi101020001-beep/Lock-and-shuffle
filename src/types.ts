export type KeypadMode = 'randomized' | 'fixed';

export type VaultCategory = 'note' | 'code';

export type VaultFilter = 'all' | VaultCategory;

export type SessionOutcome = 'unlocked' | 'failed' | 'locked_out' | 'reshuffled' | 'opened';

export interface PinCredential {
  salt: string;
  hash: string;
  length: number;
  kdf: 'pbkdf2-sha256' | 'sha256-legacy';
  iterations: number;
}

export interface LockoutState {
  failedAttempts: number;
  lockedUntilMs: number | null;
}

export type AutoLockSetting = 'immediate' | '30s' | '2m' | 'off';

export interface DriftPreferences {
  keypadMode: KeypadMode;
  verticalDriftEnabled: boolean;
  stealthTap: boolean;
  showDemoHint: boolean;
  accessibleLayout: boolean;
  autoLock: AutoLockSetting;
}

export interface VaultItem {
  id: string;
  title: string;
  category: VaultCategory;
  secretValue: string;
  hint: string;
  maskedByDefault: boolean;
  updatedAt: string;
}

export interface VaultItemDraft {
  title: string;
  category: VaultCategory;
  secretValue: string;
  hint: string;
  maskedByDefault: boolean;
}

export interface SessionHistoryEntry {
  id: string;
  timestamp: string;
  mode: KeypadMode;
  verticalOffsetPx: number;
  movedKeysCount: number;
  outcome: SessionOutcome;
}

export interface PersistedDriftState {
  version: number;
  credential: PinCredential;
  preferences: DriftPreferences;
  lockout: LockoutState;
  vaultItems: VaultItem[];
  history: SessionHistoryEntry[];
}
