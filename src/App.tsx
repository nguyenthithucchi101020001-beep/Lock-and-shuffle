import { useCallback, useEffect, useRef, useState } from 'react';
import { LockScreen } from './components/LockScreen';
import { LockSettingsModal } from './components/LockSettingsModal';
import { MiniVault } from './components/MiniVault';
import { PinChangeModal } from './components/PinChangeModal';
import { VaultItemModal } from './components/VaultItemModal';
import type {
  DriftPreferences,
  KeypadMode,
  PersistedDriftState,
  SessionOutcome,
  VaultItem,
  VaultItemDraft,
} from './types';
import {
  DEFAULT_DEMO_PIN,
  PIN_LENGTH,
  STANDARD_KEYPAD_ORDER,
  computeVerticalOffset,
  countMovedKeys,
  createPinCredential,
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
  const order =
    prefs.keypadMode === 'randomized'
      ? shuffleDigits(previousOrder)
      : [...STANDARD_KEYPAD_ORDER];

  const offsetPx = computeVerticalOffset({
    enabled: prefs.verticalDriftEnabled,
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

  // On-demand modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VaultItem | null>(null);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const errorResetTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  // Hydrate persisted state and immediately open a fresh shuffled lock screen
  useEffect(() => {
    let active = true;
    const init = async () => {
      const existing = loadPersistedState();
      const baseState = existing ?? (await createDefaultState());
      if (!active) return;

      const usingDefaultPin = await verifyPin(DEFAULT_DEMO_PIN, baseState.credential);
      if (!active) return;
      setIsCustomPin(!usingDefaultPin);

      const layout = generateSessionLayout(baseState.preferences);
      const nextHistory = appendHistoryEntry(baseState.history, {
        timestamp: new Date().toISOString(),
        mode: baseState.preferences.keypadMode,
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

      recordOutcome('reshuffled', activePrefs.keypadMode, layout.offsetPx, layout.movedCount);
      if (!silentToast) {
        showToast(
          activePrefs.keypadMode === 'randomized'
            ? 'Keypad shuffled'
            : 'Fixed order locked',
        );
      }
    },
    [persisted, keypadOrder, verticalOffsetPx, recordOutcome, showToast],
  );

  const handleDigitPress = useCallback(
    async (digit: number) => {
      if (!persisted || isUnlocked || isVerifying) return;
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

      if (matches) {
        setEnteredDigits('');
        setErrorMessage(null);
        setIsVerifying(false);
        setIsUnlocked(true);
        recordOutcome('unlocked', persisted.preferences.keypadMode, verticalOffsetPx, movedCount);
      } else {
        setErrorMessage('Incorrect passcode — try again');
        setShakeNonce((n) => n + 1);
        recordOutcome('failed', persisted.preferences.keypadMode, verticalOffsetPx, movedCount);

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
      recordOutcome,
    ],
  );

  const handleBackspace = useCallback(() => {
    if (isUnlocked || isVerifying) return;
    setErrorMessage(null);
    setEnteredDigits((prev) => prev.slice(0, -1));
  }, [isUnlocked, isVerifying]);

  const handleClear = useCallback(() => {
    if (isUnlocked || isVerifying) return;
    setErrorMessage(null);
    setEnteredDigits('');
  }, [isUnlocked, isVerifying]);

  // Physical keyboard support while on the lock screen
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isUnlocked || settingsOpen || itemModalOpen || pinModalOpen) return;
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
  }, [isUnlocked, settingsOpen, itemModalOpen, pinModalOpen, handleDigitPress, handleBackspace, handleClear]);

  // Preference handlers
  const handleChangeMode = (mode: KeypadMode) => {
    if (!persisted || persisted.preferences.keypadMode === mode) return;
    const nextPrefs: DriftPreferences = { ...persisted.preferences, keypadMode: mode };
    const nextOrder = mode === 'randomized' ? shuffleDigits(keypadOrder) : [...STANDARD_KEYPAD_ORDER];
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

  const handleToggleVerticalDrift = () => {
    if (!persisted) return;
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
    if (!persisted) return;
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
  const handleUpdatePin = async (newPin: string, lockImmediately: boolean) => {
    const newCredential = await createPinCredential(newPin, PIN_LENGTH);
    const matchesDefault = newPin === DEFAULT_DEMO_PIN;
    setIsCustomPin(!matchesDefault);

    commitState((prev) => ({
      ...prev,
      credential: newCredential,
    }));

    if (lockImmediately) {
      lockAndShuffle(undefined, true);
      showToast('Passcode updated and locked');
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
    setIsCustomPin(false);
    setIsUnlocked(false);
    showToast('Demo vault and PIN 2480 restored');
  };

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
              shakeNonce={shakeNonce}
              preferences={persisted.preferences}
              isVerifying={isVerifying}
              onDigitPress={handleDigitPress}
              onBackspace={handleBackspace}
              onClear={handleClear}
              onReshuffle={() => lockAndShuffle()}
              onOpenSettings={() => setSettingsOpen(true)}
              isCustomPin={isCustomPin}
            />
          )}
        </div>
      </main>

      {/* On-demand Lock Screen Options modal */}
      <LockSettingsModal
        isOpen={settingsOpen}
        preferences={persisted.preferences}
        verticalOffsetPx={verticalOffsetPx}
        onClose={() => setSettingsOpen(false)}
        onChangeMode={handleChangeMode}
        onToggleVerticalDrift={handleToggleVerticalDrift}
        onToggleStealthTap={handleToggleStealthTap}
        onToggleDemoHint={handleToggleDemoHint}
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

      {/* Change PIN & Demo Reset Modal */}
      <PinChangeModal
        isOpen={pinModalOpen}
        credential={persisted.credential}
        onClose={() => setPinModalOpen(false)}
        onUpdatePin={handleUpdatePin}
        onResetDemo={handleResetDemo}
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
