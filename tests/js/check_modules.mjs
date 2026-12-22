// The parts of the browser tool with no Python twin: the check of the file, the encrypted working file, Word documents.
//   node tests/js/check_modules.mjs
import assert from "node:assert/strict";
import { checkPayroll } from "../../web/checks.js";
import { lock, unlock, MIN_PASSWORD } from "../../web/workfile.js";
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
