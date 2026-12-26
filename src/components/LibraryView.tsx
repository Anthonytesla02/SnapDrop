import { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import type { StickerRecord } from '../types';
import {
  evaluateStickerCompliance,
  filterAndSortStickers,
  formatBytes,
  type LibraryFilter,
  type LibrarySort,
} from '../utils/stickerRules';

interface LibraryViewProps {
  stickers: StickerRecord[];
  isExporting: boolean;
  onAddToQueue: (ids: string[]) => void;
  onDeleteStickers: (ids: string[]) => void;
  onExportZip: (stickers: StickerRecord[], label: string) => void;
  onSendSticker: (sticker: StickerRecord) => void;
  onTriggerUpload: () => void;
}

const FILTERS: Array<{ id: LibraryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'animated', label: 'Animated' },
  { id: 'optimize', label: 'Needs Fix' },
  { id: 'exported', label: 'Exported' },
];

export function LibraryView({
  stickers,
  isExporting,
  onAddToQueue,
  onDeleteStickers,
  onExportZip,
  onSendSticker,
  onTriggerUpload,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [sort, setSort] = useState<LibrarySort>('newest');
  const [packFilter, setPackFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const packs = useMemo(() => {
    const unique = new Set<string>();
    stickers.forEach((s) => {
      if (s.settings.packName.trim()) unique.add(s.settings.packName.trim());
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [stickers]);

  const visible = useMemo(
    () => filterAndSortStickers(stickers, query, filter, sort, packFilter),
    [stickers, query, filter, sort, packFilter]
  );

  const selectedStickers = stickers.filter((s) => selectedIds.includes(s.id));

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Sticker Library
          </h1>
          <p className="mt-1 text-sm sm:text-base text-ink-muted">
            Every custom GIF you import is saved locally on your device for quick re-export to Snapchat.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-ink-muted whitespace-nowrap">
          {stickers.length} saved · {packs.length} pack{packs.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Controls bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <label htmlFor="library-search" className="sr-only">
              Search stickers
            </label>
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or pack..."
              className="w-full min-h-[42px] rounded-lg border border-line bg-surface pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
          </div>

          <div
            className="flex items-center gap-1 rounded-lg bg-[#EAEAE4] p-1 overflow-x-auto"
            role="group"
            aria-label="Filter stickers"
          >
            {FILTERS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 snap-focus ${
                  filter === opt.id
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="library-pack-filter" className="sr-only">
            Filter by pack
          </label>
          <select
            id="library-pack-filter"
            value={packFilter}
            onChange={(e) => setPackFilter(e.target.value)}
            className="min-h-[40px] rounded-lg border border-line bg-surface pl-3 pr-7 py-2 text-xs font-medium text-ink focus:border-ink focus:outline-none"
          >
            <option value="all">All Packs</option>
            {packs.map((pack) => (
              <option key={pack} value={pack}>
                {pack}
              </option>
            ))}
          </select>

          <label htmlFor="library-sort" className="sr-only">
            Sort stickers
          </label>
          <select
            id="library-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as LibrarySort)}
            className="min-h-[40px] rounded-lg border border-line bg-surface pl-3 pr-7 py-2 text-xs font-medium text-ink focus:border-ink focus:outline-none"
          >
            <option value="newest">Newest</option>
            <option value="name">Name A–Z</option>
            <option value="size">Largest</option>
          </select>
        </div>
      </div>

      {/* Batch Selection Action Strip */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl border border-ink bg-surface p-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-semibold text-ink">
            {selectedIds.length} sticker{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onAddToQueue(selectedIds);
                setSelectedIds([]);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-snap px-3.5 py-1.5 text-xs font-bold text-ink hover:bg-snap-hover snap-focus"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add to Queue
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() =>
                onExportZip(selectedStickers, packFilter === 'all' ? 'selected-stickers' : packFilter)
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-canvas snap-focus"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Download ZIP
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteStickers(selectedIds);
                setSelectedIds([]);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#BE123C] hover:bg-[#FFF1F2] snap-focus"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete selected ({selectedIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Grid or Empty State */}
      {visible.length > 0 ? (
        <div
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
          data-testid="library-grid"
        >
          {visible.map((sticker) => {
            const isSelected = selectedIds.includes(sticker.id);
            const compliance = evaluateStickerCompliance(sticker);
            return (
              <div
                key={sticker.id}
                className={`rounded-2xl border bg-surface p-3 flex flex-col transition-all ${
                  isSelected
                    ? 'border-ink shadow-[0_2px_12px_rgba(17,17,16,0.08)]'
                    : 'border-line hover:border-[#C7C7BE]'
                }`}
              >
                <div className="relative aspect-square rounded-xl border border-line checker-bg p-2 flex items-center justify-center overflow-hidden">
                  <img
                    src={sticker.dataUrl}
                    alt={sticker.settings.displayName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    aria-label={`Select ${sticker.settings.displayName}`}
                    onClick={() => toggleSelected(sticker.id)}
                    className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg border transition-colors snap-focus ${
                      isSelected
                        ? 'border-ink bg-ink text-snap'
                        : 'border-[#C7C7BE] bg-surface/90 text-transparent hover:border-ink'
                    }`}
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </button>
                </div>

                <div className="mt-3 min-w-0 flex-1">
                  <h2 className="truncate font-display text-sm font-bold text-ink">
                    {sticker.settings.displayName}
                  </h2>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">
                    {sticker.settings.packName} · {formatBytes(sticker.sizeBytes)}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-ink-muted">
                    {compliance.label}
                    {sticker.exportedCount > 0
                      ? ` · Sent ${sticker.exportedCount}×`
                      : ''}
                  </p>
                </div>

                <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-2.5">
                  <button
                    type="button"
                    onClick={() => onSendSticker(sticker)}
                    className="flex-1 inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-snap transition-colors snap-focus"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Send
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToQueue([sticker.id])}
                    aria-label={`Open ${sticker.settings.displayName} in Import Queue`}
                    title="Edit in Queue"
                    className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-line text-ink-muted hover:bg-canvas hover:text-ink transition-colors snap-focus"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <p className="font-display text-lg font-bold text-ink">
            {stickers.length === 0 ? 'No stickers saved yet' : 'No stickers match this filter'}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {stickers.length === 0
              ? 'Upload your first custom GIF sticker to start building packs.'
              : 'Try clearing your search text or switching back to All.'}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            {stickers.length === 0 ? (
              <button
                type="button"
                onClick={onTriggerUpload}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-snap px-5 py-2.5 text-sm font-bold text-ink hover:bg-snap-hover snap-focus"
              >
                Upload GIF Stickers
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                  setPackFilter('all');
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas snap-focus"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
