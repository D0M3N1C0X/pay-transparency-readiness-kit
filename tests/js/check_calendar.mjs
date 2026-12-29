// The deadlines each employer gets, against the table of docs/verification.md (V08, N02, N06, N09).
//   node tests/js/check_calendar.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { duties } from "../../web/calendar.js";

const cfg = JSON.parse(readFileSync(new URL("../../web/inputs.json", import.meta.url), "utf8"));
const on = (staff, today = "2026-12-29", until) => duties(staff, { cfg, today, until });
const one = async (...a) => (await on(...a))[0];

const it = await one({ IT: 1053 });
assert.deepEqual([it.law, it.every, it.reports, it.remedy, it.yearly], ["national", 1, ["2027-06-07", "2028-06-07", "2029-06-07", "2030-06-07"], "2027-12-07", true]);
assert.deepEqual([it.near, it.draft], [null, null]);

// on the edges of the bands, and near the next one
for (const [n, every, first, near] of [[249, 3, "2027-06-07", 250], [224, 3, "2027-06-07", null], [225, 3, "2027-06-07", 250], [150, 3, "2027-06-07", null], [149, 3, "2031-06-07", 150], [100, 3, "2031-06-07", null], [99, 0, undefined, 100], [40, 0, undefined, null]]) {
  const x = await one({ IT: n });
  assert.deepEqual([x.every, x.reports[0], x.near?.floor ?? null], [every, first, near], `${n} people in Italy`);
}
assert.deepEqual((await one({ IT: 180 })).reports, ["2027-06-07", "2030-06-07"], "every three years");

// Spain counts from 50, and its small employers report once by 2031
const es = await one({ ES: 60 });
assert.deepEqual([es.law, es.every, es.reports], ["national", 3, ["2031-06-07"]]);
assert.equal((await one({ IT: 60 })).every, 0);

// Poland: the directive's date stands until the act is passed; the draft's is beside it, for the employers it moves
const pl = await one({ PL: 300 });
assert.deepEqual([pl.law, pl.reports[0], pl.draft, pl.yearly], ["waiting", "2027-06-07", { first: "2028-03-31", dated: "2026-12-04" }, false]);
assert.equal((await one({ PL: 120 })).draft, null);

// once a report is past, the next one leads and the day to close a gap follows it
const later = await one({ DE: 400 }, "2027-06-08");
assert.deepEqual([later.law, later.reports[0], later.remedy], ["waiting", "2028-06-07", "2028-12-07"]);
assert.equal((await one({ DE: 400 }, "2027-06-07")).reports[0], "2027-06-07", "the day itself still counts");

// other countries of the Union have the directive's dates, countries outside it nothing
assert.deepEqual((await on({ FR: 500, GB: 500, "—": 10, NL: 0 })).map((x) => [x.country, x.law, x.reports[0]]), [["FR", "unread", "2027-06-07"]]);
console.log("calendar: the deadlines follow the register");
