import { createHash } from "node:crypto";

export const MAX_IMPORT_BYTES = 1_000_000;
export const MAX_IMPORT_ROWS = 5_000;
export const MAX_IMPORT_COLUMNS = 100;

export type ParsedCsv = { headers: string[]; rows: Record<string, string>[]; byteLength: number; sha256: string };

export function parseCsvDocument(input: string): ParsedCsv {
  if (typeof input !== "string" || !input.trim()) throw new Error("The CSV file is empty.");
  const normalized = input.replace(/^\uFEFF/, "");
  const byteLength = Buffer.byteLength(normalized, "utf8");
  if (byteLength > MAX_IMPORT_BYTES) throw new Error("CSV files must be 1 MB or smaller.");
  if (normalized.includes("\u0000")) throw new Error("The CSV contains invalid null characters.");
  if (normalized.includes("\uFFFD")) throw new Error("The CSV is not valid UTF-8. Save it as UTF-8 and upload again.");

  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  let closedQuote = false;
  for (let i = 0; i < normalized.length; i += 1) {
    const char = normalized[i];
    if (quoted) {
      if (char === '"' && normalized[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') { quoted = false; closedQuote = true; }
      else field += char;
      continue;
    }
    if (closedQuote) {
      if (char === ",") { record.push(field); field = ""; closedQuote = false; }
      else if (char === "\\n" || char === "\\r") {
        if (char === "\\r" && normalized[i + 1] === "\\n") i += 1;
        record.push(field); field = ""; closedQuote = false;
        if (record.some((value) => value.trim() !== "")) records.push(record);
        record = [];
        if (records.length > MAX_IMPORT_ROWS + 1) throw new Error(`CSV files may contain at most ${MAX_IMPORT_ROWS} data rows.`);
      } else throw new Error("The CSV contains characters after a closing quote.");
      continue;
    }
    if (char === '"') {
      if (field.length !== 0) throw new Error("The CSV contains a quote inside an unquoted field.");
      quoted = true;
    } else if (char === ",") { record.push(field); field = ""; }
    else if (char === "\\n" || char === "\\r") {
      if (char === "\\r" && normalized[i + 1] === "\\n") i += 1;
      record.push(field); field = "";
      if (record.some((value) => value.trim() !== "")) records.push(record);
      record = [];
      if (records.length > MAX_IMPORT_ROWS + 1) throw new Error(`CSV files may contain at most ${MAX_IMPORT_ROWS} data rows.`);
    } else field += char;
  }
  if (quoted) throw new Error("The CSV has an unclosed quoted field.");
  record.push(field);
  if (record.some((value) => value.trim() !== "")) records.push(record);
  if (records.length < 2) throw new Error("Add a header row and at least one data row.");
  const headers = records[0].map((value) => value.trim());
  if (!headers.length || headers.length > MAX_IMPORT_COLUMNS || headers.some((value) => !value)) throw new Error("CSV headers must be non-empty and contain no more than 100 columns.");
  const normalizedHeaders = headers.map((value) => value.toLocaleLowerCase());
  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) throw new Error("The CSV contains duplicate column names. Rename the duplicate columns and upload again.");
  const rows = records.slice(1).map((values, index) => {
    if (values.length !== headers.length) throw new Error(`Row ${index + 2} has ${values.length} columns; expected ${headers.length}. Correct the file and upload again.`);
    return Object.fromEntries(headers.map((header, column) => [header, values[column].trim()]));
  });
  if (rows.length > MAX_IMPORT_ROWS) throw new Error(`CSV files may contain at most ${MAX_IMPORT_ROWS} data rows.`);
  return { headers, rows, byteLength, sha256: createHash("sha256").update(normalized, "utf8").digest("hex") };
}
