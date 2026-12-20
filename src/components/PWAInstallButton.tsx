import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300/90 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>Install app on device</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide((prev) => !prev)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300/90 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Install on iPhone / iPad</span>
        </button>

        {showIOSGuide && (
          <p className="mt-2 rounded-xl bg-slate-100/90 px-3 py-2 text-xs leading-relaxed text-slate-600">
            Tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong>.
          </p>
        )}
      </>
    );
  }

  return null;
}
