"use client";

import { useRouter } from "next/navigation";

type Navigation = { currentEntry: { index: number } | null; entries: () => { url: string | null; sameDocument: boolean }[] };

/** Leaves an edit form for the page of its record, without putting that page in the history twice. */
export function useReturnTo() {
  const router = useRouter();
  return (path: string) => {
    // Not in every browser; there the record page is then left with two presses of Back.
    const { navigation } = window as unknown as { navigation?: Navigation };
    const previous = navigation?.entries()[(navigation.currentEntry?.index ?? 0) - 1];
    // Going back to another document would reload the page, and lose the message about what was saved.
    if (previous?.sameDocument && previous.url === `${window.location.origin}${path}`) router.back();
    else router.replace(path);
  };
}
