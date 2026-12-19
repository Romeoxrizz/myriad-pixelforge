import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { CornerDownLeft, Search } from 'lucide-react';
import { filterCommands, type Command } from '../lib/commands';

/** Searchable list of every editor action. Opens with Ctrl/Cmd + K. */
export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const results = useMemo(() => filterCommands(commands, query), [commands, query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setHighlight(0);
  }, [query]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${highlight}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [highlight]);

  const run = (command: Command | undefined) => {
    if (!command) return;
    onClose();
    // Let the palette close before the action runs so focus returns cleanly to the editor.
    window.setTimeout(() => command.run?.(), 0);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight((value) => (results.length === 0 ? 0 : (value + 1) % results.length));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((value) => (results.length === 0 ? 0 : (value - 1 + results.length) % results.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(results[highlight]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    } else if (event.key === 'Tab') {
      event.preventDefault();
    }
  };

  let lastGroup = '';
  return (
    <div className="modal-backdrop palette-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onKeyDown={onKeyDown}>
        <div className="palette-search">
          <Search size={17} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={results[highlight] ? `palette-${results[highlight].id}` : undefined}
            placeholder="Search tools, panels and actions…"
            value={query}
            maxLength={60}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-list" id="palette-list" role="listbox" aria-label="Commands" ref={listRef}>
          {results.length === 0 && (
            <div className="palette-empty">
              <strong>No commands match “{query.trim()}”.</strong>
              <span>Try “export”, “background”, “template” or “zoom”.</span>
            </div>
          )}
          {results.map((command, index) => {
            const showGroup = command.group !== lastGroup;
            lastGroup = command.group;
            return (
              <div key={command.id}>
                {showGroup && <div className="palette-group">{command.group}</div>}
                <button
                  type="button"
                  id={`palette-${command.id}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === highlight}
                  className={`palette-item${index === highlight ? ' active' : ''}`}
                  onMouseMove={() => setHighlight(index)}
                  onClick={() => run(command)}
                >
                  <span>{command.label}</span>
                  {command.hint ? <kbd>{command.hint}</kbd> : index === highlight ? <CornerDownLeft size={14} aria-hidden="true" /> : null}
                </button>
              </div>
            );
          })}
        </div>
        <div className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span><kbd>Enter</kbd> run</span>
          <span><kbd>Ctrl</kbd> + <kbd>K</kbd> toggle</span>
        </div>
      </div>
    </div>
  );
}
