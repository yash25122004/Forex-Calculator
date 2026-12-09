import {useEffect, useState} from 'react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

type PlatformTab = 'android' | 'ios';

export function MobileInstallControl() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PlatformTab>('android');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isIOS) {
      setActiveTab('ios');
    }
  }, [isIOS]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (isInstalled) {
    return null;
  }

  async function handleAndroidInstall() {
    const accepted = await install();
    if (accepted) {
      setIsOpen(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <button
        id="install-mobile-btn"
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Download mobile app for iOS and Android"
        className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low hover:bg-light-surface-container dark:hover:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span
          className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
          aria-hidden="true"
        >
          install_mobile
        </span>
        <span>Download App</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-gutter-md py-gutter-lg"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="w-full max-w-[440px] rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-gutter-lg shadow-lg flex flex-col gap-gutter-md">
            {/* Dialog Header */}
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <img
                  src="/pwa-192x192.png"
                  alt="Trading Risk Calculator app icon"
                  className="w-10 h-10 rounded-[10px] shrink-0 border border-light-outline-variant/40 dark:border-dark-outline-variant/40"
                />
                <div>
                  <h2
                    id="install-dialog-title"
                    className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Install on Mobile
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Add to your home screen for offline access
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close install dialog"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {/* Platform Tabs: Android / iOS */}
            <div
              role="tablist"
              aria-label="Choose mobile platform"
              className="grid grid-cols-2 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-xs border border-light-outline-variant/60 dark:border-dark-outline-variant/60 gap-gutter-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'android'}
                onClick={() => setActiveTab('android')}
                className={`inline-flex items-center justify-center gap-gutter-xs rounded-sm px-gutter-md py-gutter-sm font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap cursor-pointer ${
                  activeTab === 'android'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  android
                </span>
                <span>Android</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ios'}
                onClick={() => setActiveTab('ios')}
                className={`inline-flex items-center justify-center gap-gutter-xs rounded-sm px-gutter-md py-gutter-sm font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap cursor-pointer ${
                  activeTab === 'ios'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  phone_iphone
                </span>
                <span>iOS (iPhone / iPad)</span>
              </button>
            </div>

            {/* Platform Content */}
            {activeTab === 'android' ? (
              <div className="flex flex-col gap-gutter-md">
                {isInstallable ? (
                  <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-sm">
                    <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                      Your browser supports instant one-tap installation for Android and desktop.
                    </p>
                    <button
                      type="button"
                      onClick={handleAndroidInstall}
                      className="inline-flex items-center justify-center gap-gutter-sm w-full min-h-11 rounded-[10px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:opacity-90 transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        download
                      </span>
                      <span>Install App Now</span>
                    </button>
                  </div>
                ) : (
                  <ol className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    <li className="flex items-start gap-gutter-sm">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-sm shrink-0 mt-0.5">
                        1
                      </span>
                      <span>Open this link in <strong>Google Chrome</strong> on your Android phone.</span>
                    </li>
                    <li className="flex items-start gap-gutter-sm">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-sm shrink-0 mt-0.5">
                        2
                      </span>
                      <span>Tap the <strong>More (⋮)</strong> menu in the top-right corner.</span>
                    </li>
                    <li className="flex items-start gap-gutter-sm">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-sm shrink-0 mt-0.5">
                        3
                      </span>
                      <span>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</span>
                    </li>
                  </ol>
                )}
              </div>
            ) : (
              <ol className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                <li className="flex items-start gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-sm shrink-0 mt-0.5">
                    1
                  </span>
                  <span>Open this link in <strong>Safari</strong> on your iPhone or iPad.</span>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-sm shrink-0 mt-0.5">
                    2
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    Tap the <strong>Share</strong> button
                    <span className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary" aria-hidden="true">
                      ios_share
                    </span>
                    in the Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-sm shrink-0 mt-0.5">
                    3
                  </span>
                  <span>Scroll down, tap <strong>Add to Home Screen</strong>, and confirm <strong>Add</strong>.</span>
                </li>
              </ol>
            )}

            {/* Utility Actions & Footer */}
            <div className="flex flex-col gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
              <div className="flex items-center justify-between gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-10 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-150 ease-out cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {copied ? 'check' : 'content_copy'}
                  </span>
                  <span>{copied ? 'Link Copied' : 'Copy App Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex items-center justify-center px-gutter-md py-gutter-sm min-h-10 rounded-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface font-label text-label-md transition-colors duration-150 ease-out cursor-pointer"
                >
                  Done
                </button>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Works offline after installation on iOS and Android without an app store download.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-gutter-sm rounded-[10px] bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface px-gutter-md py-gutter-xs font-label text-label-md shadow-md"
    >
      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
        cloud_off
      </span>
      <span>Offline Mode — Calculator ready</span>
    </div>
  );
}
