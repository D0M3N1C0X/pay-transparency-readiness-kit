// What each employer owes on pay transparency and when, for the page that shows the company across all the HR tools
// (https://d0m3n1c0x.github.io/staff/). Bands, dates and the state of national law are this tool's own (inputs.json), so
// the calendar moves when they do. No page and no text.
//
//   duties(staff, { cfg, today, until }) -> one entry per country of the European Union, in the order given; none for others
//     staff: { IT: 120 }     people employed in each country, one employer per country       until: last day looked at
//     { country, workers, law, instrument, checked, every, reports, remedy, yearly, answer, near, draft }
//     law      "national": the country's own act is in force; "waiting": not yet, the dates are the directive's;
//              "unread": this kit does not follow the country, the dates are the directive's
//     every    years between two reports; 0 when no report is owed
//     reports  the days by which a report is due, from today on; always at least the next one
//     remedy   the day by which a gap of the threshold or more, neither justified nor closed, must be closed
//     yearly   true where the act in force tells the employer to remind everybody of their right to information
//     near     { floor, first, every } when a few more people (a tenth of the next band's floor) bring other dates
//     draft    { first, dated } what a bill not yet passed would change, or null
import { addMonths, sizeBand } from "./engine.js";

const EU = new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" "));
const YEARS = { "Every year": 1, "Every three years": 3 };

export async function duties(staff, { cfg, today, until } = {}) {
  cfg ??= await fetch(new URL("./inputs.json", import.meta.url)).then((r) => r.json());
  today ??= new Date().toISOString().slice(0, 10);
  until ??= addMonths(today, 48);
  return Object.entries(staff).filter(([c, n]) => EU.has(c) && n > 0).map(([country, workers]) => {
    const band = sizeBand(workers, cfg, country), every = YEARS[band.frequency] ?? 0, national = cfg.transposition[country], reports = [];
    if (every) for (let d = band.first; !reports.length || d <= until; d = addMonths(d, every * 12)) if (d >= today) reports.push(d);
    const next = (cfg.national_size_bands[country] || cfg.size_bands)[band.index - 1];
    const near = next && next[0] - workers <= next[0] / 10 ? { floor: next[0], first: next[3], every: YEARS[next[2]] } : null;
    const bill = cfg.drafts[country], first = bill?.first.find(([floor]) => workers >= floor)?.[1];
    return { country, workers, law: !national ? "unread" : national.status === "Transposed" ? "national" : "waiting", instrument: national?.instrument ?? "", checked: national?.checked_on ?? "",
      every, reports, remedy: reports.length ? addMonths(reports[0], cfg.remedy_months) : null, yearly: national?.status === "Transposed", answer: cfg.answer_months, threshold: cfg.threshold,
      near, draft: first && first !== band.first ? { first, dated: bill.dated } : null };
  });
}
