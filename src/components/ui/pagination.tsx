"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { ButtonLink } from "./button";

export function Pagination({ page, pageCount }: { page: number; pageCount: number }) {
  const pathname = usePathname();
  const params = useSearchParams();
  if (pageCount <= 1 && page <= 1) return null;
  const href = (target: number) => {
    const next = new URLSearchParams(params);
    next.set("page", String(target));
    return `${pathname}?${next}`;
  };
  return (
    <nav aria-label="Phân trang" className="mt-6 flex items-center justify-center gap-3">
      {page > 1 && <ButtonLink size="sm" variant="secondary" href={href(Math.min(page - 1, pageCount))}>Trang trước</ButtonLink>}
      <span className="text-sm text-muted">Trang {page}/{pageCount}</span>
      {page < pageCount && <ButtonLink size="sm" variant="secondary" href={href(page + 1)}>Trang sau</ButtonLink>}
    </nav>
  );
}
