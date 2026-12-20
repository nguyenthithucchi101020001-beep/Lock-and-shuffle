import { useEffect, useState } from 'react';
import { AlertCircle, Delete, Lock, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { DriftPreferences } from '../types';
import { formatOffsetPx } from '../utils/security';

const WALLPAPER_SRC = '/src/assets/images/frosted_glass_wallpaper_1797734793784.jpg';

interface LockScreenProps {
  keypadOrder: readonly number[];
  verticalOffsetPx: number;
  pinLength: number;
  enteredLength: number;
  errorMessage: string | null;
  shakeNonce: number;
  preferences: DriftPreferences;
  isVerifying: boolean;
  onDigitPress: (digit: number) => void;
  onBackspace: () => void;
  onClear: () => void;
  onReshuffle: () => void;
  onOpenSettings: () => void;
  isCustomPin?: boolean;
}

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatClockDate(date: Date): string {
  return date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
}

export function LockScreen({
  keypadOrder,
  verticalOffsetPx,
  pinLength,
  enteredLength,
  errorMessage,
  shakeNonce,
  preferences,
  isVerifying,
  onDigitPress,
  onBackspace,
  onClear,
  onReshuffle,
  onOpenSettings,
  isCustomPin = false,
}: LockScreenProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [wallpaperFailed, setWallpaperFailed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const topNine = keypadOrder.slice(0, 9);
  const bottomDigit = keypadOrder[9];
  const keyClassName = preferences.stealthTap ? 'frost-key-stealth' : 'frost-key';

  return (
    <div
      data-testid="lock-screen"
      data-keypad-order={keypadOrder.join(',')}
      data-vertical-offset={verticalOffsetPx}
      className="relative flex h-full w-full flex-col overflow-hidden wallpaper-fallback select-none"
    >
      {/* Generated light frosted-glass wallpaper with graceful fallback */}
      {!wallpaperFailed && (
        <img
          src={WALLPAPER_SRC}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setWallpaperFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-95"
        />
      )}

      {/* Subtle bright scrim for crisp daylight contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/35 via-white/15 to-slate-100/45"
      />

      {/* Top safe clock zone */}
      <div className="relative z-10 flex shrink-0 flex-col items-center px-6 pt-10 pb-2 sm:pt-11">
        <div className="flex w-full items-center justify-between">
          <span className="text-xs font-medium text-slate-600">
            {preferences.keypadMode === 'randomized' ? 'Randomized' : 'Fixed order'}
            <span aria-hidden="true" className="mx-1.5 text-slate-400">·</span>
            <span className="font-mono tabular-nums">{formatOffsetPx(verticalOffsetPx)}</span>
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Lock screen options"
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onReshuffle}
              aria-label="Shuffle keypad layout"
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <time
          dateTime={now.toISOString()}
          className="mt-2 font-sans text-[44px] leading-none font-semibold tracking-tight text-slate-900 tabular-nums"
        >
          {formatClockTime(now)}
        </time>
        <p className="mt-1.5 text-sm font-medium text-slate-600">{formatClockDate(now)}</p>
      </div>

      {/* Vertically drifting PIN + keypad region inside bounded safe area */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-4">
        <div
          data-testid="keypad-cluster"
          style={{ transform: `translateY(${verticalOffsetPx}px)` }}
          className="drift-shift-smooth flex w-full max-w-[264px] flex-col items-center"
        >
          {/* Lock prompt & dot indicator */}
          <div className="mb-2 flex items-center gap-1.5 text-slate-700">
            <Lock className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
            <span className="text-sm font-medium">Enter passcode</span>
          </div>

          <div
            key={shakeNonce}
            role="status"
            aria-live="polite"
            aria-label={`${enteredLength} of ${pinLength} digits entered`}
            className={`mt-2 mb-2 flex items-center gap-4 ${errorMessage ? 'animate-drift-shake' : ''}`}
          >
            {Array.from({ length: pinLength }).map((_, idx) => {
              const filled = idx < enteredLength;
              return (
                <span
                  key={idx}
                  data-testid={`pin-dot-${idx}`}
                  data-filled={filled ? 'true' : 'false'}
                  className={`h-3.5 w-3.5 rounded-full border transition-all duration-150 ${
                    errorMessage
                      ? 'border-red-600 bg-red-600/20'
                      : filled
                        ? 'scale-110 border-slate-900 bg-slate-900'
                        : 'border-slate-500/70 bg-white/45'
                  }`}
                />
              );
            })}
          </div>

          {/* Dedicated reserved error slot to prevent layout shift */}
          <div className="mb-4 flex min-h-[22px] items-center justify-center">
            {errorMessage && (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs font-medium text-red-700"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </p>
            )}
          </div>

          {/* 3x4 randomized circular frosted keypad */}
          <div
            data-testid="keypad-grid"
            className="grid w-full grid-cols-3 justify-items-center gap-x-4 gap-y-3.5"
          >
            {topNine.map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={isVerifying}
                onClick={() => onDigitPress(digit)}
                aria-label={`Enter digit ${digit}`}
                data-digit={digit}
                className={`${keyClassName} flex h-[68px] w-[68px] items-center justify-center rounded-full font-mono text-[24px] font-medium text-slate-900 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60`}
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              disabled={isVerifying || enteredLength === 0}
              onClick={onClear}
              aria-label="Clear passcode"
              className="flex h-[68px] w-[68px] items-center justify-center rounded-full text-xs font-semibold text-slate-700 transition-colors hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:text-slate-400 disabled:hover:bg-transparent"
            >
              Clear
            </button>

            <button
              type="button"
              disabled={isVerifying}
              onClick={() => onDigitPress(bottomDigit)}
              aria-label={`Enter digit ${bottomDigit}`}
              data-digit={bottomDigit}
              className={`${keyClassName} flex h-[68px] w-[68px] items-center justify-center rounded-full font-mono text-[24px] font-medium text-slate-900 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60`}
            >
              {bottomDigit}
            </button>

            <button
              type="button"
              disabled={isVerifying || enteredLength === 0}
              onClick={onBackspace}
              aria-label="Delete last digit"
              className="flex h-[68px] w-[68px] items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:text-slate-400 disabled:hover:bg-transparent"
            >
              <Delete className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Quiet bottom safe margin */}
      <div className="relative z-10 flex shrink-0 flex-col items-center justify-end gap-2 px-6 pb-6 pt-2">
        {preferences.showDemoHint && (
          <p className="text-center text-xs text-slate-600">
            {isCustomPin ? 'Using your custom PIN' : 'Demo PIN: 2480'}
          </p>
        )}

        <div
          aria-hidden="true"
          className="mt-1 hidden h-1 w-28 rounded-full bg-slate-900/20 sm:block"
        />
      </div>
    </div>
  );
}
