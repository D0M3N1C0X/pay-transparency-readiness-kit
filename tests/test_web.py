"""The browser tool: its inputs come from the pipeline, its JavaScript is checked against cases computed here, and
the page keeps its promise that nothing leaves the computer."""
import csv
import json
import re

import build_web
from config import ROOT

WEB = ROOT / "web"


def test_inputs_come_from_the_pipeline():
    assert json.loads((WEB / "inputs.json").read_text(encoding="utf-8")) == json.loads(json.dumps(build_web.cfg()))


def test_javascript_cases_are_current(tmp_path, monkeypatch):
    """The cases tests/js/check_engine.mjs runs must be the ones the pipeline gives today."""
    committed = build_web.VECTORS.read_text(encoding="utf-8")
    monkeypatch.setattr(build_web, "VECTORS", tmp_path / "v.json")
    build_web.write_vectors()
    assert (tmp_path / "v.json").read_text(encoding="utf-8") == committed


def test_cases_cover_the_edges():
    v = json.loads((ROOT / "tests" / "fixtures" / "js_vectors.json").read_text(encoding="utf-8"))
    statuses = {r["status"] for c in v["cases"] for r in c["screen"]}
    bands = {o["size_band"] for c in v["cases"] for o in c["obligations"]}
    assert statuses == {"flag", "ok", "one_sex"}
    assert len(bands) == 6                               # the Directive's four, and Spain's own from 50 workers
    assert any(r["small_cell"] for c in v["cases"] for r in c["screen"])


def test_every_text_in_both_languages():
    page = (WEB / "index.html").read_text(encoding="utf-8")
    app = "".join((WEB / f).read_text(encoding="utf-8") for f in ("text.js", "text-workspace.js"))
    keys = set(re.findall(r'data-i18n="(\w+)"', page)) | set(re.findall(r'data-i18n-attr="[\w-]+:(\w+)"', page))
    assert [k for k in sorted(keys) if len(re.findall(rf"\b{k}:", app)) < 2] == []


def test_every_text_the_code_asks_for_exists():
    """The two dictionaries hold the same keys, and every key the code names is there."""
    both = []
    for name in ("text.js", "text-workspace.js"):
        en, it = (WEB / name).read_text(encoding="utf-8").split("\n  it: {", 1)
        both.append([set(re.findall(r'(?:^|[ {])(\w+): "', part, re.M)) for part in (en, it)])
        assert both[-1][0] == both[-1][1], name
    known = both[0][0] | both[1][0]
    code = "".join(p.read_text(encoding="utf-8") for p in [WEB / "app.js", *(WEB / "ws").glob("*.js")])
    assert sorted(set(re.findall(r'\bt\("(\w+)"', code)) - known) == []


def test_the_browser_is_told_to_send_nothing_out():
    """The promise on the page is a rule the browser enforces: only this site, no form can post anywhere."""
    page = (WEB / "index.html").read_text(encoding="utf-8")
    policy = re.search(r'Content-Security-Policy" content="([^"]+)"', page).group(1)
    rules = dict(r.strip().split(" ", 1) for r in policy.split(";"))
    assert rules["default-src"] == "'none'" and rules["connect-src"] == "'self'"
    assert rules["script-src"] == "'self'" and rules["form-action"] == "'none'"


def test_the_offline_copy_lists_every_file_of_the_page():
    listed = set(re.findall(r'"([\w./-]+\.\w+)"', (WEB / "sw.js").read_text(encoding="utf-8")))
    ours = {str(p.relative_to(WEB)) for p in WEB.rglob("*")
            if p.is_file() and p.parts[-2] != "path" and p.suffix != ".txt"}
    assert ours - {"sw.js"} <= listed
    assert listed - ours == {"payroll_extract.csv", "job_evaluation.csv"}, "the sample files join at deploy"


def test_the_page_loads_nothing_from_outside():
    """'Nothing is sent anywhere': no script, style or font from another site, and no visit counter."""
    page = (WEB / "index.html").read_text(encoding="utf-8")
    assert not re.search(r'(src|href)="https?://(?!github\.com/D0M3N1C0X/|d0m3n1c0x\.github\.io/)', page)
    assert not re.search(r'<(script|link|img|iframe)[^>]+(src|href)="https?://', page)
    for js in WEB.rglob("*.js"):
        text = js.read_text(encoding="utf-8")
        assert "goatcounter" not in text.lower()
        assert not re.search(r"fetch\(\s*[\"'`]https?:", text), js.name


def test_actual_pay_template_includes_annual_hours():
    with (WEB / "template_payroll.csv").open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert rows
    assert {"weekly_hours", "annual_hours"} <= set(rows[0])
    assert all(
        float(row["annual_hours"]) == float(row["weekly_hours"]) * build_web.WEEKS_PER_YEAR
        for row in rows
    )


STEP_BAR = [
    "https://d0m3n1c0x.github.io/where-pay-transparency-bites/dashboard/",
    "https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/tool/",
    "https://d0m3n1c0x.github.io/equal-value-pay-ranges/tool/",
    "https://d0m3n1c0x.github.io/pay-transparency-readiness-kit/path/#report",
]


def test_the_tool_carries_the_step_bar_on_step_two():
    """The bar the three pay transparency projects share: four steps in order, this page marked as the second."""
    page = (WEB / "index.html").read_text(encoding="utf-8")
    nav = re.search(r'<nav class="ptp".*?</nav>', page, re.S).group(0)
    assert re.findall(r'<li><a href="([^"]+)"', nav) == STEP_BAR
    assert re.findall(r'<a href="([^"]+)" aria-current="step"', nav) == [STEP_BAR[1]]


def test_the_path_page_in_both_languages():
    page = (WEB / "path" / "index.html").read_text(encoding="utf-8")
    keys = set(re.findall(r'data-i18n="(\w+)"', page))
    dicts = page.split("  it: {", 1)
    assert len(dicts) == 2
    assert [k for k in sorted(keys) if f"{k}:" not in dicts[0] or f"{k}:" not in dicts[1]] == []
    assert not re.search(r'<(script|link|img|iframe)[^>]+(src|href)="https?://', page)
    status = build_web.obligations.transposition().set_index("country")["checked_on"]
    checked = {str(d) for d in status}
    assert len(checked) == 1, "the path page states one check date"
    day = __import__("datetime").date.fromisoformat(checked.pop())
    assert f"{day.day} {day:%B %Y}" in page, "the path page's transposition date is out of step with the data"


def test_the_benchmark_is_the_pinned_copy():
    committed = json.loads((WEB / "benchmark.json").read_text(encoding="utf-8"))
    assert committed == json.loads(json.dumps(build_web.benchmark()))
    assert committed["countries"]["IT"]["inside_sectors_2022"] == 14.4
    assert len(committed["countries"]) == 28
