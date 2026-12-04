import { strFromU8, unzipSync, zipSync } from "fflate";
import { readSheet } from "read-excel-file/universal";

export async function spreadsheetImportCsv(workbook: ArrayBuffer) {
  let expandedBytes = 0;
  const entries = unzipSync(new Uint8Array(workbook), {
    filter: entry => {
      if (!/^(?:\[Content_Types\]\.xml|_rels\/[\w.]+\.rels|xl\/[\w./-]+\.(?:xml|rels))$/.test(entry.name)) return false;
      expandedBytes += entry.originalSize;
      if (expandedBytes > 4_000_000) throw new Error("This workbook is too large when opened. Split it into smaller files.");
      return true;
    },
  });
  for (const [name, bytes] of Object.entries(entries)) {
    if (!name.startsWith("xl/worksheets/")) continue;
    const xml = strFromU8(bytes);
    for (const match of xml.matchAll(/\b(?:r|ref)\s*=\s*["']([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?["']/g)) {
      for (const [column, row] of [[match[1], match[2]], [match[3], match[4]]]) {
        if (column && (column.length > 2 || Number(row) > 501)) throw new Error("Use at most 500 data rows plus a header, with columns limited to A–ZZ.");
      }
    }
  }
  // A stored ZIP lets the universal parser run without browser Worker APIs.
  const stored = zipSync(entries, { level: 0 });
  const rows = await readSheet(stored.buffer as ArrayBuffer);
  if (rows.length < 2 || rows.length > 501) throw new Error("Use a header and between 1 and 500 data rows on the first worksheet.");
  return rows.map(row => row.map(cell => {
    const value = cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? "");
    return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }).join(",")).join("\n");
}
