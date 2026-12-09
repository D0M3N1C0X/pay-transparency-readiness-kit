# Benchmark for the browser tool, from where-pay-transparency-bites

These five files are copied unchanged from
[where-pay-transparency-bites](https://github.com/D0M3N1C0X/where-pay-transparency-bites) at commit `df5e00c`
(`outputs/*.csv`; `names.csv` holds the country and section labels of that repository's dashboard). They are
Eurostat figures, reconciled there with the published gap, and pinned here by checksum: `src/build_web.py` refuses
to build `web/benchmark.json` if a file differs. To refresh them, copy the new files and update the checksums in
`src/config.py` in the same commit.

| File | What it holds |
|---|---|
| `gap_latest.csv` | The published unadjusted gap (Eurostat `earn_gr_gpgr2`), latest year, per Member State and the EU |
| `gap_by_sector_latest.csv` | The same gap per NACE section, latest year; figures Eurostat flags `u` (low reliability) are left out of the tool |
| `decomposition_sector_2022.csv` | The 2022 gap split across 17 sections: `within` is the gap inside sectors |
| `gap_by_size_2022.csv` | The 2022 gap in enterprises of 10-249 and 250+, where Eurostat publishes complete cells |
| `names.csv` | Country and section names |
