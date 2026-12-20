import { ChevronRight, KeyRound, X } from 'lucide-react';
import type { AutoLockSetting, DriftPreferences, KeypadMode } from '../types';
import { formatOffsetPx, getPinKeyspace } from '../utils/security';
import { PWAInstallButton } from './PWAInstallButton';

const AUTO_LOCK_OPTIONS: { value: AutoLockSetting; label: string }[] = [
  { value: 'immediate', label: 'Now' },
  { value: '30s', label: '30s' },
  { value: '2m', label: '2m' },
  { value: 'off', label: 'Off' },
];

interface LockSettingsModalProps {
  isOpen: boolean;
  preferences: DriftPreferences;
  pinLength: number;
  isCustomPin: boolean;
  isLockedOut: boolean;
  verticalOffsetPx: number;
  onClose: () => void;
  onOpenPinSettings: () => void;
  onChangeMode: (mode: KeypadMode) => void;
  onChangeAutoLock: (setting: AutoLockSetting) => void;
  onToggleVerticalDrift: () => void;
  onToggleStealthTap: () => void;
  onToggleDemoHint: () => void;
  onToggleAccessibleLayout: () => void;
  onReshuffleNow: () => void;
}

interface ToggleItemProps {
  id: string;
  label: string;
  description: string;
  meta?: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

function ToggleItem({ id, label, description, meta, checked, disabled, onToggle }: ToggleItemProps) {
  return (
    <div className={`flex items-start justify-between gap-4 py-2.5 ${disabled ? 'opacity-50' : ''}`}>
      <label htmlFor={id} className={`min-w-0 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
        <span className="block text-sm font-medium text-slate-900">
          {label}
          {meta && (
            <>
              <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
              <span className="font-mono text-xs font-normal text-slate-500 tabular-nums">
                {meta}
              </span>
            </>
          )}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{description}</span>
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={onToggle}
        className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed ${
          checked ? 'bg-blue-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function LockSettingsModal({
  isOpen,
  preferences,
  pinLength,
  isCustomPin,
  isLockedOut,
  verticalOffsetPx,
  onClose,
  onOpenPinSettings,
  onChangeMode,
  onChangeAutoLock,
  onToggleVerticalDrift,
  onToggleStealthTap,
  onToggleDemoHint,
  onToggleAccessibleLayout,
  onReshuffleNow,
}: LockSettingsModalProps) {
  if (!isOpen) return null;

  const keyspace = getPinKeyspace(pinLength);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-settings-title"
    >
      <button
        type="button"
        aria-label="Close lock screen options"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <div className="animate-drift-fade-up relative z-10 max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-t-3xl border border-white/90 bg-white/95 p-5 shadow-2xl backdrop-blur-xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-4">
          <h2 id="lock-settings-title" className="text-base font-semibold text-slate-900">
            Lock screen options
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Honest second-layer security note */}
        <p className="mt-2 rounded-xl bg-slate-100/90 px-3 py-2 text-[11.5px] leading-snug text-slate-600">
          Built as a second lock you open after unlocking your phone—not a replacement for your
          device screen lock. Shuffling only resists visual observation; your{' '}
          <span className="font-mono font-medium text-slate-900 tabular-nums">{pinLength}</span>
          -digit PIN has{' '}
          <span className="font-mono font-medium text-slate-900 tabular-nums">
            {keyspace.toLocaleString()}
          </span>{' '}
          combinations, protected by PBKDF2 hashing and lockout.
        </p>

        {/* Direct passcode setup / change entry */}
        <button
          type="button"
          disabled={isLockedOut}
          onClick={() => {
            onClose();
            onOpenPinSettings();
          }}
          className="mt-2.5 flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <KeyRound className="h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
            <div className="min-w-0">
              <span className="block text-sm font-medium text-slate-900">
                {isCustomPin ? 'Change passcode' : 'Set passcode'}
              </span>
              <span className="block text-[11px] text-slate-500">
                {isLockedOut
                  ? 'Available after cooldown ends'
                  : isCustomPin
                    ? `Active: ${pinLength}-digit custom PIN`
                    : 'Starter PIN is 2480 · switch to 6 or 8 digits'}
              </span>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </button>

        <div className="mt-2.5 flex items-center justify-between gap-3 border-b border-slate-900/8 pb-2.5">
          <span className="text-sm font-medium text-slate-900">Number order</span>
          <div
            role="tablist"
            aria-label="Keypad ordering mode"
            className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={preferences.keypadMode === 'randomized' && !preferences.accessibleLayout}
              disabled={preferences.accessibleLayout}
              onClick={() => onChangeMode('randomized')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                preferences.keypadMode === 'randomized' && !preferences.accessibleLayout
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Randomized
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={preferences.keypadMode === 'fixed' || preferences.accessibleLayout}
              onClick={() => onChangeMode('fixed')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                preferences.keypadMode === 'fixed' || preferences.accessibleLayout
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fixed
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-slate-900/8 py-2.5">
          <div className="min-w-0">
            <span className="block text-sm font-medium text-slate-900">Auto-lock on leave</span>
            <span className="block text-[11px] text-slate-500">When switching apps or locking phone</span>
          </div>
          <div
            role="tablist"
            aria-label="Auto-lock delay when leaving"
            className="flex shrink-0 items-center gap-0.5 rounded-xl bg-slate-200/70 p-1"
          >
            {AUTO_LOCK_OPTIONS.map((option) => {
              const active = preferences.autoLock === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeAutoLock(option.value)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-slate-900/8">
          <ToggleItem
            id="modal-accessible-layout"
            label="Accessible layout"
            description="Locks standard 1–2–3 order, removes drift, and keeps normal key feedback for muscle memory and screen readers."
            checked={preferences.accessibleLayout}
            onToggle={onToggleAccessibleLayout}
          />
          <ToggleItem
            id="modal-vertical-drift"
            label="Vertical position shift"
            meta={formatOffsetPx(verticalOffsetPx)}
            description="Shifts the keypad inside safe margins on each open."
            checked={preferences.verticalDriftEnabled && !preferences.accessibleLayout}
            disabled={preferences.accessibleLayout}
            onToggle={onToggleVerticalDrift}
          />
          <ToggleItem
            id="modal-stealth-tap"
            label="Stealth tap feedback"
            description="Hides press highlight and scale bounce."
            checked={preferences.stealthTap && !preferences.accessibleLayout}
            disabled={preferences.accessibleLayout}
            onToggle={onToggleStealthTap}
          />
          <ToggleItem
            id="modal-demo-hint"
            label="Show demo PIN hint"
            description="Shows the starter passcode reminder at the bottom."
            checked={preferences.showDemoHint}
            onToggle={onToggleDemoHint}
          />
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {!preferences.accessibleLayout && preferences.keypadMode === 'randomized' && (
            <button
              type="button"
              onClick={() => {
                onReshuffleNow();
                onClose();
              }}
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
            >
              Shuffle now
            </button>
          )}
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}
