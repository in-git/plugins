import { useEffect, useState } from 'react';

export function usePersistentState<T>(storageKey: string, initialValue: T) {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw === null ? initialValue : (JSON.parse(raw) as T);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // 本地存储不可用时静默降级
    }
  }, [storageKey, state]);

  return [state, setState] as const;
}
