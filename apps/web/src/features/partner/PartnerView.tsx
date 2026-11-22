import { Lock } from 'lucide-react';
import type { Partner } from '@purr/shared';
import { useUiStore } from '../../stores/uiStore';
import { Mascot } from '../mascot/Mascot';
import { PartnerFocusChip } from '../focus/PartnerFocusChip';
import { EmptyState } from '../tasks/EmptyState';
import { isEmptyFilter } from '../tasks/filter';
import { usePartnerTasks, useSections } from '../tasks/hooks';
import { SearchBar } from '../tasks/SearchBar';
import { TaskList } from '../tasks/TaskList';

/**
 * "Theirs": peeking through the window at the partner's desk (design.md §6.4).
 * The column takes the partner's theme tokens; my wallpaper stays behind.
 * Strictly read-only (PART-01 AC2). Lazy-loaded.
 */
export function PartnerView({ partner }: { partner: Partner }) {
  const tasks = usePartnerTasks();
  const search = useUiStore((s) => s.search);
  const { todo, done, filter } = useSections(tasks, search);
  if (!tasks) return null;
  const filtering = !isEmptyFilter(filter);
  const noResults = filtering && todo.length === 0 && done.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-3">
        <Mascot kind={partner.mascot} size={44} />
        <p className="flex items-center gap-2 font-mono text-[13px] text-muted">
          <Lock size={13} aria-hidden="true" className="text-accent" />
          <span>
            <span className="text-accent">read-only</span> · you&apos;re peeking at{' '}
            {partner.displayName}&apos;s desk
          </span>
        </p>
        <PartnerFocusChip partner={partner} />
      </div>
      <SearchBar />
      <div className="scroll-area -mx-2 min-h-0 flex-1 px-2 pt-2">
        {noResults ? (
          <ul>
            <EmptyState
              mascot={partner.mascot}
              pose="idle"
              copy="grep found nothing. try another word?"
            />
          </ul>
        ) : (
          <TaskList
            label={`${partner.displayName}'s tasks (read-only)`}
            todo={todo}
            done={done}
            theme={partner.themeId}
            readOnly
            emptyTodo={
              <EmptyState
                key="empty-partner"
                mascot={partner.mascot}
                pose="sleep"
                copy={`${partner.displayName.toLowerCase()}'s desk is clear. suspicious.`}
              />
            }
          />
        )}
      </div>
    </div>
  );
}
