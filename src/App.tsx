/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { ApkBuilderView } from './components/ApkBuilderView';
import { ImportView } from './components/ImportView';
import { LibraryView } from './components/LibraryView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TopHeader } from './components/TopHeader';
import type { ApkConfig, AppTab, StickerRecord, StickerSettings } from './types';
import {
  downloadAndroidApkSourceZip,
  downloadCodemagicYamlFile,
  downloadStickerPackZip,
  exportStickersToSnapchat,
} from './utils/exportHelpers';
import { ingestStickerFiles } from './utils/fileIngest';
import { createSampleStickers } from './utils/sampleStickers';
import {
  loadApkConfig,
  loadStickersAsync,
  saveApkConfig,
  saveStickersAsync,
} from './utils/stickerStorage';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('import');
  const [stickers, setStickers] = useState<StickerRecord[]>([]);
  const hasHydratedRef = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [apkConfig, setApkConfig] = useState<ApkConfig>(() => loadApkConfig());
  const [isExporting, setIsExporting] = useState(false);
  const [isBuildingZip, setIsBuildingZip] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'info' } | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const queueStickers = useMemo(
    () => stickers.filter((s) => s.inQueue),
    [stickers]
  );

  useEffect(() => {
    let active = true;
    void loadStickersAsync().then((loaded) => {
      if (!active) return;
      hasHydratedRef.current = true;
      setStickers(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hasHydratedRef.current) return;
    void saveStickersAsync(stickers).then((saved) => {
      if (!saved) {
        showToast('Device storage is full. Export older stickers or remove unused ones.', 'info');
      }
    });
  }, [stickers]);

  useEffect(() => {
    saveApkConfig(apkConfig);
  }, [apkConfig]);

  useEffect(() => {
    if (queueStickers.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !queueStickers.some((s) => s.id === selectedId)) {
      setSelectedId(queueStickers[0].id);
    }
  }, [queueStickers, selectedId]);

  const showToast = (message: string, tone: 'success' | 'info' = 'success') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
  };

  const triggerFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleIngestFiles = async (fileList: FileList | File[]) => {
    const result = await ingestStickerFiles(fileList, 'My Stickers');
    if (result.errors.length > 0) {
      setUploadErrors(result.errors);
    } else {
      setUploadErrors([]);
    }
    if (result.added.length > 0) {
      setStickers((prev) => [...result.added, ...prev]);
      setSelectedId(result.added[0].id);
      setActiveTab('import');
      showToast(
        `Added ${result.added.length} sticker${result.added.length === 1 ? '' : 's'} to queue.`
      );
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void handleIngestFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleUpdateSettings = (id: string, patch: Partial<StickerSettings>) => {
    setStickers((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, settings: { ...s.settings, ...patch } } : s
      )
    );
  };

  const handleToggleBatchSelect = (id: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllBatch = () => {
    setSelectedBatchIds(queueStickers.map((s) => s.id));
  };

  const handleClearBatchSelection = () => {
    setSelectedBatchIds([]);
  };

  const handleRemoveFromQueue = (id: string) => {
    setStickers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, inQueue: false } : s))
    );
    setSelectedBatchIds((prev) => prev.filter((item) => item !== id));
  };

  const handleRemoveSelectedFromQueue = () => {
    if (selectedBatchIds.length === 0) return;
    const count = selectedBatchIds.length;
    setStickers((prev) =>
      prev.map((s) => (selectedBatchIds.includes(s.id) ? { ...s, inQueue: false } : s))
    );
    setSelectedBatchIds([]);
    showToast(
      `Removed ${count} selected sticker${count === 1 ? '' : 's'} from queue.`,
      'info'
    );
  };

  const handleClearQueue = () => {
    setStickers((prev) => prev.map((s) => ({ ...s, inQueue: false })));
    setSelectedBatchIds([]);
    showToast('Queue cleared. Your stickers remain saved in Library.', 'info');
  };

  const handleAddToQueue = (ids: string[]) => {
    if (ids.length === 0) return;
    setStickers((prev) =>
      prev.map((s) => (ids.includes(s.id) ? { ...s, inQueue: true } : s))
    );
    setSelectedId(ids[0]);
    setActiveTab('import');
    showToast(`Moved ${ids.length} sticker${ids.length === 1 ? '' : 's'} into queue.`);
  };

  const handleDeleteStickers = (ids: string[]) => {
    setStickers((prev) => prev.filter((s) => !ids.includes(s.id)));
    setSelectedBatchIds((prev) => prev.filter((id) => !ids.includes(id)));
    showToast(`Deleted ${ids.length} sticker${ids.length === 1 ? '' : 's'} from Library.`, 'info');
  };

  const handleLoadSamples = () => {
    const samples = createSampleStickers();
    setStickers((prev) => {
      const existingIds = new Set(prev.map((s) => s.id));
      const updated = prev.map((s) =>
        s.source === 'sample' ? { ...s, inQueue: true } : s
      );
      const missing = samples.filter((s) => !existingIds.has(s.id));
      return [...missing, ...updated];
    });
    setSelectedId(samples[0].id);
    showToast('Loaded sample animated GIF sticker pack.');
  };

  const markExported = (ids: string[]) => {
    const now = Date.now();
    setStickers((prev) =>
      prev.map((s) =>
        ids.includes(s.id)
          ? {
              ...s,
              exportedCount: s.exportedCount + 1,
              lastExportedAt: now,
            }
          : s
      )
    );
  };

  const handleExportShare = async (targets: StickerRecord[]) => {
    setIsExporting(true);
    try {
      const result = await exportStickersToSnapchat(targets, true);
      if (result.count > 0) {
        markExported(targets.map((t) => t.id));
      }
      showToast(result.message);
    } catch (err) {
      showToast((err as Error).message || 'Could not export stickers.', 'info');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportZip = async (targets: StickerRecord[], label = 'snapdrop-sticker-pack') => {
    setIsExporting(true);
    try {
      const result = await downloadStickerPackZip(targets, label);
      if (result.count > 0) {
        markExported(targets.map((t) => t.id));
      }
      showToast(result.message);
    } catch (err) {
      showToast((err as Error).message || 'Could not create ZIP export.', 'info');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadApkZip = async () => {
    setIsBuildingZip(true);
    try {
      const fileName = await downloadAndroidApkSourceZip(apkConfig);
      showToast(`Downloaded ${fileName}. Push it to Git and connect it in codemagic.io.`);
    } catch (err) {
      showToast((err as Error).message || 'Could not generate Codemagic project ZIP.', 'info');
    } finally {
      setIsBuildingZip(false);
    }
  };

  const handleDownloadCodemagicYaml = () => {
    const fileName = downloadCodemagicYamlFile(apkConfig);
    showToast(`Downloaded ${fileName} for your Codemagic.io pipeline.`);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/gif,image/webp,image/png,.gif,.webp,.png"
        onChange={handleFileInputChange}
        className="sr-only"
        aria-label="Upload GIF sticker files"
      />

      <TopHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onAddGifsClick={triggerFilePicker}
      />

      <main>
        {activeTab === 'import' && (
          <ImportView
            queueStickers={queueStickers}
            selectedId={selectedId}
            selectedBatchIds={selectedBatchIds}
            uploadErrors={uploadErrors}
            isExporting={isExporting}
            onSelectSticker={setSelectedId}
            onToggleBatchSelect={handleToggleBatchSelect}
            onSelectAllBatch={handleSelectAllBatch}
            onClearBatchSelection={handleClearBatchSelection}
            onTriggerFilePicker={triggerFilePicker}
            onFilesDropped={(files) => void handleIngestFiles(files)}
            onUpdateSettings={handleUpdateSettings}
            onRemoveFromQueue={handleRemoveFromQueue}
            onRemoveSelectedFromQueue={handleRemoveSelectedFromQueue}
            onClearQueue={handleClearQueue}
            onLoadSamples={handleLoadSamples}
            onExportSingle={(sticker) => void handleExportShare([sticker])}
            onExportBatchShare={(items) => void handleExportShare(items)}
            onExportBatchZip={(items) => void handleExportZip(items)}
            onDismissUploadErrors={() => setUploadErrors([])}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            stickers={stickers}
            isExporting={isExporting}
            onAddToQueue={handleAddToQueue}
            onDeleteStickers={handleDeleteStickers}
            onExportZip={(items, label) => void handleExportZip(items, label)}
            onSendSticker={(sticker) => void handleExportShare([sticker])}
            onTriggerUpload={triggerFilePicker}
          />
        )}

        {activeTab === 'apk' && (
          <ApkBuilderView
            config={apkConfig}
            isBuildingZip={isBuildingZip}
            onChangeConfig={(patch) => setApkConfig((prev) => ({ ...prev, ...patch }))}
            onDownloadApkZip={() => void handleDownloadApkZip()}
            onDownloadCodemagicYaml={handleDownloadCodemagicYaml}
          />
        )}
      </main>

      <MobileBottomNav
        activeTab={activeTab}
        queueCount={queueStickers.length}
        libraryCount={stickers.length}
        onTabChange={setActiveTab}
      />

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto z-50 flex max-w-md items-center gap-2.5 rounded-xl border border-ink bg-ink px-4 py-3 text-sm font-medium text-white shadow-xl"
        >
          <CheckCircle2
            className={`h-4 w-4 shrink-0 ${toast.tone === 'success' ? 'text-snap' : 'text-white/75'}`}
            aria-hidden="true"
          />
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="flex h-7 w-7 items-center justify-center rounded-md text-white/70 hover:bg-white/10 hover:text-white snap-focus"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
