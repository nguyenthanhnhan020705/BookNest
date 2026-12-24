/** Two facing pages; `null` is an empty side. With a single page only `right` is used. */
export type Spread = { left: number | null; right: number | null };

export const spreadIndex = (page: number, single: boolean) => (single ? page - 1 : Math.floor(page / 2));

export const lastSpread = (pageCount: number, single: boolean) => spreadIndex(pageCount, single);

/** As in a printed book, page 1 stands alone on the right. */
export function pagesOf(index: number, pageCount: number, single: boolean): Spread {
  if (single) return { left: null, right: index + 1 };
  const [left, right] = [index * 2, index * 2 + 1];
  return { left: left >= 1 ? left : null, right: right <= pageCount ? right : null };
}

export const firstPage = ({ left, right }: Spread) => left ?? right ?? 1;

export const clampPage = (page: number, pageCount: number) =>
  Number.isNaN(page) ? 1 : Math.max(1, Math.min(pageCount, Math.trunc(page)));

/** The size of one page that fits the area; `aspect` is width / height. */
export function fitPage(
  area: { width: number; height: number }, aspect: number, single: boolean, zoom: number,
): { width: number; height: number } {
  const width = Math.min(single ? area.width : area.width / 2, area.height * aspect) * zoom;
  return { width: Math.floor(width), height: Math.floor(width / aspect) };
}
