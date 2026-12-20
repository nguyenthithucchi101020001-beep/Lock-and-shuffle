import { useCallback, useEffect, useRef, useState } from 'react';
import { LockScreen } from './components/LockScreen';
import { LockSettingsModal } from './components/LockSettingsModal';
import { MiniVault } from './components/MiniVault';
import { PinChangeModal } from './components/PinChangeModal';
import { VaultItemModal } from './components/VaultItemModal';
import type {
  AutoLockSetting,
  DriftPreferences,
  KeypadMode,
  PersistedDriftState,
  SessionOutcome,
  VaultItem,
  VaultItemDraft,
} from './types';
import {
  DEFAULT_DEMO_PIN,
  STANDARD_KEYPAD_ORDER,
  computeVerticalOffset,
  countMovedKeys,
  createInitialLockoutState,
  createPinCredential,
  getLockoutRemainingMs,
  recordFailedAttempt,
  shouldAutoLock,
  shuffleDigits,
  verifyPin,
} from './utils/security';
import {
  appendHistoryEntry,
  createDefaultState,
  loadPersistedState,
  savePersistedState,
} from './utils/storage';
import { addVaultItem, deleteVaultItem, updateVaultItem } from './utils/vault';

function generateSessionLayout(
  prefs: DriftPreferences,
  previousOrder?: readonly number[],
  previousOffsetPx?: number,
): { order: number[]; offsetPx: number; movedCount: number } {
  const useRandomized = prefs.keypadMode === 'randomized' && !prefs.accessibleLayout;
  const order = useRandomized
    ? shuffleDigits(previousOrder)
    : [...STANDARD_KEYPAD_ORDER];

  const offsetPx = computeVerticalOffset({
    enabled: prefs.verticalDriftEnabled && !prefs.accessibleLayout,
    previousOffsetPx,
  });

  const movedCount = countMovedKeys(STANDARD_KEYPAD_ORDER, order);
  return { order, offsetPx, movedCount };
}

export default function App() {
  const [persisted, setPersisted] = useState<PersistedDriftState | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isCustomPin, setIsCustomPin] = useState(false);

  // Active lock session state (PIN digits remain strictly in memory)
  const [keypadOrder, setKeypadOrder] = useState<number[]>(() => [...STANDARD_KEYPAD_ORDER]);
  const [verticalOffsetPx, setVerticalOffsetPx] = useState(0);
  const [enteredDigits, setEnteredDigits] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false);
  const [lockoutRemainingSec, setLockoutRemainingSec] = useState(0);

  // On-demand modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VaultItem | null>(null);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const errorResetTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const hiddenAtRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  // Hydrate persisted state and immediately open a fresh lock screen
  useEffect(() => {
    let active = true;
    const init = async () => {
      const existing = loadPersistedState();
      const baseState = existing ?? (await createDefaultState());
      if (!active) return;

      const usingDefaultPin =
        baseState.credential.length === DEFAULT_DEMO_PIN.length &&
        (await verifyPin(DEFAULT_DEMO_PIN, baseState.credential));
      if (!active) return;
      setIsCustomPin(!usingDefaultPin);

      const layout = generateSessionLayout(baseState.preferences);
      const nextHistory = appendHistoryEntry(baseState.history, {
        timestamp: new Date().toISOString(),
        mode: baseState.preferences.accessibleLayout ? 'fixed' : baseState.preferences.keypadMode,
        verticalOffsetPx: layout.offsetPx,
        movedKeysCount: layout.movedCount,
        outcome: 'opened',
      });

      const nextState: PersistedDriftState = {
        ...baseState,
        history: nextHistory,
      };

      setKeypadOrder(layout.order);
      setVerticalOffsetPx(layout.offsetPx);
      setLockoutRemainingSec(Math.ceil(getLockoutRemainingMs(baseState.lockout) / 1000));
      setPersisted(nextState);
      savePersistedState(nextState);
    };

    init();
    return () => {
      active = false;
      if (errorResetTimerRef.current) window.clearTimeout(errorResetTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Live exponential lockout countdown synced with persisted timestamp
  useEffect(() => {
    if (!persisted?.lockout.lockedUntilMs) {
      setLockoutRemainingSec(0);
      return;
    }

    const tick = () => {
      const remainingMs = getLockoutRemainingMs(persisted.lockout);
      const sec = Math.ceil(remainingMs / 1000);
      setLockoutRemainingSec(sec);
      if (sec <= 0) {
        setErrorMessage(null);
      }
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [persisted?.lockout]);

  const commitState = useCallback(
    (updater: (prev: PersistedDriftState) => PersistedDriftState) => {
      setPersisted((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        savePersistedState(next);
        return next;
      });
    },
    [],
  );

  const recordOutcome = useCallback(
    (outcome: SessionOutcome, mode: KeypadMode, offsetPx: number, movedKeysCount: number) => {
      commitState((prev) => ({
        ...prev,
        history: appendHistoryEntry(prev.history, {
          timestamp: new Date().toISOString(),
          mode,
          verticalOffsetPx: offsetPx,
          movedKeysCount,
          outcome,
        }),
      }));
    },
    [commitState],
  );

  const lockAndShuffle = useCallback(
    (overridePrefs?: DriftPreferences, silentToast = false) => {
      if (!persisted && !overridePrefs) return;
      const activePrefs = overridePrefs ?? persisted!.preferences;

      if (errorResetTimerRef.current) {
        window.clearTimeout(errorResetTimerRef.current);
        errorResetTimerRef.current = null;
      }

      const layout = generateSessionLayout(activePrefs, keypadOrder, verticalOffsetPx);
      setKeypadOrder(layout.order);
      setVerticalOffsetPx(layout.offsetPx);
      setEnteredDigits('');
      setErrorMessage(null);
      setIsUnlocked(false);
      setIsVerifying(false);
      setItemModalOpen(false);
      setEditingItem(null);
      setPinModalOpen(false);
      hiddenAtRef.current = null;

      const effectiveMode: KeypadMode = activePrefs.accessibleLayout
        ? 'fixed'
        : activePrefs.keypadMode;
      recordOutcome('reshuffled', effectiveMode, layout.offsetPx, layout.movedCount);
      if (!silentToast) {
        showToast(
          effectiveMode === 'randomized'
            ? 'Keypad shuffled'
            : 'Fixed order locked',
        );
      }
    },
    [persisted, keypadOrder, verticalOffsetPx, recordOutcome, showToast],
  );

  // Second-layer auto-lock when leaving the app/tab or locking the phone
  useEffect(() => {
    if (!persisted) return;
    const autoLock = persisted.preferences.autoLock;

    const handleVisibilityChange = () => {
      if (!isUnlocked || autoLock === 'off') {
        hiddenAtRef.current = null;
        return;
      }

      if (document.visibilityState === 'hidden') {
        if (autoLock === 'immediate') {
          hiddenAtRef.current = null;
          lockAndShuffle(undefined, true);
        } else {
          hiddenAtRef.current = Date.now();
        }
      } else if (document.visibilityState === 'visible') {
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (shouldAutoLock(autoLock, hiddenAt, Date.now())) {
          lockAndShuffle(undefined, true);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [persisted, isUnlocked, lockAndShuffle]);

  const handleDigitPress = useCallback(
    async (digit: number) => {
      if (!persisted || isUnlocked || isVerifying) return;
      if (getLockoutRemainingMs(persisted.lockout) > 0) return;
      if (enteredDigits.length >= persisted.credential.length) return;

      if (errorMessage) {
        setErrorMessage(null);
      }

      const nextDigits = `${enteredDigits}${digit}`;
      setEnteredDigits(nextDigits);

      if (nextDigits.length < persisted.credential.length) {
        return;
      }

      setIsVerifying(true);
      const matches = await verifyPin(nextDigits, persisted.credential);
      const movedCount = countMovedKeys(STANDARD_KEYPAD_ORDER, keypadOrder);
      const effectiveMode: KeypadMode = persisted.preferences.accessibleLayout
        ? 'fixed'
        : persisted.preferences.keypadMode;

      if (matches) {
        // Silently upgrade legacy SHA-256 credentials to PBKDF2-HMAC-SHA256 on successful unlock
        const upgradedCredential =
          persisted.credential.kdf === 'pbkdf2-sha256'
            ? persisted.credential
            : await createPinCredential(nextDigits, persisted.credential.length);

        commitState((prev) => ({
          ...prev,
          credential: upgradedCredential,
          lockout: createInitialLockoutState(),
          history: appendHistoryEntry(prev.history, {
            timestamp: new Date().toISOString(),
            mode: effectiveMode,
            verticalOffsetPx,
            movedKeysCount: movedCount,
            outcome: 'unlocked',
          }),
        }));
        setEnteredDigits('');
        setErrorMessage(null);
        setLockoutRemainingSec(0);
        setIsVerifying(false);
        setIsUnlocked(true);
      } else {
        const nextLockout = recordFailedAttempt(persisted.lockout);
        const remainingSec = Math.ceil(getLockoutRemainingMs(nextLockout) / 1000);
        const outcome: SessionOutcome = remainingSec > 0 ? 'locked_out' : 'failed';

        commitState((prev) => ({
          ...prev,
          lockout: nextLockout,
          history: appendHistoryEntry(prev.history, {
            timestamp: new Date().toISOString(),
            mode: effectiveMode,
            verticalOffsetPx,
            movedKeysCount: movedCount,
            outcome,
          }),
        }));

        const attemptsLeft = Math.max(0, 3 - nextLockout.failedAttempts);
        setErrorMessage(
          remainingSec > 0
            ? `Locked for ${remainingSec}s`
            : attemptsLeft === 1
              ? 'Incorrect passcode · 1 try before cooldown'
              : 'Incorrect passcode — try again',
        );
        setLockoutRemainingSec(remainingSec);
        setShakeNonce((n) => n + 1);

        errorResetTimerRef.current = window.setTimeout(() => {
          setEnteredDigits('');
          setIsVerifying(false);
        }, 420);
      }
    },
    [
      persisted,
      isUnlocked,
      isVerifying,
      enteredDigits,
      errorMessage,
      keypadOrder,
      verticalOffsetPx,
      commitState,
    ],
  );

  const handleBackspace = useCallback(() => {
    if (!persisted || isUnlocked || isVerifying || lockoutRemainingSec > 0) return;
    setErrorMessage(null);
    setEnteredDigits((prev) => prev.slice(0, -1));
  }, [persisted, isUnlocked, isVerifying, lockoutRemainingSec]);

  const handleClear = useCallback(() => {
    if (!persisted || isUnlocked || isVerifying || lockoutRemainingSec > 0) return;
    setErrorMessage(null);
    setEnteredDigits('');
  }, [persisted, isUnlocked, isVerifying, lockoutRemainingSec]);

  // Physical keyboard support while on the lock screen
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isUnlocked || settingsOpen || itemModalOpen || pinModalOpen || lockoutRemainingSec > 0) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }

      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleDigitPress(Number(event.key));
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        handleClear();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isUnlocked,
    settingsOpen,
    itemModalOpen,
    pinModalOpen,
    lockoutRemainingSec,
    handleDigitPress,
    handleBackspace,
    handleClear,
  ]);

  // Preference handlers
  const handleChangeMode = (mode: KeypadMode) => {
    if (!persisted) return;
    const nextPrefs: DriftPreferences = {
      ...persisted.preferences,
      keypadMode: mode,
      accessibleLayout: mode === 'randomized' ? false : persisted.preferences.accessibleLayout,
    };
    const nextOrder =
      mode === 'randomized' ? shuffleDigits(keypadOrder) : [...STANDARD_KEYPAD_ORDER];
    setKeypadOrder(nextOrder);
    setEnteredDigits('');
    setErrorMessage(null);
    commitState((prev) => ({
      ...prev,
      preferences: nextPrefs,
      history: appendHistoryEntry(prev.history, {
        timestamp: new Date().toISOString(),
        mode,
        verticalOffsetPx,
        movedKeysCount: countMovedKeys(STANDARD_KEYPAD_ORDER, nextOrder),
        outcome: 'reshuffled',
      }),
    }));
  };

  const handleToggleAccessibleLayout = () => {
    if (!persisted) return;
    const nextAccessible = !persisted.preferences.accessibleLayout;
    const nextPrefs: DriftPreferences = {
      ...persisted.preferences,
      accessibleLayout: nextAccessible,
      keypadMode: nextAccessible ? 'fixed' : 'randomized',
      verticalDriftEnabled: !nextAccessible,
      stealthTap: nextAccessible ? false : persisted.preferences.stealthTap,
    };
    const layout = generateSessionLayout(nextPrefs, keypadOrder, verticalOffsetPx);
    setKeypadOrder(layout.order);
    setVerticalOffsetPx(layout.offsetPx);
    setEnteredDigits('');
    setErrorMessage(null);
    commitState((prev) => ({
      ...prev,
      preferences: nextPrefs,
    }));
    showToast(nextAccessible ? 'Accessible fixed layout on' : 'Randomized layout restored');
  };

  const handleToggleVerticalDrift = () => {
    if (!persisted || persisted.preferences.accessibleLayout) return;
    const enabled = !persisted.preferences.verticalDriftEnabled;
    const nextPrefs: DriftPreferences = { ...persisted.preferences, verticalDriftEnabled: enabled };
    const nextOffset = computeVerticalOffset({
      enabled,
      previousOffsetPx: verticalOffsetPx,
    });
    setVerticalOffsetPx(nextOffset);
    commitState((prev) => ({
      ...prev,
      preferences: nextPrefs,
    }));
  };

  const handleToggleStealthTap = () => {
    if (!persisted || persisted.preferences.accessibleLayout) return;
    commitState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, stealthTap: !prev.preferences.stealthTap },
    }));
  };

  const handleToggleDemoHint = () => {
    if (!persisted) return;
    commitState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, showDemoHint: !prev.preferences.showDemoHint },
    }));
  };

  const handleChangeAutoLock = (setting: AutoLockSetting) => {
    if (!persisted) return;
    hiddenAtRef.current = null;
    commitState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, autoLock: setting },
    }));
  };

  // Vault handlers
  const handleSaveVaultItem = (draft: VaultItemDraft, editingId?: string) => {
    commitState((prev) => ({
      ...prev,
      vaultItems: editingId
        ? updateVaultItem(prev.vaultItems, editingId, draft)
        : addVaultItem(prev.vaultItems, draft),
    }));
    showToast(editingId ? 'Vault item updated' : 'Added to vault');
  };

  const handleDeleteVaultItem = (id: string) => {
    commitState((prev) => ({
      ...prev,
      vaultItems: deleteVaultItem(prev.vaultItems, id),
    }));
    showToast('Item deleted');
  };

  // PIN change & demo reset handlers
  const handleUpdatePin = async (newPin: string, newLength: number, lockImmediately: boolean) => {
    const newCredential = await createPinCredential(newPin, newLength);
    const matchesDefault = newLength === DEFAULT_DEMO_PIN.length && newPin === DEFAULT_DEMO_PIN;
    setIsCustomPin(!matchesDefault);

    commitState((prev) => ({
      ...prev,
      credential: newCredential,
      lockout: createInitialLockoutState(),
    }));
    setLockoutRemainingSec(0);

    if (lockImmediately) {
      lockAndShuffle(undefined, true);
      showToast(`${newLength}-digit passcode saved`);
    } else {
      showToast('Passcode updated');
    }
  };

  const handleResetDemo = async () => {
    const fresh = await createDefaultState();
    const layout = generateSessionLayout(fresh.preferences, keypadOrder, verticalOffsetPx);
    fresh.history = appendHistoryEntry([], {
      timestamp: new Date().toISOString(),
      mode: fresh.preferences.keypadMode,
      verticalOffsetPx: layout.offsetPx,
      movedKeysCount: layout.movedCount,
      outcome: 'opened',
    });
    setPersisted(fresh);
    savePersistedState(fresh);
    setKeypadOrder(layout.order);
    setVerticalOffsetPx(layout.offsetPx);
    setEnteredDigits('');
    setErrorMessage(null);
    setLockoutRemainingSec(0);
    setIsCustomPin(false);
    setIsUnlocked(false);
    showToast('Demo vault and PIN 2480 restored');
  };

  const handleFailedCurrentPin = useCallback((): number => {
    if (!persisted) return 0;
    const nextLockout = recordFailedAttempt(persisted.lockout);
    const remainingSec = Math.ceil(getLockoutRemainingMs(nextLockout) / 1000);
    const movedCount = countMovedKeys(STANDARD_KEYPAD_ORDER, keypadOrder);
    const effectiveMode: KeypadMode = persisted.preferences.accessibleLayout
      ? 'fixed'
      : persisted.preferences.keypadMode;

    commitState((prev) => ({
      ...prev,
      lockout: nextLockout,
      history: appendHistoryEntry(prev.history, {
        timestamp: new Date().toISOString(),
        mode: effectiveMode,
        verticalOffsetPx,
        movedKeysCount: movedCount,
        outcome: remainingSec > 0 ? 'locked_out' : 'failed',
      }),
    }));

    setLockoutRemainingSec(remainingSec);
    if (remainingSec > 0) {
      setErrorMessage(`Locked for ${remainingSec}s`);
      showToast(`Too many attempts · wait ${remainingSec}s`);
    }
    return remainingSec;
  }, [persisted, keypadOrder, verticalOffsetPx, commitState, showToast]);

  if (!persisted) {
    return (
      <div className="drift-canvas-bg flex min-h-[100dvh] items-center justify-center">
        <p className="text-sm font-medium text-slate-600">Loading…</p>
      </div>
    );
  }

  return (
    <div
      data-app-state={isUnlocked ? 'unlocked' : 'locked'}
      className="drift-canvas-bg flex h-[100dvh] w-full items-center justify-center overflow-hidden sm:p-6"
    >
      {/* Pure focused phone lock screen: full-bleed on mobile, clean frosted handset on larger screens */}
      <main className="h-full w-full overflow-hidden sm:h-[min(760px,calc(100dvh-3rem))] sm:w-[376px] sm:rounded-[46px] sm:border sm:border-white/95 sm:bg-white/65 sm:p-2.5 sm:shadow-[0_28px_72px_-24px_rgba(15,23,42,0.22),0_2px_6px_rgba(15,23,42,0.05)] sm:backdrop-blur-2xl">
        <div className="relative h-full w-full overflow-hidden bg-white sm:rounded-[36px] sm:border sm:border-slate-900/6">
          {/* Minimal speaker notch capsule on desktop/tablet frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute top-2.5 left-1/2 z-20 h-[22px] w-[88px] -translate-x-1/2 rounded-full bg-slate-900/88"
          />

          {isUnlocked ? (
            <MiniVault
              items={persisted.vaultItems}
              onLockNow={() => lockAndShuffle()}
              onAddItem={() => {
                setEditingItem(null);
                setItemModalOpen(true);
              }}
              onEditItem={(item) => {
                setEditingItem(item);
                setItemModalOpen(true);
              }}
              onDeleteItem={handleDeleteVaultItem}
              onOpenPinSettings={() => setPinModalOpen(true)}
            />
          ) : (
            <LockScreen
              keypadOrder={keypadOrder}
              verticalOffsetPx={verticalOffsetPx}
              pinLength={persisted.credential.length}
              enteredLength={enteredDigits.length}
              errorMessage={errorMessage}
              lockoutRemainingSec={lockoutRemainingSec}
              shakeNonce={shakeNonce}
              preferences={persisted.preferences}
              isVerifying={isVerifying}
              onDigitPress={handleDigitPress}
              onBackspace={handleBackspace}
              onClear={handleClear}
              onReshuffle={() => lockAndShuffle()}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenPinSettings={() => setPinModalOpen(true)}
              isCustomPin={isCustomPin}
            />
          )}
        </div>
      </main>

      {/* On-demand Lock Screen Options modal */}
      <LockSettingsModal
        isOpen={settingsOpen}
        preferences={persisted.preferences}
        pinLength={persisted.credential.length}
        isCustomPin={isCustomPin}
        isLockedOut={lockoutRemainingSec > 0}
        verticalOffsetPx={verticalOffsetPx}
        onClose={() => setSettingsOpen(false)}
        onOpenPinSettings={() => setPinModalOpen(true)}
        onChangeMode={handleChangeMode}
        onChangeAutoLock={handleChangeAutoLock}
        onToggleVerticalDrift={handleToggleVerticalDrift}
        onToggleStealthTap={handleToggleStealthTap}
        onToggleDemoHint={handleToggleDemoHint}
        onToggleAccessibleLayout={handleToggleAccessibleLayout}
        onReshuffleNow={() => lockAndShuffle()}
      />

      {/* Vault Item Create / Edit Modal */}
      <VaultItemModal
        isOpen={itemModalOpen}
        editingItem={editingItem}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveVaultItem}
      />

      {/* Change / Set PIN & Demo Reset Modal */}
      <PinChangeModal
        isOpen={pinModalOpen}
        credential={persisted.credential}
        isCustomPin={isCustomPin}
        isLocked={!isUnlocked}
        onClose={() => setPinModalOpen(false)}
        onUpdatePin={handleUpdatePin}
        onResetDemo={handleResetDemo}
        onFailedCurrentPin={handleFailedCurrentPin}
      />

      {/* Subtle transient feedback toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-drift-fade-up pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900/92 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
