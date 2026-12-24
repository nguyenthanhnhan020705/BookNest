import Link from "next/link";
import { cn } from "@/components/ui/cn";

export type RecordItem = { id: string; href: string; title: string; detail?: string | null };

export function RecordList({ items }: { items: RecordItem[] }) {
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {items.map((item) => (
        <li key={item.id}>
          <Link href={item.href} className="block rounded-xl px-4 py-3 [overflow-wrap:anywhere] hover:bg-sunken">
            <span className="font-medium">{item.title}</span>
            {item.detail && <span className="mt-0.5 block text-sm text-muted">{item.detail}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Links that switch which records the page shows. */
export function LinkTabs({ label, tabs }: { label: string; tabs: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="mb-5 flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href} href={tab.href} aria-current={tab.active ? "page" : undefined}
          className={cn(
            "flex min-h-10 items-center rounded-full border px-4 text-sm",
            tab.active ? "border-accent bg-accent-soft font-semibold text-accent" : "border-line-strong hover:bg-sunken",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
