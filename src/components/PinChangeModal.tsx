import { type FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { PinCredential } from '../types';
import {
  ALLOWED_PIN_LENGTHS,
  evaluatePinStrength,
  getPinKeyspace,
  isValidPin,
  verifyPin,
} from '../utils/security';

interface PinChangeModalProps {
  isOpen: boolean;
  credential: PinCredential;
  isCustomPin?: boolean;
  isLocked?: boolean;
  onClose: () => void;
  onUpdatePin: (newPin: string, newLength: number, lockImmediately: boolean) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onFailedCurrentPin?: () => number;
}

export function PinChangeModal({
  isOpen,
  credential,
  isCustomPin = false,
  isLocked = false,
  onClose,
  onUpdatePin,
  onResetDemo,
  onFailedCurrentPin,
}: PinChangeModalProps) {
  const [currentPin, setCurrentPin] = useState('');
  const [selectedLength, setSelectedLength] = useState<number>(6);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentPin('');
    setSelectedLength(credential.length >= 6 ? credential.length : 6);
    setNewPin('');
    setConfirmPin('');
    setError(null);
    setConfirmReset(false);
  }, [isOpen, credential.length]);

  if (!isOpen) return null;

  const sanitizeDigits = (value: string, maxLen: number) => value.replace(/\D/g, '').slice(0, maxLen);

  const strength = newPin.length === selectedLength ? evaluatePinStrength(newPin) : null;

  const handleSubmit = async (event: FormEvent, lockImmediately: boolean) => {
    event.preventDefault();
    setError(null);

    if (!isValidPin(currentPin, credential.length)) {
      setError(`Enter your current ${credential.length}-digit passcode.`);
      return;
    }
    const matchesCurrent = await verifyPin(currentPin, credential);
    if (!matchesCurrent) {
      const remainingSec = onFailedCurrentPin?.() ?? 0;
      if (remainingSec > 0) {
        onClose();
        return;
      }
      setError('Current passcode does not match.');
      return;
    }
    if (!isValidPin(newPin, selectedLength)) {
      setError(`New passcode must be exactly ${selectedLength} digits.`);
      return;
    }
    const assessment = evaluatePinStrength(newPin);
    if (assessment.blocked) {
      setError(assessment.reason);
      return;
    }
    if (newPin !== confirmPin) {
      setError('New passcodes do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await onUpdatePin(newPin, selectedLength, lockImmediately);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
    >
      <button
        type="button"
        aria-label="Close passcode modal"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <div className="animate-drift-fade-up relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-white/90 bg-white/95 p-6 shadow-2xl backdrop-blur-xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-4">
          <h2 id="pin-modal-title" className="text-lg font-semibold text-slate-900">
            {isCustomPin ? 'Change passcode' : 'Set passcode'}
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

        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
          {!isCustomPin && (
            <>
              Starter PIN is <span className="font-mono font-semibold text-slate-800">2480</span>.{' '}
            </>
          )}
          Derived locally with PBKDF2-HMAC-SHA256 (100,000 iterations) and a random salt. Weak
          patterns like <span className="font-mono">1234</span> or{' '}
          <span className="font-mono">0000</span> are blocked.
        </p>

        <form onSubmit={(e) => handleSubmit(e, true)} className="mt-5 flex flex-col gap-4" noValidate>
          <div>
            <label htmlFor="pin-current" className="mb-1.5 block text-xs font-medium text-slate-700">
              Current passcode ({credential.length} digits)
            </label>
            <input
              id="pin-current"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={currentPin}
              onChange={(e) => setCurrentPin(sanitizeDigits(e.target.value, credential.length))}
              placeholder={`${credential.length} digits`}
              className="h-11 w-full rounded-xl border border-slate-300/80 bg-white px-3.5 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* Real keyspace / length selector */}
          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">New PIN length</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {getPinKeyspace(selectedLength).toLocaleString()} combinations
              </span>
            </div>
            <div
              role="tablist"
              aria-label="New PIN length"
              className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
            >
              {ALLOWED_PIN_LENGTHS.map((len) => (
                <button
                  key={len}
                  type="button"
                  role="tab"
                  aria-selected={selectedLength === len}
                  onClick={() => {
                    setSelectedLength(len);
                    setNewPin('');
                    setConfirmPin('');
                    setError(null);
                  }}
                  className={`rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                    selectedLength === len
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {len} digits{len === 6 ? ' · rec.' : ''}
                </button>
              ))}
            </div>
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
                onChange={(e) => {
                  setNewPin(sanitizeDigits(e.target.value, selectedLength));
                  if (error) setError(null);
                }}
                placeholder={`${selectedLength} digits`}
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
                onChange={(e) => {
                  setConfirmPin(sanitizeDigits(e.target.value, selectedLength));
                  if (error) setError(null);
                }}
                placeholder={`${selectedLength} digits`}
                className="h-11 w-full rounded-xl border border-slate-300/80 bg-white px-3.5 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {strength && !error && (
            <p
              className={`text-xs font-medium ${
                strength.blocked
                  ? 'text-red-700'
                  : strength.level === 'strong'
                    ? 'text-blue-700'
                    : 'text-slate-600'
              }`}
            >
              {strength.reason}
            </p>
          )}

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
              {submitting ? 'Saving…' : isCustomPin ? 'Save & lock' : 'Set passcode'}
            </button>
          </div>
        </form>

        {!isLocked && (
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
        )}
      </div>
    </div>
  );
}
