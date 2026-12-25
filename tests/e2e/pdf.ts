type Size = { width: number; height: number };

/** A small valid PDF. Each page says "Trang N" in Helvetica, which is not embedded. `locked` asks for a password; `damaged` is a page number whose object is missing. `lines` replaces the text of every page; none makes it look like a scan. */
export function makePdf(pages: Size[], { locked = false, damaged = 0, lines }: { locked?: boolean; damaged?: number; lines?: string[] } = {}): Buffer {
  const pageId = (i: number) => 4 + i * 2;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  pages.forEach(({ width, height }, i) => {
    const content = lines
      ? `BT /F1 20 Tf 24 TL 40 ${height - 80} Td ${lines.map((line) => `(${line}) Tj T*`).join(" ")} ET`
      : `BT /F1 60 Tf 40 ${height / 2} Td (Trang ${i + 1}) Tj ET`;
    objects.push(
      i + 1 === damaged ? "null" : `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${pageId(i) + 1} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    );
  });
  let body = "%PDF-1.7\n";
  const offsets = objects.map((object, i) => {
    const offset = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  const key = "00".repeat(32);
  const encrypt = locked ? ` /ID [<00> <00>] /Encrypt << /Filter /Standard /V 1 /R 2 /P -4 /O <${key}> /U <${key}> >>` : "";
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R${encrypt} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

export const portrait = (count: number) => Array.from({ length: count }, () => ({ width: 400, height: 600 }));
