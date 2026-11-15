import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';
import { parseFilter, removeChip } from './filter';

/** `/` to focus; `#tag`, `!high`, `is:done` become removable syntax chips (TASK-07). */
export function SearchBar() {
  const search = useUiStore((s) => s.search);
  const setSearch = useUiStore((s) => s.setSearch);
  const tick = useUiStore((s) => s.searchFocusTick);
  const input = useRef<HTMLInputElement>(null);
  const { chips } = parseFilter(search);

  useEffect(() => {
    if (tick) input.current?.focus();
  }, [tick]);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 rounded-card bg-chip px-3">
        <Search size={14} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setSearch('');
              input.current?.blur();
            }
          }}
          placeholder="grep tasks…  #tag  !high  is:done"
          aria-label="search and filter tasks"
          aria-keyshortcuts="/"
          spellCheck={false}
          className="min-h-9 min-w-0 flex-1 bg-transparent font-mono text-[13px] text-text outline-none placeholder:text-muted/80 focus-visible:shadow-none focus-visible:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="clear search"
            className="press -mr-2 flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-text"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="active filters">
          {chips.map((c) => (
            <li key={c.raw}>
              <button
                type="button"
                onClick={() => setSearch(removeChip(search, c.raw))}
                className="chip press text-accent-2 hover:bg-hover"
                aria-label={`remove filter ${c.label}`}
              >
                {c.label} <X size={11} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
