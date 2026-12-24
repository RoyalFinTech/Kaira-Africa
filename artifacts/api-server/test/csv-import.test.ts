import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCsvDocument, MAX_IMPORT_ROWS } from "../src/lib/csv-import";

test("parses quoted commas, escaped quotes and embedded newlines", () => {
  const parsed = parseCsvDocument('name,note\n"Prince,will","said ""hello"""\n"Second","line one\nline two"');
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].name, "Prince,will");
  assert.equal(parsed.rows[0].note, 'said "hello"');
  assert.equal(parsed.rows[1].note, "line one\nline two");
  assert.match(parsed.sha256, /^[a-f0-9]{64}$/);
});

test("removes a UTF-8 BOM and ignores blank lines", () => {
  const parsed = parseCsvDocument("\uFEFFfirst,last\r\nA,B\r\n\r\n");
  assert.deepEqual(parsed.headers, ["first", "last"]);
  assert.equal(parsed.rows.length, 1);
});

test("rejects empty documents, duplicate headers and inconsistent row widths", () => {
  assert.throws(() => parseCsvDocument("  "), /empty/i);
  assert.throws(() => parseCsvDocument("Name,name\nA,B"), /duplicate/i);
  assert.throws(() => parseCsvDocument("Name,Email\nA"), /expected 2 columns/i);
});

test("rejects malformed quotes and null bytes", () => {
  assert.throws(() => parseCsvDocument('name\\n"unfinished'), /unclosed/i);
  assert.throws(() => parseCsvDocument('name\\nA"broken'), /quote inside an unquoted field/i);
  assert.throws(() => parseCsvDocument('name\\n"quoted"tail'), /after a closing quote/i);
  assert.throws(() => parseCsvDocument("name\\nA\\u0000B"), /null characters/i);
});

test("enforces the maximum row count", () => {
  const rows = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, index) => String(index)).join("\n");
  assert.throws(() => parseCsvDocument(`name\n${rows}`), /at most 5000/i);
});
