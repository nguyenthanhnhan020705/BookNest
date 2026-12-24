export type Cell = string | number | boolean | null | Date | string[];
export type Row = Record<string, Cell>;

function toText(value: Cell): string {
  if (value === null) return "";
  if (value instanceof Date) return value.toISOString();
  const text = Array.isArray(value) ? value.join("; ") : String(value);
  // Spreadsheets run text that starts with these characters as a formula.
  return typeof value !== "number" && /^\s*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

const quote = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

/** RFC 4180 with a BOM, so that Excel reads Vietnamese correctly. */
export function toCsv(columns: string[], rows: Row[]): string {
  const lines = [columns, ...rows.map((row) => columns.map((column) => toText(row[column] ?? null)))];
  return `\uFEFF${lines.map((line) => line.map(quote).join(",")).join("\r\n")}\r\n`;
}
