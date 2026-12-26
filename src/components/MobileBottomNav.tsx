import { FolderOpen, Smartphone, Upload } from 'lucide-react';
import type { AppTab } from '../types';

interface MobileBottomNavProps {
  activeTab: AppTab;
  queueCount: number;
  libraryCount: number;
  onTabChange: (tab: AppTab) => void;
}

export function MobileBottomNav({
  activeTab,
  queueCount,
  libraryCount,
  onTabChange,
}: MobileBottomNavProps) {
  const items: Array<{
    id: AppTab;
    label: string;
    count?: number;
    icon: typeof Upload;
  }> = [
    { id: 'import', label: 'Import', count: queueCount, icon: Upload },
    { id: 'library', label: 'Library', count: libraryCount, icon: FolderOpen },
    { id: 'apk', label: 'APK', icon: Smartphone },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-surface/95 backdrop-blur-md border-t border-line"
    >
      <div className="grid h-full grid-cols-3 items-center">
        {items.map((item) => {
          const active = activeTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-1 transition-colors snap-focus ${
                active ? 'text-ink' : 'text-ink-muted'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              {active && (
                <span className="h-0.5 w-8 rounded-full bg-snap absolute top-0" />
              )}
              <Icon
                className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`}
                aria-hidden="true"
              />
              <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                {item.label}
                {typeof item.count === 'number' && item.count > 0 ? ` (${item.count})` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
