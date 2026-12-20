import { type FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { PinCredential } from '../types';
import { PIN_LENGTH, isValidPin, verifyPin } from '../utils/security';

interface PinChangeModalProps {
  isOpen: boolean;
  credential: PinCredential;
  onClose: () => void;
  onUpdatePin: (newPin: string, lockImmediately: boolean) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export function PinChangeModal({
  isOpen,
  credential,
  onClose,
  onUpdatePin,
  onResetDemo,
}: PinChangeModalProps) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setError(null);
    setConfirmReset(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const sanitizeDigits = (value: string) => value.replace(/\D/g, '').slice(0, PIN_LENGTH);

  const handleSubmit = async (event: FormEvent, lockImmediately: boolean) => {
    event.preventDefault();
    setError(null);

    if (!isValidPin(currentPin, PIN_LENGTH)) {
      setError('Enter your current 4-digit passcode.');
      return;
    }
    const matchesCurrent = await verifyPin(currentPin, credential);
    if (!matchesCurrent) {
      setError('Current passcode does not match.');
      return;
    }
    if (!isValidPin(newPin, PIN_LENGTH)) {
      setError('New passcode must be exactly 4 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('New passcodes do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await onUpdatePin(newPin, lockImmediately);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
    >
      <div className="animate-drift-fade-up w-full max-w-md rounded-3xl border border-white/90 bg-white/92 p-6 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between gap-4">
          <h2 id="pin-modal-title" className="text-lg font-semibold text-slate-900">
            Change passcode
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1.5 text-xs text-slate-500">
          Stored as a salted SHA-256 hash in this browser. Never leaves your device.
        </p>

        <form onSubmit={(e) => handleSubmit(e, true)} className="mt-5 flex flex-col gap-4" noValidate>
          <div>
            <label htmlFor="pin-current" className="mb-1.5 block text-xs font-medium text-slate-700">
              Current passcode
            </label>
            <input
              id="pin-current"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={currentPin}
              onChange={(e) => setCurrentPin(sanitizeDigits(e.target.value))}
              placeholder="4 digits"
              className="h-11 w-full rounded-xl border border-slate-300/80 bg-white px-3.5 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pin-new" className="mb-1.5 block text-xs font-medium text-slate-700">
                New passcode
              </label>
              <input
                id="pin-new"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={newPin}
                onChange={(e) => setNewPin(sanitizeDigits(e.target.value))}
                placeholder="4 digits"
                className="h-11 w-full rounded-xl border border-slate-300/80 bg-white px-3.5 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="pin-confirm" className="mb-1.5 block text-xs font-medium text-slate-700">
                Confirm new
              </label>
              <input
                id="pin-confirm"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={confirmPin}
                onChange={(e) => setConfirmPin(sanitizeDigits(e.target.value))}
                placeholder="4 digits"
                className="h-11 w-full rounded-xl border border-slate-300/80 bg-white px-3.5 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[40px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              Save &amp; lock
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4">
          {confirmReset ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600">Reset PIN to 2480 and restore demo items?</span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onResetDemo();
                    onClose();
                  }}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                >
                  Reset
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">Restore starter vault &amp; PIN 2480</span>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="text-xs font-medium text-slate-700 underline underline-offset-2 hover:text-red-700"
              >
                Reset demo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
