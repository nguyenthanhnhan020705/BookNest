"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Form state that survives navigation and reloads until `clear()` is called after saving.
 * Key drafts by user and record: `draft:${userId}:note:${id ?? "new"}`.
 */
export function useDraft<T extends object>(key: string, initial: T) {
  const [value, setValue] = useState(initial);
  const [restored, setRestored] = useState(false);
  const initialRef = useRef(initial);
  const dirty = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (!saved) return;
      // Reading localStorage must wait for hydration, so this state change belongs in an effect.
      setValue({ ...initialRef.current, ...(JSON.parse(saved) as Partial<T>) });
      setRestored(true);
    } catch {
      localStorage.removeItem(key);
    }
  }, [key]);

  useEffect(() => {
    if (!dirty.current) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or blocked: the form still works, only without a draft.
    }
  }, [key, value]);

  const update = useCallback((patch: Partial<T>) => {
    dirty.current = true;
    setValue((current) => ({ ...current, ...patch }));
  }, []);

  const clear = useCallback(() => {
    dirty.current = false;
    localStorage.removeItem(key);
    setRestored(false);
  }, [key]);

  const discard = useCallback(() => {
    clear();
    setValue(initialRef.current);
  }, [clear]);

  return { value, update, clear, discard, restored };
}
