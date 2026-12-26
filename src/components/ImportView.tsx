import { useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Download,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  BorderStyle,
  FitMode,
  PreviewBackdrop,
  StickerRecord,
  StickerSettings,
} from '../types';
import {
  evaluateStickerCompliance,
  formatBytes,
  formatDuration,
} from '../utils/stickerRules';
import { StickerPreviewCanvas } from './StickerPreviewCanvas';

interface ImportViewProps {
  queueStickers: StickerRecord[];
  selectedId: string | null;
  selectedBatchIds: string[];
  uploadErrors: string[];
  isExporting: boolean;
  onSelectSticker: (id: string) => void;
  onToggleBatchSelect: (id: string) => void;
  onSelectAllBatch: () => void;
  onClearBatchSelection: () => void;
  onTriggerFilePicker: () => void;
  onFilesDropped: (files: FileList) => void;
  onUpdateSettings: (id: string, patch: Partial<StickerSettings>) => void;
  onRemoveFromQueue: (id: string) => void;
  onRemoveSelectedFromQueue: () => void;
  onClearQueue: () => void;
  onLoadSamples: () => void;
  onExportSingle: (sticker: StickerRecord) => void;
  onExportBatchShare: (stickers: StickerRecord[]) => void;
  onExportBatchZip: (stickers: StickerRecord[]) => void;
  onDismissUploadErrors: () => void;
}

const BACKDROP_OPTIONS: Array<{ id: PreviewBackdrop; label: string }> = [
  { id: 'checker', label: 'Transparent' },
  { id: 'snap', label: 'Snap Yellow' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
];

const FIT_OPTIONS: Array<{ id: FitMode; label: string }> = [
  { id: 'contain', label: 'Fit' },
  { id: 'cover', label: 'Fill' },
  { id: 'original', label: 'Original' },
];

const BORDER_OPTIONS: Array<{ id: BorderStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'white', label: 'White' },
  { id: 'dark', label: 'Dark' },
  { id: 'snap', label: 'Yellow' },
];

export function ImportView({
  queueStickers,
  selectedId,
  selectedBatchIds,
  uploadErrors,
  isExporting,
  onSelectSticker,
  onToggleBatchSelect,
  onSelectAllBatch,
  onClearBatchSelection,
  onTriggerFilePicker,
  onFilesDropped,
  onUpdateSettings,
  onRemoveFromQueue,
  onRemoveSelectedFromQueue,
  onClearQueue,
  onLoadSamples,
  onExportSingle,
  onExportBatchShare,
  onExportBatchZip,
  onDismissUploadErrors,
}: ImportViewProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker');

  const activeSticker =
    queueStickers.find((s) => s.id === selectedId) ?? queueStickers[0] ?? null;

  const selectedBatchStickers = queueStickers.filter((s) =>
    selectedBatchIds.includes(s.id)
  );
  const exportTargets =
    selectedBatchStickers.length > 0 ? selectedBatchStickers : queueStickers;
  const allSelected =
    queueStickers.length > 0 && selectedBatchIds.length === queueStickers.length;

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesDropped(e.dataTransfer.files);
    }
  };

  const activeCompliance = activeSticker
    ? evaluateStickerCompliance(activeSticker)
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-28 md:pb-12">
      {/* Page heading */}
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Import GIF stickers
          </h1>
          <p className="mt-1 text-sm sm:text-base text-ink-muted max-w-2xl">
            Pick one or multiple animated GIFs from your gallery, tune sizing and borders, then send straight to Snapchat.
          </p>
        </div>
        {queueStickers.length > 0 && (
          <p className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap">
            {queueStickers.length} in queue ·{' '}
            {formatBytes(queueStickers.reduce((sum, s) => sum + s.sizeBytes, 0))} total
          </p>
        )}
      </div>

      {/* Validation error alert */}
      {uploadErrors.length > 0 && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C]" aria-hidden="true" />
              <div className="text-sm text-[#881337]">
                <p className="font-semibold">Some files could not be added</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {uploadErrors.map((err, idx) => (
                    <li key={`${err}-${idx}`}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissUploadErrors}
              className="text-xs font-semibold text-[#881337] hover:underline whitespace-nowrap shrink-0 snap-focus rounded"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main 2-column workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Dropzone + Batch Queue */}
        <section className="lg:col-span-7 space-y-5" aria-label="Sticker upload queue">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
              isDragging
                ? 'border-ink bg-snap/20'
                : 'border-line bg-surface hover:border-[#C7C7BE]'
            }`}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-snap text-ink">
              <Upload className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
            </div>
            <h2 className="mt-3 font-display text-base sm:text-lg font-bold text-ink">
              Drop GIF stickers here
            </h2>
            <p className="mt-1 text-sm text-ink-muted max-w-xs mx-auto" style={{ textWrap: 'balance' }}>
              Single or batch uploads · .gif, .webp, .png · up to 50 MB each
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onTriggerFilePicker}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2A2A27] active:scale-[0.98] transition-all snap-focus"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Choose from Gallery
              </button>
              {queueStickers.length === 0 && (
                <button
                  type="button"
                  onClick={onLoadSamples}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas transition-colors snap-focus"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Load Sample Pack
                </button>
              )}
            </div>
          </div>

          {/* Batch Queue Toolbar & Grid */}
          {queueStickers.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={allSelected ? onClearBatchSelection : onSelectAllBatch}
                    className="inline-flex min-h-[36px] items-center gap-2 text-sm font-semibold text-ink hover:text-ink-muted transition-colors snap-focus rounded"
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                        allSelected
                          ? 'border-ink bg-ink text-white'
                          : 'border-[#B8B8AF] bg-surface'
                      }`}
                    >
                      {allSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    {allSelected ? 'Deselect all' : 'Select all'}
                  </button>
                  <span className="text-xs text-ink-muted font-mono tabular-nums">
                    {selectedBatchStickers.length > 0
                      ? `${selectedBatchStickers.length} selected`
                      : `${queueStickers.length} ready`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedBatchStickers.length > 0 && (
                    <button
                      type="button"
                      onClick={onRemoveSelectedFromQueue}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] px-3 py-1.5 text-xs font-semibold text-[#BE123C] hover:bg-[#FFE4E6] transition-colors whitespace-nowrap snap-focus"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove selected ({selectedBatchStickers.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClearQueue}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:bg-[#EFEFEA] hover:text-ink transition-colors whitespace-nowrap snap-focus"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear all
                  </button>
                </div>
              </div>

              <div
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                data-testid="queue-grid"
              >
                {queueStickers.map((sticker) => {
                  const isActive = activeSticker?.id === sticker.id;
                  const isChecked = selectedBatchIds.includes(sticker.id);
                  const compliance = evaluateStickerCompliance(sticker);

                  return (
                    <div
                      key={sticker.id}
                      className={`group rounded-2xl border bg-surface p-3 transition-all ${
                        isActive
                          ? 'border-ink shadow-[0_2px_12px_rgba(17,17,16,0.08)]'
                          : 'border-line hover:border-[#C7C7BE]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => onSelectSticker(sticker.id)}
                          aria-label={`Inspect ${sticker.settings.displayName}`}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-line checker-bg p-1 snap-focus"
                        >
                          <img
                            src={sticker.dataUrl}
                            alt={sticker.settings.displayName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain"
                          />
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectSticker(sticker.id)}
                              className="truncate text-left font-display text-sm font-bold text-ink hover:underline snap-focus rounded"
                            >
                              {sticker.settings.displayName}
                            </button>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={isChecked}
                              aria-label={`Select ${sticker.settings.displayName} for batch export`}
                              onClick={() => onToggleBatchSelect(sticker.id)}
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors snap-focus ${
                                isChecked
                                  ? 'border-ink bg-ink text-snap'
                                  : 'border-[#C7C7BE] bg-surface hover:border-ink'
                              }`}
                            >
                              {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                            </button>
                          </div>

                          <p className="mt-1 text-xs font-mono tabular-nums text-ink-muted truncate">
                            {sticker.width}×{sticker.height} · {sticker.frameCount}f ·{' '}
                            {formatBytes(sticker.sizeBytes)}
                          </p>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                compliance.status === 'ready'
                                  ? 'text-[#0F766E]'
                                  : compliance.status === 'warning'
                                    ? 'text-[#B45309]'
                                    : 'text-[#BE123C]'
                              }`}
                            >
                              {compliance.status === 'ready' ? (
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : compliance.status === 'warning' ? (
                                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {compliance.label}
                            </span>

                            <button
                              type="button"
                              onClick={() => onRemoveFromQueue(sticker.id)}
                              aria-label={`Remove ${sticker.settings.displayName} from queue`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-[#BE123C] transition-colors snap-focus"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Batch Export Action Bar */}
              <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-display text-sm font-bold text-ink">
                    Ready to import {exportTargets.length} sticker
                    {exportTargets.length === 1 ? '' : 's'}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {selectedBatchStickers.length > 0
                      ? 'Exporting selected stickers only.'
                      : 'Select cards above or send the whole queue.'}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:flex sm:items-center sm:justify-end">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => onExportBatchZip(exportTargets)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 snap-focus"
                  >
                    <Archive className="h-4 w-4" aria-hidden="true" />
                    Export ZIP
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => onExportBatchShare(exportTargets)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-snap px-5 py-2 text-sm font-bold text-ink hover:bg-snap-hover disabled:opacity-60 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 snap-focus"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Send to Snapchat ({exportTargets.length})
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-surface px-6 py-10 text-center">
              <p className="font-display text-base font-bold text-ink">
                Your import queue is empty
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                Upload GIFs from your gallery above or load the sample animated sticker pack to test the workflow.
              </p>
            </div>
          )}
        </section>

        {/* Right: Sticky Inspector Panel */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20" aria-label="Sticker inspector">
          {activeSticker ? (
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-ink truncate">
                    {activeSticker.settings.displayName}
                  </h2>
                  <p className="mt-0.5 text-xs font-mono tabular-nums text-ink-muted">
                    {activeSticker.width}×{activeSticker.height}px ·{' '}
                    {activeSticker.isAnimated
                      ? `${activeSticker.frameCount} frames · ${formatDuration(activeSticker.durationMs)}`
                      : 'Still image'}{' '}
                    · {formatBytes(activeSticker.sizeBytes)}
                  </p>
                </div>
                {activeCompliance && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${
                      activeCompliance.status === 'ready'
                        ? 'text-[#0F766E]'
                        : activeCompliance.status === 'warning'
                          ? 'text-[#B45309]'
                          : 'text-[#BE123C]'
                    }`}
                  >
                    {activeCompliance.status === 'ready' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : activeCompliance.status === 'warning' ? (
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {activeCompliance.label}
                  </span>
                )}
              </div>

              {/* Animated preview stage */}
              <div className="space-y-2">
                <div className="mx-auto max-w-[196px]">
                  <StickerPreviewCanvas sticker={activeSticker} backdrop={backdrop} />
                </div>
                <div
                  className="flex items-center justify-center gap-1 rounded-lg bg-canvas p-1"
                  role="group"
                  aria-label="Preview backdrop"
                >
                  {BACKDROP_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBackdrop(opt.id)}
                      className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap snap-focus ${
                        backdrop === opt.id
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Name & Pack */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="inspector-display-name"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Sticker Name
                  </label>
                  <input
                    id="inspector-display-name"
                    type="text"
                    value={activeSticker.settings.displayName}
                    onChange={(e) =>
                      onUpdateSettings(activeSticker.id, { displayName: e.target.value })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inspector-pack-name"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Pack Folder
                  </label>
                  <input
                    id="inspector-pack-name"
                    type="text"
                    value={activeSticker.settings.packName}
                    onChange={(e) =>
                      onUpdateSettings(activeSticker.id, { packName: e.target.value })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              {/* Framing & Export Sizing */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-medium text-ink-muted mb-1">
                    Framing
                  </span>
                  <div className="flex rounded-lg bg-canvas p-1 gap-0.5">
                    {FIT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings(activeSticker.id, { fitMode: opt.id })
                        }
                        className={`flex-1 rounded-md px-1.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap snap-focus ${
                          activeSticker.settings.fitMode === opt.id
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="inspector-target-size"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Export Size
                  </label>
                  <select
                    id="inspector-target-size"
                    value={activeSticker.settings.targetSize}
                    onChange={(e) =>
                      onUpdateSettings(activeSticker.id, {
                        targetSize: Number(e.target.value) as 256 | 384 | 512,
                      })
                    }
                    className="w-full min-h-[38px] rounded-lg border border-line bg-canvas pl-2.5 pr-7 py-1.5 text-xs font-medium text-ink focus:border-ink focus:bg-surface focus:outline-none"
                  >
                    <option value={512}>512 × 512 px (Crisp)</option>
                    <option value={384}>384 × 384 px (Balanced)</option>
                    <option value={256}>256 × 256 px (Compact)</option>
                  </select>
                </div>
              </div>

              {/* Padding & Border */}
              <div className="space-y-2.5 border-t border-line pt-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="inspector-padding" className="font-medium text-ink-muted">
                      Padding
                    </label>
                    <span className="font-mono tabular-nums text-ink">
                      {activeSticker.settings.paddingPercent}%
                    </span>
                  </div>
                  <input
                    id="inspector-padding"
                    type="range"
                    min={0}
                    max={24}
                    value={activeSticker.settings.paddingPercent}
                    onChange={(e) =>
                      onUpdateSettings(activeSticker.id, {
                        paddingPercent: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#111110]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-ink-muted mb-1">
                    Sticker Outline
                  </span>
                  <div className="flex rounded-lg bg-canvas p-1 gap-0.5">
                    {BORDER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings(activeSticker.id, { borderStyle: opt.id })
                        }
                        className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap snap-focus ${
                          activeSticker.settings.borderStyle === opt.id
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {activeSticker.settings.borderStyle !== 'none' && (
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor="inspector-border-w" className="font-medium text-ink-muted">
                        Outline Width
                      </label>
                      <span className="font-mono tabular-nums text-ink">
                        {activeSticker.settings.borderWidth}px
                      </span>
                    </div>
                    <input
                      id="inspector-border-w"
                      type="range"
                      min={2}
                      max={16}
                      value={activeSticker.settings.borderWidth}
                      onChange={(e) =>
                        onUpdateSettings(activeSticker.id, {
                          borderWidth: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#111110]"
                    />
                  </div>
                )}
              </div>

              {/* Snapchat Compliance notes */}
              {activeCompliance && activeCompliance.issues.length > 0 && (
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 space-y-1.5">
                  {activeCompliance.issues.map((issue) => (
                    <div key={issue.code} className="text-xs text-[#92400E]">
                      <span className="font-semibold">{issue.message}.</span>{' '}
                      {issue.recommendation}
                    </div>
                  ))}
                </div>
              )}

              {/* Primary single sticker export actions */}
              <div className="flex items-center gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => onExportSingle(activeSticker)}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-snap px-4 py-2.5 text-sm font-bold text-ink hover:bg-snap-hover disabled:opacity-60 active:scale-[0.98] transition-all snap-focus"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Send This Sticker
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => onExportBatchShare([activeSticker])}
                  aria-label="Download this sticker GIF"
                  title="Download GIF"
                  className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-canvas transition-colors snap-focus"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {activeSticker.isAnimated && activeSticker.mimeType === 'image/gif' && (
                <p className="text-[11px] text-ink-muted leading-snug">
                  Original animation frames are preserved on export so your GIF stays smooth in Snapchat.
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-surface p-8 text-center">
              <p className="font-display text-base font-bold text-ink">
                No sticker selected
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                Add one or more GIFs to preview how they look over Snap yellow and dark backgrounds.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
