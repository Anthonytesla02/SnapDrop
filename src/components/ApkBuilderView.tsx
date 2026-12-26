import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import type {
  ApkConfig,
  CodemagicInstanceType,
  CodemagicWorkflowMode,
} from '../types';
import { buildAndroidApkProject } from '../utils/apkProjectBuilder';
import { validatePackageName } from '../utils/stickerRules';
import { PWAInstallButton } from './PWAInstallButton';

interface ApkBuilderViewProps {
  config: ApkConfig;
  isBuildingZip: boolean;
  onChangeConfig: (patch: Partial<ApkConfig>) => void;
  onDownloadApkZip: () => void;
  onDownloadCodemagicYaml: () => void;
}

const PREVIEW_TABS = [
  'codemagic.yaml',
  'MainActivity.kt',
  'StickerExporter.kt',
  'AndroidManifest.xml',
  'app/build.gradle.kts',
  'README.md',
];

export function ApkBuilderView({
  config,
  isBuildingZip,
  onChangeConfig,
  onDownloadApkZip,
  onDownloadCodemagicYaml,
}: ApkBuilderViewProps) {
  const files = useMemo(() => buildAndroidApkProject(config), [config]);
  const [activeFilePath, setActiveFilePath] = useState<string>('codemagic.yaml');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const packageError = validatePackageName(config.packageName);
  const activeFile = files.find((f) => f.path === activeFilePath) ?? files[0];
  const emailTrimmed = config.codemagicNotifyEmail.trim();
  const emailError =
    emailTrimmed.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)
      ? 'Enter a valid email address or leave blank.'
      : null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard unavailable in restricted browser contexts
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-8">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          Build APK on Codemagic.io
        </h1>
        <p className="mt-1 text-sm sm:text-base text-ink-muted max-w-2xl">
          Download a complete, cloud-ready Android repository with <span className="font-mono text-xs sm:text-sm">codemagic.yaml</span> pre-configured to compile your APK on Codemagic without installing Android Studio.
        </p>
      </div>

      {/* Top row: Codemagic 3-step cloud flow + PWA instant install */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <section className="lg:col-span-7 rounded-2xl border border-line bg-surface p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">
              How to get your APK from Codemagic.io
            </h2>
            <ol className="mt-3 space-y-2.5 text-sm text-ink leading-relaxed">
              <li>
                <strong className="font-mono text-xs mr-2">01</strong>
                Download the project ZIP below, unzip it, and push the files to a new GitHub, GitLab, or Bitbucket repo.
              </li>
              <li>
                <strong className="font-mono text-xs mr-2">02</strong>
                Open <strong className="font-semibold">codemagic.io</strong>, click <strong className="font-semibold">Add application</strong>, and connect that repository—<span className="font-mono text-xs">codemagic.yaml</span> is detected automatically.
              </li>
              <li>
                <strong className="font-mono text-xs mr-2">03</strong>
                Run <strong className="font-semibold">{config.appName || 'SnapDrop'} Debug APK</strong> (no signing needed) and download the built <span className="font-mono text-xs">app-debug.apk</span> from Artifacts directly onto your Android phone.
              </li>
            </ol>
          </div>
          <div className="flex items-start gap-2 rounded-xl bg-canvas p-3 text-xs text-ink-muted">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#B45309] mt-0.5" aria-hidden="true" />
            <span>
              For signed release builds, upload an Android keystore named <span className="font-mono text-ink">snapdrop_keystore</span> in Codemagic Code Signing Identities.
            </span>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-line bg-surface p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-snap text-ink">
              <Smartphone className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">
              Use right now as an app
            </h2>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed">
              While your APK builds on Codemagic, you can install SnapDrop straight to your Android home screen for offline gallery picking and Share Sheet export to Snapchat.
            </p>
          </div>
          <div>
            <PWAInstallButton />
          </div>
        </section>
      </div>

      {/* Codemagic APK Project Builder */}
      <section
        className="rounded-2xl border border-line bg-surface overflow-hidden"
        aria-labelledby="apk-builder-heading"
      >
        <div className="border-b border-line p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="apk-builder-heading" className="font-display text-xl font-bold text-ink">
              Codemagic.io project package
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Includes <span className="font-mono text-xs">codemagic.yaml</span>, Gradle 8.7 config, launcher vector icons, themes, FileProvider, and Snapchat intent sharing ({files.length} files total).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={Boolean(packageError) || Boolean(emailError)}
              onClick={onDownloadCodemagicYaml}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 snap-focus"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download YAML
            </button>
            <button
              type="button"
              disabled={Boolean(packageError) || Boolean(emailError) || isBuildingZip}
              onClick={onDownloadApkZip}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-snap px-5 py-2.5 text-sm font-bold text-ink hover:bg-snap-hover disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 snap-focus"
            >
              <FolderArchive className="h-4 w-4" aria-hidden="true" />
              {isBuildingZip ? 'Bundling ZIP...' : 'Download Codemagic Project (.zip)'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Config Form */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-line p-6 space-y-4">
            <div>
              <label htmlFor="cm-workflow-mode" className="block text-xs font-medium text-ink-muted mb-1">
                Codemagic Workflow
              </label>
              <select
                id="cm-workflow-mode"
                value={config.codemagicMode}
                onChange={(e) =>
                  onChangeConfig({
                    codemagicMode: e.target.value as CodemagicWorkflowMode,
                    includeReleaseSigning: e.target.value !== 'debug',
                  })
                }
                className="w-full min-h-[40px] rounded-lg border border-line bg-canvas pl-2.5 pr-7 py-2 text-xs font-medium text-ink focus:border-ink focus:bg-surface focus:outline-none"
              >
                <option value="debug">Debug APK (No signing needed)</option>
                <option value="release">Release APK (Signed keystore)</option>
                <option value="both">Both Debug &amp; Release workflows</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cm-instance" className="block text-xs font-medium text-ink-muted mb-1">
                  Build Machine
                </label>
                <select
                  id="cm-instance"
                  value={config.codemagicInstance}
                  onChange={(e) =>
                    onChangeConfig({
                      codemagicInstance: e.target.value as CodemagicInstanceType,
                    })
                  }
                  className="w-full min-h-[40px] rounded-lg border border-line bg-canvas pl-2.5 pr-7 py-2 text-xs font-medium text-ink focus:border-ink focus:bg-surface focus:outline-none"
                >
                  <option value="mac_mini_m2">Mac mini M2 (Free plan)</option>
                  <option value="linux_x2">Linux x2 (Paid plan)</option>
                  <option value="linux_x4">Linux x4 (Paid plan)</option>
                </select>
              </div>
              <div>
                <label htmlFor="apk-min-sdk" className="block text-xs font-medium text-ink-muted mb-1">
                  Min Android
                </label>
                <select
                  id="apk-min-sdk"
                  value={config.minSdk}
                  onChange={(e) =>
                    onChangeConfig({ minSdk: Number(e.target.value) as 24 | 26 | 28 })
                  }
                  className="w-full min-h-[40px] rounded-lg border border-line bg-canvas pl-2.5 pr-7 py-2 text-xs font-medium text-ink focus:border-ink focus:bg-surface focus:outline-none"
                >
                  <option value={24}>API 24 (7.0+)</option>
                  <option value={26}>API 26 (8.0+)</option>
                  <option value={28}>API 28 (9.0+)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="cm-email" className="block text-xs font-medium text-ink-muted mb-1">
                Build Email Alerts (optional)
              </label>
              <input
                id="cm-email"
                type="email"
                placeholder="you@example.com"
                value={config.codemagicNotifyEmail}
                onChange={(e) => onChangeConfig({ codemagicNotifyEmail: e.target.value })}
                className={`w-full min-h-[40px] rounded-lg border bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:outline-none ${
                  emailError ? 'border-[#BE123C]' : 'border-line focus:border-ink'
                }`}
              />
              {emailError && (
                <p className="mt-1 text-xs font-medium text-[#BE123C]">{emailError}</p>
              )}
            </div>

            <div className="border-t border-line pt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="apk-app-name" className="block text-xs font-medium text-ink-muted mb-1">
                    App Name
                  </label>
                  <input
                    id="apk-app-name"
                    type="text"
                    value={config.appName}
                    onChange={(e) => onChangeConfig({ appName: e.target.value })}
                    className="w-full min-h-[40px] rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="apk-version" className="block text-xs font-medium text-ink-muted mb-1">
                    Version
                  </label>
                  <input
                    id="apk-version"
                    type="text"
                    value={config.versionName}
                    onChange={(e) => onChangeConfig({ versionName: e.target.value })}
                    className="w-full min-h-[40px] rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="apk-package-name" className="block text-xs font-medium text-ink-muted mb-1">
                  Android Package ID
                </label>
                <input
                  id="apk-package-name"
                  type="text"
                  value={config.packageName}
                  onChange={(e) => onChangeConfig({ packageName: e.target.value })}
                  className={`w-full min-h-[40px] rounded-lg border bg-canvas px-3 py-2 font-mono text-xs text-ink focus:bg-surface focus:outline-none ${
                    packageError ? 'border-[#BE123C]' : 'border-line focus:border-ink'
                  }`}
                />
                {packageError && (
                  <p className="mt-1 text-xs font-medium text-[#BE123C]">{packageError}</p>
                )}
              </div>

              <div>
                <label htmlFor="apk-folder" className="block text-xs font-medium text-ink-muted mb-1">
                  Gallery Folder Name
                </label>
                <input
                  id="apk-folder"
                  type="text"
                  value={config.targetFolderName}
                  onChange={(e) => onChangeConfig({ targetFolderName: e.target.value })}
                  className="w-full min-h-[40px] rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="apk-max-size" className="block text-xs font-medium text-ink-muted mb-1">
                  Size Warning Threshold
                </label>
                <select
                  id="apk-max-size"
                  value={config.maxStickerSizeKb}
                  onChange={(e) =>
                    onChangeConfig({
                      maxStickerSizeKb: Number(e.target.value) as 500 | 1000 | 2000 | 5000 | 10000,
                    })
                  }
                  className="w-full min-h-[40px] rounded-lg border border-line bg-canvas pl-2.5 pr-7 py-2 text-xs font-medium text-ink focus:border-ink focus:bg-surface focus:outline-none"
                >
                  <option value={1000}>1 MB (Strict)</option>
                  <option value={2000}>2 MB (Balanced)</option>
                  <option value={5000}>5 MB (Recommended)</option>
                  <option value={10000}>10 MB (Large GIFs)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-line pt-4">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoOpenSnapchat}
                  onChange={(e) => onChangeConfig({ autoOpenSnapchat: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-[#111110]"
                />
                <span className="text-xs text-ink leading-snug">
                  <strong>Target Snapchat directly</strong> when installed on the phone
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.includeShareReceiver}
                  onChange={(e) => onChangeConfig({ includeShareReceiver: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-[#111110]"
                />
                <span className="text-xs text-ink leading-snug">
                  <strong>Register Share Receiver</strong> so you can share GIFs from Gallery straight into SnapDrop
                </span>
              </label>
            </div>
          </div>

          {/* Code Preview */}
          <div className="lg:col-span-8 flex flex-col bg-[#161614] text-[#F1F1EC]">
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
              <div
                className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pb-0.5"
                role="tablist"
                aria-label="Codemagic APK source files"
              >
                {PREVIEW_TABS.map((tabLabel) => {
                  const file = files.find((f) => f.label === tabLabel);
                  if (!file) return null;
                  const isActive = file.path === activeFile.path;
                  const shortLabel =
                    file.label === 'app/build.gradle.kts'
                      ? 'build.gradle.kts'
                      : file.label;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveFilePath(file.path)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 snap-focus ${
                        isActive
                          ? 'bg-snap text-ink font-semibold'
                          : 'text-white/70 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {shortLabel}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0 snap-focus"
              >
                {copiedPath === activeFile.path ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-snap" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[11px] font-mono text-white/55">
              <span className="truncate">{activeFile.path}</span>
              <span className="whitespace-nowrap ml-4">
                {activeFile.content.split('\n').length} lines
              </span>
            </div>

            <pre className="max-h-[480px] overflow-auto p-4 font-mono text-xs leading-relaxed text-[#E9E9E2]">
              <code>{activeFile.content}</code>
            </pre>

            <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-xs text-white/65">
              <span>{files.length} files included · Ready to push straight to Codemagic.io</span>
              <button
                type="button"
                disabled={Boolean(packageError) || Boolean(emailError) || isBuildingZip}
                onClick={onDownloadApkZip}
                className="inline-flex items-center gap-1.5 font-semibold text-snap hover:underline disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Save .zip
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
