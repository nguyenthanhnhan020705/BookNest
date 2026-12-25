import { stripNul } from "./names";

export const PAGE_SIZE = 24;

export type Paged<T> = { items: T[]; total: number; page: number; pageCount: number };

export function parsePage(value: string | string[] | undefined): number {
  const page = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(page) && page > 0 && page < 100_000 ? page : 1;
}

const pageCountOf = (total: number) => Math.max(1, Math.ceil(total / PAGE_SIZE));

/** The last page when `page` lies beyond it, for example after its only item was deleted. */
export const pageBefore = (page: number, total: number) => (page > pageCountOf(total) ? pageCountOf(total) : null);

export function toPaged<T>(items: T[], total: number, page: number): Paged<T> {
  return { items, total, page, pageCount: pageCountOf(total) };
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function first(value: string | string[] | undefined): string | undefined {
  const single = Array.isArray(value) ? value[0] : value;
  return single === undefined ? undefined : stripNul(single);
}
