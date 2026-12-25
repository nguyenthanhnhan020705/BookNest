"use client";

import { LayoutGrid, List } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import type { LibraryView } from "@/lib/session";
import { saveLibraryViewAction } from "@/features/settings/actions";

const VIEWS = [{ view: "grid", label: "Lưới", icon: LayoutGrid }, { view: "list", label: "Danh sách", icon: List }] as const;

/** Shows the other view at once and remembers it for the next visit. */
export function ViewSwitch({ current, hrefs }: { current: LibraryView; hrefs: Record<LibraryView, string> }) {
  return (
    <nav aria-label="Kiểu hiển thị" className="mb-4 flex justify-end gap-1">
      {VIEWS.map(({ view, label, icon: Icon }) => (
        <ButtonLink
          key={view} size="sm" variant={view === current ? "secondary" : "ghost"} aria-current={view === current || undefined}
          href={hrefs[view]} scroll={false}
          // Only a preference: when saving fails, the view on screen is still the chosen one.
          onClick={() => { if (view !== current) void saveLibraryViewAction(view).catch(() => {}); }}
        >
          <Icon aria-hidden className="size-4" />{label}
        </ButtonLink>
      ))}
    </nav>
  );
}
