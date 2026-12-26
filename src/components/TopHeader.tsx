import { Plus } from 'lucide-react';
import type { AppTab } from '../types';

interface TopHeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onAddGifsClick: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'import', label: 'Import' },
  { id: 'library', label: 'Library' },
  { id: 'apk', label: 'Android APK' },
];

export function TopHeader({ activeTab, onTabChange, onAddGifsClick }: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-surface/92 backdrop-blur-md border-b border-line">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        <a
          href="#import"
          onClick={(e) => {
            e.preventDefault();
            onTabChange('import');
          }}
          className="font-display text-lg md:text-xl font-extrabold tracking-tight text-ink whitespace-nowrap shrink-0 snap-focus rounded-md"
        >
          SnapDrop
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative flex h-16 items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 snap-focus ${
                  active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2.5px] bg-ink" />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onAddGifsClick}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-snap px-4 py-2 text-sm font-bold text-ink hover:bg-snap-hover active:scale-[0.98] transition-all whitespace-nowrap shrink-0 snap-focus"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
          Add GIFs
        </button>
      </div>
    </header>
  );
}
