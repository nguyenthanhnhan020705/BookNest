"use client";

import { useCallback, useEffect, useRef, useState } from "react";

function removeDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage is blocked, so there is no draft to remove.
  }
}

/**
 * Form state that survives navigation and reloads until `clear()` is called after saving.
 * Pass the record's last edit time as `version`: `outdated` is true when a restored draft
 * was started from an older version, so saving it would overwrite newer content.
 * Key drafts by user and record: `draft:${userId}:note:${id ?? "new"}`.
 */
export function useDraft<T extends object>(key: string, initial: T, version = "") {
  const [value, setValue] = useState(initial);
  const [restored, setRestored] = useState(false);
  const [outdated, setOutdated] = useState(false);
  const baseVersion = useRef(version);
  const initialRef = useRef(initial);
  const dirty = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (!saved) return;
      // Reading localStorage must wait for hydration, so this state change belongs in an effect.
      const draft = JSON.parse(saved) as { version: string; value: Partial<T> };
      setValue({ ...initialRef.current, ...draft.value });
      setOutdated(draft.version !== baseVersion.current);
      baseVersion.current = draft.version;
      setRestored(true);
    } catch {
      removeDraft(key);
    }
  }, [key]);

  useEffect(() => {
    if (!dirty.current) return;
    try {
      localStorage.setItem(key, JSON.stringify({ version: baseVersion.current, value }));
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
    removeDraft(key);
    setRestored(false);
    setOutdated(false);
    baseVersion.current = version;
  }, [key, version]);

  const discard = useCallback(() => {
    clear();
    setValue(initialRef.current);
  }, [clear]);

  return { value, update, clear, discard, restored, outdated };
}
