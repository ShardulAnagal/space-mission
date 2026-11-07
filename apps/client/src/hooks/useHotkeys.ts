import { useEffect, useRef } from 'react';

export type HotkeyMap = Partial<Record<'Enter' | 'Escape' | 'r', () => void>>;

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/**
 * Menu keyboard shortcuts on the window. Enter is skipped while a button or link has focus, so
 * it activates that control natively instead of firing twice.
 */
export function useHotkeys(bindings: HotkeyMap, enabled = true): void {
  const latest = useRef(bindings);
  useEffect(() => {
    latest.current = bindings;
  });

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      if (isTyping(event.target)) return;
      const key = event.key === 'R' ? 'r' : event.key;
      if (key !== 'Enter' && key !== 'Escape' && key !== 'r') return;
      if (
        key === 'Enter' &&
        event.target instanceof HTMLElement &&
        event.target.closest('button, a')
      ) {
        return;
      }
      const action = latest.current[key];
      if (action) {
        event.preventDefault();
        action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
