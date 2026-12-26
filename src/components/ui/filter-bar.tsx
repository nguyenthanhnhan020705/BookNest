"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "./button";
import { Input, Select } from "./form";

export type FilterSelect = {
  name: string; label: string; options: { value: string; label: string }[];
  /** Label of the empty choice. Omit it when a value is always required, such as sorting. */
  all?: string; defaultValue?: string;
};
export type FilterDate = { name: string; label: string };

/** Waits for the whole year: typing 2026 passes through the years 2, 20 and 202. */
function DateInput({ value, onPick }: { value: string; onPick: (value: string) => void }) {
  const [typed, setTyped] = useState(value);
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setTyped(value);
  }
  return (
    <Input
      type="date" value={typed} onBlur={() => { if (typed && typed < "1000") setTyped(value); }}
      onChange={(event) => {
        const next = event.target.value;
        setTyped(next);
        if (!next || next >= "1000") onPick(next);
      }}
    />
  );
}

/** Filters live in the query string, so they survive reloads and can be bookmarked. */
export function FilterBar({ searchPlaceholder, selects = [], dates = [] }: {
  searchPlaceholder?: string; selects?: FilterSelect[]; dates?: FilterDate[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const search = useRef<HTMLInputElement>(null);

  function apply(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    // Words typed but not sent yet count too: the box must always match the results below it.
    const typed = search.current && { q: search.current.value.trim() };
    for (const [name, value] of Object.entries({ ...typed, ...changes })) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  }

  const names = [...(searchPlaceholder ? ["q"] : []), ...selects.map((s) => s.name), ...dates.map((d) => d.name)];
  const active = names.some((name) => params.get(name));

  return (
    <div className="mb-6 flex flex-wrap items-end gap-3" aria-busy={pending}>
      {searchPlaceholder && (
        <form
          role="search" className="flex min-w-0 flex-1 basis-64 gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            apply({});
          }}
        >
          <Input
            ref={search} key={params.get("q") ?? ""} type="search" name="q" maxLength={200} aria-label={searchPlaceholder}
            placeholder={searchPlaceholder} defaultValue={params.get("q") ?? ""}
          />
          <Button type="submit" variant="secondary" aria-label="Tìm"><Search aria-hidden className="size-4" /></Button>
        </form>
      )}
      {selects.map((select) => (
        <label key={select.name} className="min-w-36 flex-1 space-y-1 text-xs text-muted sm:max-w-52">
          <span className="block">{select.label}</span>
          <Select
            value={params.get(select.name) ?? select.defaultValue ?? ""} options={select.options}
            placeholder={select.all} onChange={(event) => apply({ [select.name]: event.target.value })}
          />
        </label>
      ))}
      {dates.map((date) => (
        <label key={date.name} className="min-w-36 flex-1 space-y-1 text-xs text-muted sm:max-w-44">
          <span className="block">{date.label}</span>
          <DateInput value={params.get(date.name) ?? ""} onPick={(value) => apply({ [date.name]: value })} />
        </label>
      ))}
      {active && (
        <Button variant="ghost" onClick={() => {
          if (search.current) search.current.value = "";
          apply(Object.fromEntries(names.map((name) => [name, ""])));
        }}>Xóa bộ lọc</Button>
      )}
    </div>
  );
}
