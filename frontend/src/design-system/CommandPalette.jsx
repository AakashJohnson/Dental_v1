import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { navForRole } from '../lib/roles.js';

/**
 * Registers a global Cmd/Ctrl+K listener that invokes `onTrigger`.
 * Cleans up on unmount or when the callback identity changes.
 */
export function useCommandK(onTrigger) {
  useEffect(() => {
    function handleKey(e) {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        onTrigger?.();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onTrigger]);
}

/**
 * Command palette modal. Lets a signed-in user fuzzy-search and jump to any
 * dashboard destination available to their role. Driven by `navForRole`.
 */
export function CommandPalette({ open, onClose, user }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const items = useMemo(() => navForRole(user?.role) ?? [], [user?.role]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q));
  }, [items, query]);

  // Reset state each time the palette opens and focus the input.
  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      // Focus after the modal paints.
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open]);

  // Keep the active index within bounds as results change.
  useEffect(() => {
    setActive((i) => Math.min(i, Math.max(0, results.length - 1)));
  }, [results.length]);

  const go = useCallback(
    (item) => {
      if (!item) return;
      onClose?.();
      navigate(item.to);
    },
    [navigate, onClose],
  );

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose?.();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(results[active]);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 flex items-start justify-center px-4 pt-[12vh]"
      style={{ zIndex: 'var(--ds-z-modal, 70)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="absolute inset-0 bg-navy/40 backdrop-blur-sm"
        onClick={() => onClose?.()}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4">
          <span className="text-slate-400" aria-hidden="true">⌘K</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to…"
            className="w-full bg-transparent py-3.5 text-sm text-navy outline-none placeholder:text-slate-400"
          />
        </div>
        <ul className="max-h-80 overflow-y-auto py-2">
          {results.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-slate-400">No matches</li>
          )}
          {results.map((item, i) => (
            <li key={item.to}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(item)}
                className={
                  'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ' +
                  (i === active ? 'bg-clinic-50 text-clinic-700' : 'text-navy hover:bg-slate-50')
                }
              >
                <span>{item.label}</span>
                <span className="text-xs text-slate-400">{item.to}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default CommandPalette;
