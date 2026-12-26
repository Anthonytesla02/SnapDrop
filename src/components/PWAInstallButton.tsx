import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F766E]">
        Installed on this device
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={async () => {
          if (isInstallable) {
            await install();
          } else {
            setShowGuide(true);
          }
        }}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2A2A27] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 snap-focus"
      >
        {isInstallable ? (
          <Download className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Smartphone className="h-4 w-4" aria-hidden="true" />
        )}
        {isInstallable ? 'Install App on Android' : isIOS ? 'Install on iPhone' : 'How to Install App'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="install-guide-title" className="font-display text-lg font-bold text-ink">
                {isIOS ? 'Install SnapDrop on iPhone' : 'Install SnapDrop on Android'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink snap-focus"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-3 text-sm text-ink-muted leading-relaxed">
              {isIOS ? (
                <>
                  <li>
                    <strong className="text-ink">1.</strong> Open this page in Safari and tap the{' '}
                    <strong className="text-ink">Share</strong> button.
                  </li>
                  <li>
                    <strong className="text-ink">2.</strong> Scroll down and choose{' '}
                    <strong className="text-ink">Add to Home Screen</strong>.
                  </li>
                  <li>
                    <strong className="text-ink">3.</strong> Tap <strong className="text-ink">Add</strong> to launch SnapDrop fullscreen.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <strong className="text-ink">1.</strong> Open this URL in Chrome on your Android phone.
                  </li>
                  <li>
                    <strong className="text-ink">2.</strong> Tap the three-dot menu in the top-right corner and select{' '}
                    <strong className="text-ink">Install app</strong> or <strong className="text-ink">Add to Home screen</strong>.
                  </li>
                  <li>
                    <strong className="text-ink">3.</strong> Once installed, SnapDrop opens like a native app and works offline.
                  </li>
                </>
              )}
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-lg bg-snap px-4 py-2.5 text-sm font-bold text-ink hover:bg-snap-hover transition-colors snap-focus"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
