import type { Me } from '@purr/shared';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { useUiStore } from '../../stores/uiStore';
import { EmptyState } from './EmptyState';
import { isEmptyFilter } from './filter';
import { useMineTasks, useSections } from './hooks';
import { QuickAdd } from './QuickAdd';
import { SearchBar } from './SearchBar';
import { TaskList } from './TaskList';

/** "Mine": quick-add, search, To-Do (reorderable) and Done (collapsible). */
export function MineView({ me, mode }: { me: Me; mode: 'mine' | 'done' }) {
  const tasks = useMineTasks();
  const search = useUiStore((s) => s.search);
  const lingering = useUiStore((s) => s.lingering);
  const { todo, done, filter } = useSections(tasks, search, lingering);
  const filtering = !isEmptyFilter(filter);
  const desktop = useMediaQuery('(min-width: 768px)'); // mobile uses the bottom-sheet quick-add

  if (!tasks) return null; // cache still restoring (~20–50 ms) — no loader by design

  const noResults = filtering && todo.length === 0 && done.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {mode === 'mine' && desktop && <QuickAdd />}
      <SearchBar />
      <div className="scroll-area -mx-2 min-h-0 flex-1 px-2 pt-2">
        {noResults ? (
          <ul>
            <EmptyState
              mascot={me.mascot}
              pose="idle"
              copy="grep found nothing. try another word?"
            />
          </ul>
        ) : (
          <TaskList
            label={mode === 'mine' ? 'my tasks' : 'my done tasks'}
            todo={todo}
            done={done}
            theme={me.themeId}
            showTodo={mode === 'mine'}
            doneCollapsible={mode === 'mine'}
            sortable={mode === 'mine' && !filtering}
            emptyTodo={
              <EmptyState
                key="empty-todo"
                mascot={me.mascot}
                pose="sleep"
                copy="nothing to do. the cat approves. 🐾"
              />
            }
            emptyDone={
              <EmptyState
                key="empty-done"
                mascot={me.mascot}
                pose="idle"
                copy="no commits yet today."
              />
            }
          />
        )}
      </div>
    </div>
  );
}
