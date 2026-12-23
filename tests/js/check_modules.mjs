// The parts of the browser tool with no Python twin: the check of the file, the encrypted working file, Word documents.
//   node tests/js/check_modules.mjs
import assert from "node:assert/strict";
import { checkPayroll } from "../../web/checks.js";
import { lock, unlock, MIN_PASSWORD } from "../../web/workfile.js";
import { decodeText, parseCsv, readTable } from "../../web/design/table.js";
import { writeXlsx } from "../../web/design/xlsx.js";
import { writeDocx, toHtml } from "../../web/docx.js";

// ---- the check of the file
const headers = ["id", "sex", "base", "hours", "bonus", "cat", "email"];
const good = (i, x = {}) => ({ id: `W${i}`, sex: i % 2 ? "F" : "M", base: "30000", hours: "2080", bonus: "0", cat: "A", email: "", ...x });
const how = (x = {}) => ({ mapping: { worker_id: "id", gender: "sex", base_pay: "base", annual_hours: "hours", category: "cat" }, components: ["bonus"],
  genders: { F: "F", M: "M" }, multiplier: 1, fullTime: 40, weeks: 52, currency: "EUR", categoryOf: (r) => r.cat, ...x });
const codes = (rows, h) => Object.fromEntries(checkPayroll({ headers: headers.filter((c) => c !== "email"), rows, decimalComma: false }, how(h)).map((x) => [x.code, x]));
const clean = Array.from({ length: 10 }, (_, i) => good(i));
assert.deepEqual(codes(clean), {}, "a clean file has nothing to report");
const cases = [
  ["noId", { id: "" }, "stop"], ["doubleId", { id: "W1" }, "stop"], ["genderCode", { sex: "X" }, "look"], ["genderBlank", { sex: "" }, "look"],
  ["noHours", { hours: "0" }, "stop"], ["noPay", { base: "" }, "stop"], ["payText", { base: "n/a" }, "stop"], ["zeroPay", { base: "0" }, "look"],
  ["negative", { bonus: "-5" }, "look"], ["componentText", { bonus: "tbc" }, "stop"], ["noCategory", { cat: "" }, "stop"],
  ["longWeek", { hours: "4000" }, "look"], ["outlier", { base: "300000" }, "look"]];
for (const [code, change, level] of cases) {
  const found = codes([...clean, good(10, change)]);
  assert.equal(found[code]?.level, level, code);
  assert.deepEqual(found[code].rows, [12], `${code}: the line of the file, header included`);
}
assert.ok(codes(clean.map((r) => ({ ...r, hours: "40" }))).hoursAreWeekly);
assert.ok(codes(clean.map((r) => ({ ...r, base: "2300" }))).payLooksMonthly);
const personal = checkPayroll({ headers, rows: clean.map((r) => ({ ...r, email: "a@b.eu" })), decimalComma: false }, how());
assert.deepEqual(personal.map((x) => [x.code, x.detail]), [["personal", "email"]]);

assert.equal(codes([...clean, good(10, { base: "-" })]).noPay?.count, 1, "a dash is not a base pay");
assert.equal(codes([...clean, good(10, { bonus: "-" })]).componentText, undefined, "a dash is no bonus");

// ---- files the way other software writes them
const fields = [{ key: "id" }, { key: "sex" }, { key: "base", aliases: ["indennità"] }];
const bytes = (s, enc = "utf8") => new Uint8Array(Buffer.from(s, enc));
assert.equal(decodeText(bytes("Qualità", "latin1")), "Qualità", "Excel's own encoding");
assert.equal(decodeText(bytes("Qualità")), "Qualità");
assert.equal(decodeText(new Uint8Array([0x57, 0x79, 0x70, 0xb3, 0x61, 0x74, 0x61])), "Wypłata", "Polish Excel");
assert.equal(decodeText(new Uint8Array([0xff, 0xfe, ...Buffer.from("à;b", "utf16le")])).replace("\uFEFF", ""), "à;b");
for (const sep of [",", ";", "\t"]) {
  const x = parseCsv(["Paghe 2026, sede di Milano", "", ["id", "sex", "base"].join(sep), "", ["W1", "F", "30000"].join(sep), "", ["W2", "M", "31000"].join(sep)].join("\r\n"), fields);
  assert.deepEqual([x.headers, x.rows.length, x.lines], [["id", "sex", "base"], 2, [5, 7]], `title, blank lines and separator ${JSON.stringify(sep)}`);
}
const decimals = parseCsv("id;a;b;c\nW1;1,5;2,5;3,5\nW2;1,5;2,5;3,5\n", [{ key: "id" }]);
assert.deepEqual([decimals.headers.length, decimals.decimalComma], [4, true], "decimal commas are not separators");
const book = writeXlsx([{ name: "P", rows: [["Paghe"], [], ["id", "sex", "base"], ["W1", "F", "30.000,50"], [], ["W2", "M", 31000.5]] }]);
const sheet = await readTable({ name: "p.xlsx", arrayBuffer: async () => book.buffer.slice(book.byteOffset, book.byteOffset + book.byteLength) }, { fields });
assert.deepEqual([sheet.decimalComma, sheet.lines, sheet.rows[1].base], [true, [4, 6], 31000.5], "figures typed as text, lines as Excel shows them");
assert.deepEqual(checkPayroll({ ...sheet, headers, rows: [good(0, { base: "" }), good(1)], decimalComma: false }, how())[0].rows, [4], "the check names the line of the file");

// ---- the working file
const state = { files: { paghe: { rows: [{ id: "W1", base: "30000" }] } }, note: "è già → deciso" }, password = "correct horse";
const text = await lock(state, password);
assert.ok(!text.includes("W1") && !text.includes("30000"), "nothing readable in the file");
assert.deepEqual(await unlock(text, password), state);
const fails = async (t, p, why) => assert.rejects(unlock(t, p), (e) => e.message === why, why);
await assert.rejects(lock(state, "x".repeat(MIN_PASSWORD - 1)), /short/);
await fails(text, "wrong horse!", "password");
await fails("not json", password, "format");
await fails(JSON.stringify({ format: "other" }), password, "format");
await fails(JSON.stringify({ ...JSON.parse(text), version: 2 }), password, "version");
await fails(JSON.stringify({ ...JSON.parse(text), rounds: 100000 }), password, "password");
const f = JSON.parse(text);
await fails(JSON.stringify({ ...f, data: (f.data[0] === "A" ? "B" : "A") + f.data.slice(1) }), password, "password");
assert.notEqual(JSON.parse(await lock(state, password)).iv, f.iv, "a new key and nonce at every save");

// ---- Word documents: text from the person's file stays text
const blocks = [{ h1: "T <1>" }, { p: "**A & B** plain" }, { table: [["k", "v"], ["<b>x</b>", "1.5%"]] }];
const doc = new TextDecoder("latin1").decode(writeDocx(blocks, { title: "T" }));
assert.ok(doc.startsWith("PK") && doc.includes("word/document.xml"));
const html = toHtml(blocks);
assert.ok(!html.includes("<b>x</b>") && html.includes("&lt;b&gt;x") && html.includes("<b>A &amp; B</b>"));
console.log("File check, working file and Word documents: all checks passed");
