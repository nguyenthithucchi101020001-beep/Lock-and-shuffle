import { X } from 'lucide-react';
import type { DriftPreferences, KeypadMode } from '../types';
import { formatOffsetPx } from '../utils/security';
import { PWAInstallButton } from './PWAInstallButton';

interface LockSettingsModalProps {
  isOpen: boolean;
  preferences: DriftPreferences;
  verticalOffsetPx: number;
  onClose: () => void;
  onChangeMode: (mode: KeypadMode) => void;
  onToggleVerticalDrift: () => void;
  onToggleStealthTap: () => void;
  onToggleDemoHint: () => void;
  onReshuffleNow: () => void;
}

interface ToggleItemProps {
  id: string;
  label: string;
  description: string;
  meta?: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleItem({ id, label, description, meta, checked, onToggle }: ToggleItemProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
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
        onClick={onToggle}
        className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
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
  verticalOffsetPx,
  onClose,
  onChangeMode,
  onToggleVerticalDrift,
  onToggleStealthTap,
  onToggleDemoHint,
  onReshuffleNow,
}: LockSettingsModalProps) {
  if (!isOpen) return null;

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
      <div className="animate-drift-fade-up relative z-10 w-full max-w-sm rounded-t-3xl border border-white/90 bg-white/94 p-6 shadow-2xl backdrop-blur-xl sm:rounded-3xl">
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

        <div className="mt-4 flex items-center justify-between gap-3 border-b border-slate-900/8 pb-4">
          <span className="text-sm font-medium text-slate-900">Number order</span>
          <div
            role="tablist"
            aria-label="Keypad ordering mode"
            className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={preferences.keypadMode === 'randomized'}
              onClick={() => onChangeMode('randomized')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                preferences.keypadMode === 'randomized'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Randomized
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={preferences.keypadMode === 'fixed'}
              onClick={() => onChangeMode('fixed')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                preferences.keypadMode === 'fixed'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fixed
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-900/8">
          <ToggleItem
            id="modal-vertical-drift"
            label="Vertical position shift"
            meta={formatOffsetPx(verticalOffsetPx)}
            description="Shifts the keypad inside safe margins on each open."
            checked={preferences.verticalDriftEnabled}
            onToggle={onToggleVerticalDrift}
          />
          <ToggleItem
            id="modal-stealth-tap"
            label="Stealth tap feedback"
            description="Hides press highlight and scale bounce."
            checked={preferences.stealthTap}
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

        <div className="mt-5 flex flex-col gap-2.5">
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
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}
