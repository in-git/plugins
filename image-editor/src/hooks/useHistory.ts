import { useCallback, useMemo, useState } from 'react';

interface HistoryStore<T> {
  past: T[];
  present: T;
  future: T[];
}

export function useHistory<T>(initialState: T) {
  const [store, setStore] = useState<HistoryStore<T>>({
    past: [],
    present: initialState,
    future: [],
  });

  const canUndo = store.past.length > 0;
  const canRedo = store.future.length > 0;

  const push = useCallback((next: T | ((prev: T) => T)) => {
    setStore((prev) => {
      const resolved =
        typeof next === 'function'
          ? (next as (p: T) => T)(prev.present)
          : next;
      if (Object.is(resolved, prev.present)) return prev;
      return {
        past: [...prev.past.slice(-29), prev.present],
        present: resolved,
        future: [],
      };
    });
  }, []);

  const replace = useCallback((next: T | ((prev: T) => T)) => {
    setStore((prev) => {
      const resolved =
        typeof next === 'function'
          ? (next as (p: T) => T)(prev.present)
          : next;
      return {
        ...prev,
        present: resolved,
      };
    });
  }, []);

  const undo = useCallback(() => {
    setStore((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setStore((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  const reset = useCallback((freshState: T) => {
    setStore({
      past: [],
      present: freshState,
      future: [],
    });
  }, []);

  return useMemo(
    () => ({
      state: store.present,
      canUndo,
      canRedo,
      push,
      replace,
      undo,
      redo,
      reset,
    }),
    [store.present, canUndo, canRedo, push, replace, undo, redo, reset]
  );
}
