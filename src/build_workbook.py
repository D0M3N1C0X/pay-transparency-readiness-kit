"""
Builds deliverables/pay_transparency_model.xlsx, the client-facing model.

Every figure in the workbook is a live formula over the Payroll sheet: change a salary, a
job evaluation score or a threshold and the report recalculates. The Reconciliation sheet
holds the values this pipeline computed in pandas and checks each one against the formula
that should reproduce it, so the model and the code vouch for each other.

Conventions: blue text = input, black = formula, green = link to another sheet, yellow fill =
key assumption. Arial throughout. Only functions that Excel, LibreOffice and Numbers all
evaluate (no dynamic arrays).
"""
import math
from datetime import datetime
from pathlib import Path

import pandas as pd
from openpyxl import Workbook
from openpyxl.cell.cell import Cell
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.formula import ArrayFormula
from openpyxl.worksheet.hyperlink import Hyperlink

import article9
import article10
import benchmark
import obligations
import register
from build_extract import COLUMNS as INPUT_COLUMNS
from config import (
    ASSESSMENT_DATE,
    BANDS,
    DELIVERABLES,
    ENTITIES,
    FACTOR_WEIGHTS,
    FACTORS,
    FIXED_COMPONENTS,
    FULL_TIME_WEEKLY_HOURS,
    JPA_THRESHOLD,
    MIN_CELL,
    NATIONAL_MEASURE,
    NATIONAL_SIZE_BANDS,
    REMEDY_MONTHS,
    SIZE_BANDS,
    SNAPSHOT,
    WEEKS_PER_YEAR,
)
from deterministic import normalise
from workers import load_job_evaluation, load_workers

OUTPUT = DELIVERABLES / "pay_transparency_model.xlsx"
REPO = "https://github.com/D0M3N1C0X/pay-transparency-readiness-kit"

# ---- style ------------------------------------------------------------------------------
FONT = "Arial"
BLUE, GREEN, INK, MUTED, WHITE = "0000FF", "008000", "1B2430", "5F6B7A", "FFFFFF"
HEADER_FILL = PatternFill("solid", fgColor="1F3A5F")
BAND_FILL = PatternFill("solid", fgColor="EEF2F7")
YELLOW = PatternFill("solid", fgColor="FFFF00")
THIN = Side(style="thin", color="C9D1DC")
BOX = Border(bottom=THIN)

PCT = "0.0%"
COUNT = "#,##0"
EUR = '"€"#,##0;-"€"#,##0;"-"'
EUR_H = '"€"0.00'
DATE = "d mmm yyyy"

STATUS_FILLS = {
    "Justify or remedy": "F8D7B0", "Below 5%": "D5ECDC", "No comparison: one sex only": "E4E7EC",
    "Ready": "D5ECDC", "Partial": "FBE8B5", "Gap": "F5C6C2", "Yes": "D5ECDC", "No": "F5C6C2",
}


def font(color=INK, bold=False, italic=False, size=10) -> Font:
    return Font(name=FONT, color=color, bold=bold, italic=italic, size=size)


def put(ws, ref, value, *, color=INK, bold=False, italic=False, size=10, fmt=None, fill=None,
        wrap=False, align=None) -> Cell:
    cell = ws[ref]
    cell.value = value
    cell.font = font(color, bold, italic, size)
    if fmt:
        cell.number_format = fmt
    if fill:
        cell.fill = fill
    if wrap or align:
        cell.alignment = Alignment(wrap_text=wrap, horizontal=align, vertical="top")
    return cell


def array(ws, ref, formula, fmt=None) -> None:
    ws[ref] = ArrayFormula(ref, formula)
    ws[ref].font = font()
    if fmt:
        ws[ref].number_format = fmt


def header(ws, row, labels, start_col=1, height=30) -> None:
    for i, label in enumerate(labels):
        c = ws.cell(row=row, column=start_col + i, value=label)
        c.font = font(WHITE, bold=True)
        c.fill = HEADER_FILL
        c.alignment = Alignment(wrap_text=True, vertical="center")
    ws.row_dimensions[row].height = height


def title(ws, text, subtitle=None) -> None:
    put(ws, "A1", text, bold=True, size=14)
    if subtitle:
        put(ws, "A2", subtitle, color=MUTED, italic=True)


def widths(ws, spec: dict) -> None:
    for col, width in spec.items():
        ws.column_dimensions[col].width = width


def status_colours(ws, rng) -> None:
    for text, colour in STATUS_FILLS.items():
        ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=[f'"{text}"'],
                                                      fill=PatternFill("solid", fgColor=colour)))


def blank(x) -> object:
    """pandas NaN -> empty cell, so the reconciliation compares like with like."""
    if x is None:
        return None
    if isinstance(x, float) and math.isnan(x):
        return None
    return x


class Model:
    def __init__(self, workers: pd.DataFrame, grid: pd.DataFrame):
        self.w = workers
        self.grid = grid
        self.countries = list(ENTITIES)
        self.wb = Workbook()
        self.refs = {}          # named anchors: key -> "Sheet!$C$5"
        self.checks = []        # (area, entity, item, python value, workbook ref)

    # -- helpers --------------------------------------------------------------------------
    def col(self, name) -> str:
        """Absolute range of a Payroll column."""
        letter = self.payroll_cols[name]
        return f"Payroll!${letter}$2:${letter}${self.last}"

    def check(self, area, entity, item, value, ref) -> None:
        self.checks.append((area, entity, item, blank(value), ref))

    # -- sheets ---------------------------------------------------------------------------
    def build(self, path: Path) -> None:
        wb = self.wb
        self.italy = "IT" in self.countries and "IT" in NATIONAL_MEASURE
        # The register and the benchmark describe the full payroll: every employer, each with a reporting date.
        duties = obligations.by_entity(self.w)
        self.with_register = (set(self.w["country"]) == set(ENTITIES)
                              and duties["first_report"].notna().all())
        extra = ["Register", "Benchmark"] if self.with_register else []
        names = ["Cover", "Summary", "Article 9", "Categories", *(["Italy"] if self.italy else []), *extra,
                 "Obligations", "Readiness", "Job Evaluation", "Payroll", "Settings", "Reconciliation"]
        wb.active.title = names[0]
        for n in names[1:]:
            wb.create_sheet(n)
        # Inputs first, so the output sheets can point at them.
        self.settings(wb["Settings"])
        self.job_evaluation(wb["Job Evaluation"])
        self.payroll(wb["Payroll"])
        self.article9(wb["Article 9"])
        self.categories(wb["Categories"])
        if self.italy:
            self.italy_sheet(wb["Italy"])
        self.obligations(wb["Obligations"])
        if self.with_register:
            self.register_sheet(wb["Register"])
            self.benchmark_sheet(wb["Benchmark"])
        self.readiness(wb["Readiness"])
        self.summary(wb["Summary"])
        self.reconciliation(wb["Reconciliation"])
        self.cover(wb["Cover"], names)

        for ws in wb.worksheets:
            ws.sheet_view.showGridLines = False
            ws.page_setup.orientation = "landscape"
            ws.page_setup.fitToWidth = 1
            ws.page_setup.fitToHeight = 0
            ws.sheet_properties.pageSetUpPr.fitToPage = True
        wb.calculation.fullCalcOnLoad = True
        stamp = datetime(2026, 1, 1)
        wb.properties.creator = "Domenico Perroni"
        wb.properties.title = "Pay Transparency Readiness Model"
        wb.properties.created = stamp
        wb.properties.modified = stamp
        path.parent.mkdir(parents=True, exist_ok=True)
        wb.save(path)
        normalise(path)

    def settings(self, ws) -> None:
        title(ws, "Settings", "Every assumption the model uses. Blue cells can be changed; "
                               "the yellow ones move the results most.")
        widths(ws, {"A": 3, "B": 46, "C": 16, "D": 22, "E": 16, "F": 70})
        r = 4
        put(ws, f"B{r}", "General", bold=True, size=11)
        rows = [
            ("snapshot", "Snapshot date (population: workers active on this date)", SNAPSHOT, DATE, False,
             "Dry run on annualised pay of workers active at the snapshot. The statutory report covers pay in the previous calendar year."),
            ("assessment", "Date of this assessment and of the legal status notes", ASSESSMENT_DATE, DATE, False, ""),
            ("weeks", "Weeks per year (annual hours = weekly hours x weeks)", WEEKS_PER_YEAR, "0", True,
             "Hourly pay = annual pay / annual contractual hours."),
            ("ft_hours", "Contractual full-time week, hours (all entities)", FULL_TIME_WEEKLY_HOURS, "0", False,
             "Synthetic assumption used when the extract was built; weekly hours per worker are in Payroll."),
            ("threshold", "Joint pay assessment threshold (Article 10(1)(a))", JPA_THRESHOLD, PCT, True,
             "A difference of at least 5% in any category, in either direction, on hourly or annual pay."),
            ("months", "Months to justify or remedy after submission (Article 10(1)(c))", REMEDY_MONTHS, "0", False, ""),
            ("min_cell", "Fewest workers of one sex before a category average is shared widely", MIN_CELL, "0", True,
             "Article 12(3) lets Member States restrict disclosure that would reveal an identifiable worker's pay. The Directive sets no number; 5 is this kit's choice."),
        ]
        r = 5
        for key, label, value, fmt, key_assumption, note in rows:
            put(ws, f"B{r}", label)
            put(ws, f"C{r}", value, color=BLUE, fmt=fmt, fill=YELLOW if key_assumption else None)
            put(ws, f"F{r}", note, color=MUTED, italic=True, wrap=True)
            self.refs[key] = f"Settings!$C${r}"
            r += 1

        r += 1
        put(ws, f"B{r}", "Job evaluation weights (Article 4(4) criteria), points per score point", bold=True, size=11)
        r += 1
        first = r
        for f in FACTORS:
            put(ws, f"B{r}", f.replace("_", " ").capitalize())
            put(ws, f"C{r}", FACTOR_WEIGHTS[f], color=BLUE, fmt="0", fill=YELLOW)
            self.refs[f"weight_{f}"] = f"Settings!$C${r}"
            r += 1
        put(ws, f"B{r}", "Total (must be 100)", bold=True)
        put(ws, f"C{r}", f"=SUM(C{first}:C{r - 1})", bold=True, fmt="0")
        put(ws, f"F{r}", "With scores from 1 to 5, a role scores between 100 and 500 points.", color=MUTED, italic=True)

        r += 2
        put(ws, f"B{r}", "Categories of workers: point bands (lower limit inclusive)", bold=True, size=11)
        r += 1
        header(ws, r, ["Lower limit, points", "Category"], start_col=2, height=18)
        r += 1
        first = r
        for floor, name in BANDS:
            put(ws, f"B{r}", floor, color=BLUE, fmt="0", align="left")
            put(ws, f"C{r}", name, color=BLUE)
            r += 1
        self.refs["band_floor"] = f"Settings!$B${first}:$B${r - 1}"
        self.refs["band_name"] = f"Settings!$C${first}:$C${r - 1}"

        tables = [("", "Reporting duty by size (Article 9(2)-(4)), ascending", SIZE_BANDS),
                  *((c, f"{c}: its own bands in national law, ascending", b) for c, b in NATIONAL_SIZE_BANDS.items())]
        for country, heading, bands in tables:
            r += 1
            put(ws, f"B{r}", heading, bold=True, size=11)
            r += 1
            header(ws, r, ["Minimum workers", "Band", "Frequency", "First report"], start_col=2, height=18)
            r += 1
            first = r
            for floor, label, frequency, first_report in sorted(bands):
                put(ws, f"B{r}", floor, color=BLUE, fmt="0", align="left")
                put(ws, f"C{r}", label, color=BLUE)
                put(ws, f"D{r}", frequency, color=BLUE)
                put(ws, f"E{r}", first_report if first_report else "n/a", color=BLUE, fmt=DATE)
                r += 1
            for key, letter in (("floor", "B"), ("label", "C"), ("freq", "D"), ("first", "E")):
                self.refs[f"size_{key}{country}"] = f"Settings!${letter}${first}:${letter}${r - 1}"
            if not country:
                put(ws, f"F{first}", "Member States may extend duties to employers under 100 (Article 9(5)).",
                    color=MUTED, italic=True, wrap=True)

        r += 1
        put(ws, f"B{r}", "Employers (one legal entity per Member State)", bold=True, size=11)
        r += 1
        header(ws, r, ["Code", "Entity"], start_col=2, height=18)
        r += 1
        for code, name in ENTITIES.items():
            put(ws, f"B{r}", code, color=BLUE)
            put(ws, f"C{r}", name, color=BLUE)
            r += 1

    def job_evaluation(self, ws) -> None:
        title(ws, "Job evaluation: gender-neutral scoring of every role",
              "Scores 1-5 on the four criteria of Article 4(4). Agree them with workers' representatives; "
              "roles with similar points form one category of workers, whatever the department.")
        widths(ws, {"A": 24, "B": 18, "C": 7, "D": 9, "E": 9, "F": 14, "G": 12, "H": 9, "I": 10, "J": 90})
        header(ws, 4, ["Role", "Department", "Level", "Skills", "Effort", "Responsibility",
                       "Working conditions", "Points", "Category", "Rationale"])
        weights = [self.refs[f"weight_{f}"] for f in FACTORS]
        for i, g in enumerate(self.grid.itertuples(index=False), start=5):
            put(ws, f"A{i}", g.role, color=BLUE)
            put(ws, f"B{i}", g.department, color=BLUE)
            put(ws, f"C{i}", g.job_level, color=BLUE)
            for letter, f in zip("DEFG", FACTORS, strict=True):
                put(ws, f"{letter}{i}", int(getattr(g, f)), color=BLUE, fmt="0", align="center")
            put(ws, f"H{i}", "=" + "+".join(f"{ltr}{i}*{w}" for ltr, w in zip("DEFG", weights, strict=True)), fmt="0")
            put(ws, f"I{i}", f"=INDEX({self.refs['band_name']},MATCH(H{i},{self.refs['band_floor']},1))")
            put(ws, f"J{i}", g.rationale, color=BLUE, wrap=False)
            self.check("Job evaluation", "", f"{g.role}: points", int(g.points), f"'Job Evaluation'!H{i}")
            self.check("Job evaluation", "", f"{g.role}: category", g.category, f"'Job Evaluation'!I{i}")
        last = 4 + len(self.grid)
        self.refs["je_role"] = f"'Job Evaluation'!$A$5:$A${last}"
        self.refs["je_category"] = f"'Job Evaluation'!$I$5:$I${last}"
        ws.freeze_panes = "B5"
        ws.auto_filter.ref = f"A4:J{last}"

    def payroll(self, ws) -> None:
        w = self.w
        n = len(w)
        self.last = n + 1
        derived = ["annual_hours", "components", "total_pay", "hourly_base", "hourly_components",
                   "hourly_total", "receives_components", "category", "rank_in_entity", "quartile",
                   "fixed_pay", "hourly_fixed", "rank_fixed_in_entity", "quartile_fixed", "hourly_regular"]
        names = INPUT_COLUMNS + derived
        self.payroll_cols = {name: get_column_letter(i) for i, name in enumerate(names, start=1)}
        c = self.payroll_cols
        header(ws, 1, names, height=32)
        for name in derived:
            ws[f"{c[name]}1"].fill = PatternFill("solid", fgColor="3E5C76")

        money = {"base_pay", "bonus", "commission", "shift_allowance", "car_allowance"}
        values = w[INPUT_COLUMNS].itertuples(index=False)
        blue = font(BLUE)
        black = font()
        last = self.last
        for r, row in enumerate(values, start=2):
            for name, value in zip(INPUT_COLUMNS, row, strict=True):
                cell = ws[f"{c[name]}{r}"]
                cell.value = value.item() if hasattr(value, "item") else value
                cell.font = blue
                if name in money:
                    cell.number_format = EUR
            L = {k: f"{v}{r}" for k, v in c.items()}
            formulas = {
                "annual_hours": f"={L['weekly_hours']}*{self.refs['weeks']}",
                "components": f"={L['bonus']}+{L['commission']}+{L['shift_allowance']}+{L['car_allowance']}",
                "total_pay": f"={L['base_pay']}+{L['components']}",
                "hourly_base": f"={L['base_pay']}/{L['annual_hours']}",
                "hourly_components": f"={L['components']}/{L['annual_hours']}",
                "hourly_total": f"={L['total_pay']}/{L['annual_hours']}",
                "receives_components": f"=IF({L['components']}>0,1,0)",
                "category": f"=INDEX({self.refs['je_category']},MATCH({L['role']},{self.refs['je_role']},0))",
                # Rank within the employer by hourly pay, ties broken by row order. SUMPRODUCT
                # compares the numbers themselves; a COUNTIFS "<"&value criterion would round
                # the value to 15 digits first and miscount it against itself.
                "rank_in_entity": (f"=SUMPRODUCT((${c['country']}$2:${c['country']}${last}={L['country']})"
                                   f"*(${c['hourly_total']}$2:${c['hourly_total']}${last}<{L['hourly_total']}))"
                                   f"+SUMPRODUCT((${c['country']}$2:{L['country']}={L['country']})"
                                   f"*(${c['hourly_total']}$2:{L['hourly_total']}={L['hourly_total']}))"),
                "quartile": (f"=MIN(4,INT(({L['rank_in_entity']}-1)*4"
                             f"/COUNTIF(${c['country']}$2:${c['country']}${last},{L['country']}))+1)"),
                # Italy's "livello retributivo": base pay plus the components paid by a general rule
                "fixed_pay": "=" + "+".join([L["base_pay"], *(L[x] for x in FIXED_COMPONENTS)]),
                "hourly_fixed": f"={L['fixed_pay']}/{L['annual_hours']}",
                "rank_fixed_in_entity": (f"=SUMPRODUCT((${c['country']}$2:${c['country']}${last}={L['country']})"
                                         f"*(${c['hourly_fixed']}$2:${c['hourly_fixed']}${last}<{L['hourly_fixed']}))"
                                         f"+SUMPRODUCT((${c['country']}$2:{L['country']}={L['country']})"
                                         f"*(${c['hourly_fixed']}$2:{L['hourly_fixed']}={L['hourly_fixed']}))"),
                "quartile_fixed": (f"=MIN(4,INT(({L['rank_fixed_in_entity']}-1)*4"
                                   f"/COUNTIF(${c['country']}$2:${c['country']}${last},{L['country']}))+1)"),
                # Regular pay, as Eurostat counts it: everything but the annual bonus (Benchmark sheet)
                "hourly_regular": f"=({L['total_pay']}-{L['bonus']})/{L['annual_hours']}",
            }
            fmts = {"annual_hours": COUNT, "components": EUR, "total_pay": EUR, "hourly_base": EUR_H,
                    "hourly_components": EUR_H, "hourly_total": EUR_H, "fixed_pay": EUR, "hourly_fixed": EUR_H,
                    "hourly_regular": EUR_H}
            for name, formula in formulas.items():
                cell = ws[f"{c[name]}{r}"]
                cell.value = formula
                cell.font = black
                if name in fmts:
                    cell.number_format = fmts[name]
        for letter in c.values():
            ws.column_dimensions[letter].width = 13
        for name in ("entity", "department", "role"):
            ws.column_dimensions[c[name]].width = 20
        ws.freeze_panes = "B2"
        ws.auto_filter.ref = f"A1:{get_column_letter(len(names))}{last}"

    def article9(self, ws) -> None:
        c = self.col
        codes = self.countries
        cols = {code: get_column_letter(3 + i) for i, code in enumerate(codes)}
        cols["Group"] = get_column_letter(3 + len(codes))
        title(ws, "Article 9(1) reporting items, per employer",
              "Gaps are men's pay level minus women's, as a share of men's (Article 3(1)(c)). "
              "Positive means women are paid less. The group column is a management view, not a statutory item.")
        widths(ws, {"A": 3, "B": 60, "C": 13, "D": 13, "E": 13, "F": 13, "G": 13, "H": 70})
        header(ws, 4, ["", "Reporting item", *codes, "Group", "How it is calculated"])
        for code in codes:
            put(ws, f"{cols[code]}5", f"=INDEX(Settings!$C$1:$C$200,MATCH(\"{code}\",Settings!$B$1:$B$200,0))",
                color=GREEN, italic=True)
        put(ws, "B5", "Employer", italic=True, color=MUTED)

        # Workings first (rows 30+), so the reporting items can refer to them.
        work = {}
        header(ws, 29, ["", "Workings", *codes, "Group", ""], height=18)
        r = 30
        specs = [
            ("women", "Women", "count"), ("men", "Men", "count"), ("workers", "Workers", "count"),
            ("mh_f", "Mean hourly pay, women", "avg", "hourly_total", "F", False),
            ("mh_m", "Mean hourly pay, men", "avg", "hourly_total", "M", False),
            ("ma_f", "Mean annual pay, women", "avg", "total_pay", "F", False),
            ("ma_m", "Mean annual pay, men", "avg", "total_pay", "M", False),
            ("dh_f", "Median hourly pay, women", "med", "hourly_total", "F", False),
            ("dh_m", "Median hourly pay, men", "med", "hourly_total", "M", False),
            ("da_f", "Median annual pay, women", "med", "total_pay", "F", False),
            ("da_m", "Median annual pay, men", "med", "total_pay", "M", False),
            ("rc_f", "Women receiving complementary or variable components", "recv", "F"),
            ("rc_m", "Men receiving complementary or variable components", "recv", "M"),
            ("mc_f", "Mean components among recipients, women", "avg", "components", "F", True),
            ("mc_m", "Mean components among recipients, men", "avg", "components", "M", True),
            ("dc_f", "Median components among recipients, women", "med", "components", "F", True),
            ("dc_m", "Median components among recipients, men", "med", "components", "M", True),
            ("mb_f", "Mean hourly base pay, women", "avg", "hourly_base", "F", False),
            ("mb_m", "Mean hourly base pay, men", "avg", "hourly_base", "M", False),
        ]
        for q in (1, 2, 3, 4):
            specs.append((f"q{q}_n", f"Workers in quartile pay band {q}", "q", q, None))
            specs.append((f"q{q}_f", f"Women in quartile pay band {q}", "q", q, "F"))
        for spec in specs:
            key, label, kind = spec[:3]
            work[key] = r
            put(ws, f"B{r}", label)
            for code, L in cols.items():
                group = code == "Group"
                ctry = "" if group else f"{c('country')},{L}$4,"
                cond = "" if group else f"({c('country')}={L}$4)*"
                ref = f"{L}{r}"
                if kind == "count":
                    if key == "workers":
                        f = f"=COUNTA({c('worker_id')})" if group else f"=COUNTIF({c('country')},{L}$4)"
                    else:
                        sex = "F" if key == "women" else "M"
                        f = f'=COUNTIFS({ctry}{c("gender")},"{sex}")'
                    put(ws, ref, f, fmt=COUNT)
                elif kind == "avg":
                    _, _, _, field, sex, recipients = spec
                    extra = f",{c('receives_components')},1" if recipients else ""
                    fmt = EUR_H if field.startswith("hourly") else EUR
                    put(ws, ref, f'=IFERROR(AVERAGEIFS({c(field)},{ctry}{c("gender")},"{sex}"{extra}),"")', fmt=fmt)
                elif kind == "med":
                    _, _, _, field, sex, recipients = spec
                    extra = f"*({c('receives_components')}=1)" if recipients else ""
                    fmt = EUR_H if field.startswith("hourly") else EUR
                    array(ws, ref, f'=IFERROR(MEDIAN(IF({cond}({c("gender")}="{sex}"){extra},{c(field)})),"")', fmt)
                elif kind == "recv":
                    sex = spec[3]
                    put(ws, ref, f'=COUNTIFS({ctry}{c("gender")},"{sex}",{c("receives_components")},1)', fmt=COUNT)
                elif kind == "q":
                    q, sex = spec[3], spec[4]
                    sexpart = f',{c("gender")},"{sex}"' if sex else ""
                    put(ws, ref, f"=COUNTIFS({ctry}{c('quartile')},{q}{sexpart})", fmt=COUNT)
            r += 1
        self.work_rows = work

        # Reporting items
        W = work
        definitions = {
            "workers": "Head count at the snapshot, used for the size band.",
            "a_mean_gap_hourly": "Mean gross hourly pay, base plus all components.",
            "a_mean_gap_annual": "Mean gross annual pay, base plus all components.",
            "b_mean_gap_components": "Mean annual bonus, commission and allowances, among workers who receive any.",
            "c_median_gap_hourly": "Median gross hourly pay.",
            "c_median_gap_annual": "Median gross annual pay.",
            "d_median_gap_components": "Median annual components, among workers who receive any.",
            "e_share_women_receiving": "Share of women with any complementary or variable component.",
            "f_q1_share_women": "Four equal groups by hourly pay within the employer (Article 3(1)(f)).",
            "base_mean_gap_hourly": "Not a reporting item: reconciles with the 15.4% base-pay gap in hr-people-analytics.",
        }
        formulas = {
            "workers": lambda L: f"={L}{W['workers']}",
            "women": lambda L: f"={L}{W['women']}",
            "men": lambda L: f"={L}{W['men']}",
            "a_mean_gap_hourly": lambda L: f'=IFERROR(({L}{W["mh_m"]}-{L}{W["mh_f"]})/{L}{W["mh_m"]},"")',
            "a_mean_gap_annual": lambda L: f'=IFERROR(({L}{W["ma_m"]}-{L}{W["ma_f"]})/{L}{W["ma_m"]},"")',
            "b_mean_gap_components": lambda L: f'=IFERROR(({L}{W["mc_m"]}-{L}{W["mc_f"]})/{L}{W["mc_m"]},"")',
            "c_median_gap_hourly": lambda L: f'=IFERROR(({L}{W["dh_m"]}-{L}{W["dh_f"]})/{L}{W["dh_m"]},"")',
            "c_median_gap_annual": lambda L: f'=IFERROR(({L}{W["da_m"]}-{L}{W["da_f"]})/{L}{W["da_m"]},"")',
            "d_median_gap_components": lambda L: f'=IFERROR(({L}{W["dc_m"]}-{L}{W["dc_f"]})/{L}{W["dc_m"]},"")',
            "e_share_women_receiving": lambda L: f'=IFERROR({L}{W["rc_f"]}/{L}{W["women"]},"")',
            "e_share_men_receiving": lambda L: f'=IFERROR({L}{W["rc_m"]}/{L}{W["men"]},"")',
            "base_mean_gap_hourly": lambda L: f'=IFERROR(({L}{W["mb_m"]}-{L}{W["mb_f"]})/{L}{W["mb_m"]},"")',
        }
        for q in (1, 2, 3, 4):
            formulas[f"f_q{q}_share_women"] = lambda L, q=q: f'=IFERROR({L}{W[f"q{q}_f"]}/{L}{W[f"q{q}_n"]},"")'
            formulas[f"f_q{q}_share_men"] = (
                lambda L, q=q: f'=IFERROR(({L}{W[f"q{q}_n"]}-{L}{W[f"q{q}_f"]})/{L}{W[f"q{q}_n"]},"")')

        python = article9.by_entity(self.w, codes)
        r = 6
        self.item_rows = {}
        for key, label, kind in article9.ITEMS:
            self.item_rows[key] = r
            is_context = key.startswith("base_")
            put(ws, f"B{r}", label, italic=is_context, color=MUTED if is_context else INK)
            for code, L in cols.items():
                put(ws, f"{L}{r}", formulas[key](L), fmt=COUNT if kind == "count" else PCT,
                    bold=key.startswith(("a_", "c_")))
                self.check("Article 9", code, label, python.loc[key, code], f"'Article 9'!{L}{r}")
            put(ws, f"H{r}", definitions.get(key, ""), color=MUTED, italic=True)
            if r % 2 == 0:
                for L in ["B", *cols.values()]:
                    ws[f"{L}{r}"].fill = BAND_FILL
            r += 1
        for code, L in cols.items():
            for q in (1, 2, 3, 4):
                self.check("Article 9 workings", code, f"Workers in quartile pay band {q}",
                           python.loc[f"f_q{q}_workers", code], f"'Article 9'!{L}{W[f'q{q}_n']}")
        ws.freeze_panes = "C6"
        self.cols9 = cols

    def categories(self, ws) -> None:
        c = self.col
        title(ws, "Article 9(1)(g) by category of workers, and the Article 10 screen",
              "A category at or above the threshold on hourly or annual pay needs an objective, gender-neutral "
              "justification, or a remedy within six months of the report. Otherwise a joint pay assessment follows.")
        heads = ["Employer", "Category", "Women", "Men",
                 "Hourly base, women", "Hourly base, men", "Gap: base",
                 "Hourly components, women", "Hourly components, men", "Gap: components",
                 "Hourly pay, women", "Hourly pay, men", "Gap: hourly pay",
                 "Annual pay, women", "Annual pay, men", "Gap: annual pay",
                 "Fewer than the minimum of one sex", "Screen result",
                 "Justification (objective, gender-neutral)", "Remedied within six months?",
                 "Article 10 outcome", "Cost to close the hourly gap, upper bound (€ a year)", "Remediation assessment"]
        header(ws, 4, heads, height=58)
        widths(ws, {get_column_letter(i): w for i, w in enumerate(
            [10, 10, 8, 8, 10, 10, 9, 11, 11, 11, 10, 10, 10, 11, 11, 10, 12, 20, 34, 13, 30, 16, 62], start=1)})
        python = article10.screen(self.w, self.countries, [b for _, b in BANDS]).set_index(["country", "category"])
        thr, mincell = self.refs["threshold"], self.refs["min_cell"]
        r = 5
        crit = lambda r_, sex: f'{c("country")},$A{r_},{c("category")},$B{r_},{c("gender")},"{sex}"'
        dv = DataValidation(type="list", formula1='"Yes,No"', allow_blank=True)
        ws.add_data_validation(dv)
        first = r
        self.cat_rows = {}
        for code in self.countries:
            for _, cat in BANDS:
                self.cat_rows[(code, cat)] = r
                put(ws, f"A{r}", code, color=BLUE)
                put(ws, f"B{r}", cat, color=BLUE)
                put(ws, f"C{r}", f"=COUNTIFS({crit(r, 'F')})", fmt=COUNT)
                put(ws, f"D{r}", f"=COUNTIFS({crit(r, 'M')})", fmt=COUNT)
                pairs = [("E", "F", "G", "hourly_base", EUR_H), ("H", "I", "J", "hourly_components", EUR_H),
                         ("K", "L", "M", "hourly_total", EUR_H), ("N", "O", "P", "total_pay", EUR)]
                for fcol, mcol, gcol, field, fmt in pairs:
                    put(ws, f"{fcol}{r}", f'=IFERROR(AVERAGEIFS({c(field)},{crit(r, "F")}),"")', fmt=fmt)
                    put(ws, f"{mcol}{r}", f'=IFERROR(AVERAGEIFS({c(field)},{crit(r, "M")}),"")', fmt=fmt)
                    put(ws, f"{gcol}{r}", f'=IFERROR(({mcol}{r}-{fcol}{r})/{mcol}{r},"")', fmt=PCT, bold=field == "hourly_total")
                put(ws, f"Q{r}", f'=IF(MIN(C{r},D{r})<{mincell},"Yes","No")')
                put(ws, f"R{r}", (f'=IF(C{r}+D{r}=0,"No workers",IF(OR(C{r}=0,D{r}=0),"{article10.STATUS_ONE_SEX}",'
                                  f'IF(OR(ABS(M{r})>={thr},ABS(P{r})>={thr}),"{article10.STATUS_FLAG}","{article10.STATUS_OK}")))'))
                put(ws, f"S{r}", None, color=BLUE)
                put(ws, f"T{r}", None, color=BLUE)
                dv.add(f"T{r}")
                put(ws, f"U{r}", (f'=IF(R{r}<>"{article10.STATUS_FLAG}","Not required",IF(LEN(S{r})>0,'
                                  f'"Record the justification and share it",IF(T{r}="Yes","Remedied",'
                                  f'"Joint pay assessment unless remedied in time")))'), wrap=True)
                put(ws, f"V{r}", (f'=IF(AND(Q{r}="Yes",R{r}="{article10.STATUS_FLAG}"),0,IF(R{r}="{article10.STATUS_FLAG}",'
                                  f'IF(ABS(M{r})>={thr},IF(M{r}>0,(L{r}-K{r})*SUMIFS({c("annual_hours")},{crit(r, "F")}),'
                                  f'(K{r}-L{r})*SUMIFS({c("annual_hours")},{crit(r, "M")})),0),0))'), fmt=EUR)
                put(ws, f"W{r}", (f'=IF(AND(Q{r}="Yes",R{r}="{article10.STATUS_FLAG}"),"Withheld: small cell",'
                                  f'IF(R{r}="{article10.STATUS_FLAG}",IF(ABS(M{r})>={thr},'
                                  f'"Estimated upper bound from hourly gap",'
                                  f'"Not estimated: annual-only gap requires review of hours and pay composition"),'
                                  f'IF(R{r}="{article10.STATUS_ONE_SEX}","Not applicable: one sex only","Not required: below threshold")))'), wrap=True)
                if (code, cat) in python.index:
                    p = python.loc[(code, cat)]
                    label = f"{cat}"
                    for item, col_ in [("women", "C"), ("men", "D"), ("gap_base", "G"), ("gap_components", "J"),
                                       ("gap_hourly", "M"), ("gap_annual", "P"), ("status", "R"),
                                       ("remedy_cost", "V"), ("remedy_cost_status", "W")]:
                        value = p[item]
                        if item == "remedy_cost" and p["small_cell"]:
                            value = 0.0
                        if item == "remedy_cost_status" and p["small_cell"] and p["status"] == article10.STATUS_FLAG:
                            value = "Withheld: small cell"
                        self.check("Categories", code, f"{label}: {item.replace('_', ' ')}",
                                   value.item() if hasattr(value, "item") else value, f"Categories!{col_}{r}")
                    self.check("Categories", code, f"{label}: small cell",
                               "Yes" if p["small_cell"] else "No", f"Categories!Q{r}")
                r += 1
        last = r - 1
        self.cat_range = (first, last)
        status_colours(ws, f"R{first}:R{last}")
        ws.conditional_formatting.add(f"Q{first}:Q{last}", CellIsRule(
            operator="equal", formula=['"Yes"'], fill=PatternFill("solid", fgColor=STATUS_FILLS["Partial"])))
        r += 1
        put(ws, f"B{r}", "Total", bold=True)
        put(ws, f"R{r}", f'=COUNTIF(R{first}:R{last},"{article10.STATUS_FLAG}")&" to justify or remedy"', bold=True)
        put(ws, f"V{r}", f"=SUM(V{first}:V{last})", bold=True, fmt=EUR)
        public_cost = python.loc[python["small_cell"] == 0, "remedy_cost"]
        self.check("Categories", "", "Priced hourly-gap remediation, upper bound",
                   float(public_cost.sum()), f"Categories!V{r}")
        annual_only_count = int(((python["remedy_basis"] == "annual_only") & (python["small_cell"] == 0)).sum())
        small_flag_count = int(((python["small_cell"] == 1) & (python["status"] == article10.STATUS_FLAG)).sum())
        put(ws, f"W{r}", f'{annual_only_count} annual-only flags require review; {small_flag_count} small-cell flags withheld', color=MUTED, italic=True)
        r += 2
        notes = [
            "Components per hour = bonus, commission and allowances divided by annual contractual hours, averaged over all workers in the category.",
            "The cost column lifts the lower-paid sex's average hourly pay to the other's, for all their hours. It is a ceiling: any justified part of a gap reduces it.",
            "Where one sex has fewer workers than the minimum in Settings, share the figures only with workers' representatives, the labour inspectorate or the equality body (Article 12(3)).",
        ]
        for note in notes:
            put(ws, f"A{r}", note, color=MUTED, italic=True)
            r += 1
        ws.freeze_panes = "C5"
        ws.auto_filter.ref = f"A4:W{last}"

    def italy_sheet(self, ws) -> None:
        """Items (a), (c), (f) and the Article 10 screen again on Italy's narrower measure of pay level."""
        c = self.col
        title(ws, "Italy: the same report on livello retributivo (D.lgs. 96/2026)",
              "Italy measures the gaps of items (a) and (c), the quartile bands (f) and the 5% test on fixed and continuing "
              "pay (art. 3(1)(b), art. 9, art. 10): base pay plus the components paid by a general rule. Bonus and "
              "commission are left out. The Directive's measure is total pay.")
        widths(ws, {"A": 3, "B": 52, **{get_column_letter(i): 13 for i in range(3, 15)}, "O": 62})
        it_col, rows9 = self.cols9["IT"], self.item_rows
        ctry, sex = f'{c("country")},"IT"', lambda s: f'{c("gender")},"{s}"'
        cond = f'({c("country")}="IT")*'

        # Workings first (rows 40+), so the items can refer to them.
        work, r = {}, 40
        header(ws, r - 1, ["", "Workings, Milan entity, livello retributivo", "Value"], height=18)
        specs = [("mh", "Mean hourly", "avg", "hourly_fixed"), ("ma", "Mean annual", "avg", "fixed_pay"),
                 ("dh", "Median hourly", "med", "hourly_fixed"), ("da", "Median annual", "med", "fixed_pay")]
        for key, label, kind, field in specs:
            for s, who in (("F", "women"), ("M", "men")):
                work[f"{key}_{s}"] = r
                put(ws, f"B{r}", f"{label} livello retributivo, {who}")
                fmt = EUR_H if field.startswith("hourly") else EUR
                if kind == "avg":
                    put(ws, f"C{r}", f'=IFERROR(AVERAGEIFS({c(field)},{ctry},{sex(s)}),"")', fmt=fmt)
                else:
                    array(ws, f"C{r}", f'=IFERROR(MEDIAN(IF({cond}({c("gender")}="{s}"),{c(field)})),"")', fmt)
                r += 1
        for q in (1, 2, 3, 4):
            work[f"q{q}_n"], work[f"q{q}_f"] = r, r + 1
            put(ws, f"B{r}", f"Workers in quartile pay band {q}, on livello retributivo")
            put(ws, f"C{r}", f"=COUNTIFS({ctry},{c('quartile_fixed')},{q})", fmt=COUNT)
            put(ws, f"B{r + 1}", f"Women in quartile pay band {q}, on livello retributivo")
            put(ws, f"C{r + 1}", f"=COUNTIFS({ctry},{c('quartile_fixed')},{q},{sex('F')})", fmt=COUNT)
            r += 2
        W = work

        header(ws, 4, ["", "Reporting item, Milan entity", "Directive: total pay", "Italy: livello retributivo",
                       "Difference, points"], height=32)
        python = article9.national(self.w, self.countries)["IT"]
        items = [("a_mean_gap_hourly", f'=IFERROR((C{W["mh_M"]}-C{W["mh_F"]})/C{W["mh_M"]},"")'),
                 ("a_mean_gap_annual", f'=IFERROR((C{W["ma_M"]}-C{W["ma_F"]})/C{W["ma_M"]},"")'),
                 ("c_median_gap_hourly", f'=IFERROR((C{W["dh_M"]}-C{W["dh_F"]})/C{W["dh_M"]},"")'),
                 ("c_median_gap_annual", f'=IFERROR((C{W["da_M"]}-C{W["da_F"]})/C{W["da_M"]},"")'),
                 *[(f"f_q{q}_share_women", f'=IFERROR(C{W[f"q{q}_f"]}/C{W[f"q{q}_n"]},"")') for q in (1, 2, 3, 4)]]
        labels = {k: label for k, label, _ in article9.ITEMS}
        r = 5
        self.italy_rows = {}
        for key, formula in items:
            self.italy_rows[key] = r
            put(ws, f"B{r}", labels[key], bold=key.startswith(("a_", "c_")))
            put(ws, f"C{r}", f"='Article 9'!{it_col}{rows9[key]}", color=GREEN, fmt=PCT)
            put(ws, f"D{r}", formula, fmt=PCT, bold=key.startswith(("a_", "c_")))
            put(ws, f"E{r}", f'=IFERROR((D{r}-C{r})*100,"")', fmt='+0.0;-0.0;0.0')
            self.check("Italy", "IT", f"{labels[key]}, livello retributivo", python[key], f"Italy!D{r}")
            r += 1
        put(ws, f"B{r}", "Items (b), (d) and (e) are on the components alone, so they are the same under both measures.",
            color=MUTED, italic=True)

        r += 3
        put(ws, f"B{r - 1}", "Article 10 screen on livello retributivo, Milan entity", bold=True, size=11)
        header(ws, r, ["", "Category", "Women", "Men", "Hourly, women", "Hourly, men", "Gap: hourly",
                       "Annual, women", "Annual, men", "Gap: annual", "Fewer than the minimum of one sex",
                       "Screen on livello retributivo", "Screen on total pay (Categories)",
                       "Cost to close the hourly gap, upper bound (€ a year)", "Remediation assessment"], height=58)
        r += 1
        screen = article10.national_screen(self.w, ["IT"], [b for _, b in BANDS]).set_index("category")
        thr, mincell = self.refs["threshold"], self.refs["min_cell"]
        crit = lambda r_, s: f'{ctry},{c("category")},$B{r_},{sex(s)}'
        first = r
        for _, cat in BANDS:
            put(ws, f"B{r}", cat, color=BLUE)
            put(ws, f"C{r}", f"=COUNTIFS({crit(r, 'F')})", fmt=COUNT)
            put(ws, f"D{r}", f"=COUNTIFS({crit(r, 'M')})", fmt=COUNT)
            for fcol, mcol, gcol, field, fmt in (("E", "F", "G", "hourly_fixed", EUR_H), ("H", "I", "J", "fixed_pay", EUR)):
                put(ws, f"{fcol}{r}", f'=IFERROR(AVERAGEIFS({c(field)},{crit(r, "F")}),"")', fmt=fmt)
                put(ws, f"{mcol}{r}", f'=IFERROR(AVERAGEIFS({c(field)},{crit(r, "M")}),"")', fmt=fmt)
                put(ws, f"{gcol}{r}", f'=IFERROR(({mcol}{r}-{fcol}{r})/{mcol}{r},"")', fmt=PCT, bold=gcol == "G")
            put(ws, f"K{r}", f'=IF(MIN(C{r},D{r})<{mincell},"Yes","No")')
            put(ws, f"L{r}", (f'=IF(C{r}+D{r}=0,"No workers",IF(OR(C{r}=0,D{r}=0),"{article10.STATUS_ONE_SEX}",'
                              f'IF(OR(ABS(G{r})>={thr},ABS(J{r})>={thr}),"{article10.STATUS_FLAG}","{article10.STATUS_OK}")))'))
            put(ws, f"M{r}", f"=Categories!R{self.cat_rows[('IT', cat)]}", color=GREEN)
            put(ws, f"N{r}", (f'=IF(AND(K{r}="Yes",L{r}="{article10.STATUS_FLAG}"),0,IF(L{r}="{article10.STATUS_FLAG}",'
                              f'IF(ABS(G{r})>={thr},IF(G{r}>0,(F{r}-E{r})*SUMIFS({c("annual_hours")},{crit(r, "F")}),'
                              f'(E{r}-F{r})*SUMIFS({c("annual_hours")},{crit(r, "M")})),0),0))'), fmt=EUR)
            put(ws, f"O{r}", (f'=IF(AND(K{r}="Yes",L{r}="{article10.STATUS_FLAG}"),"Withheld: small cell",'
                              f'IF(L{r}="{article10.STATUS_FLAG}",IF(ABS(G{r})>={thr},'
                              f'"Estimated upper bound from hourly gap",'
                              f'"Not estimated: annual-only gap requires review of hours and pay composition"),'
                              f'IF(L{r}="{article10.STATUS_ONE_SEX}","Not applicable: one sex only","Not required: below threshold")))'), wrap=True)
            if cat in screen.index:
                p_ = screen.loc[cat]
                for item, col_ in [("women", "C"), ("men", "D"), ("gap_hourly", "G"), ("gap_annual", "J"),
                                   ("status", "L"), ("remedy_cost", "N"), ("remedy_cost_status", "O")]:
                    v = p_[item]
                    if item == "remedy_cost" and p_["small_cell"]:
                        v = 0.0
                    if item == "remedy_cost_status" and p_["small_cell"] and p_["status"] == article10.STATUS_FLAG:
                        v = "Withheld: small cell"
                    self.check("Italy", "IT", f"{cat}: {item.replace('_', ' ')}, livello retributivo",
                               v.item() if hasattr(v, "item") else v, f"Italy!{col_}{r}")
            r += 1
        last = r - 1
        status_colours(ws, f"L{first}:M{last}")
        put(ws, f"B{r}", "Total", bold=True)
        put(ws, f"L{r}", f'=COUNTIF(L{first}:L{last},"{article10.STATUS_FLAG}")&" to justify or remedy"', bold=True)
        put(ws, f"N{r}", f"=SUM(N{first}:N{last})", bold=True, fmt=EUR)
        annual_only_count = int(((screen["remedy_basis"] == "annual_only") & (screen["small_cell"] == 0)).sum())
        small_flag_count = int(((screen["small_cell"] == 1) & (screen["status"] == article10.STATUS_FLAG)).sum())
        put(ws, f"O{r}", f'{annual_only_count} annual-only flags require review; {small_flag_count} small-cell flags withheld', color=MUTED, italic=True)
        public_cost = screen.loc[screen["small_cell"] == 0, "remedy_cost"]
        self.check("Italy", "IT", "Total priced hourly-gap remediation, livello retributivo", float(public_cost.sum()), f"Italy!N{r}")
        self.italy_total = f"Italy!N{r}"
        r += 2
        for note in [
            "Fixed and continuing pay here = base pay + " + " + ".join(x.replace("_", " ") for x in FIXED_COMPONENTS)
            + ": both are paid by a general rule (role, level, shift pattern), not on a personal or discretionary basis.",
            "Whether an individual superminimo or a role allowance counts as fixed is the open question of the decree; "
            "the ministerial decrees on the data to collect (art. 9(4)(b)) are the likelier place for an answer.",
            "The Directive is the floor: keep both measures on file until the Commission's conformity check settles the definition.",
        ]:
            put(ws, f"B{r}", note, color=MUTED, italic=True)
            r += 1
        ws.freeze_panes = "C5"

    def obligations(self, ws) -> None:
        c = self.col
        title(ws, "What each employer owes, and when",
              f"Legal status as checked on {ASSESSMENT_DATE:%d %B %Y}. Items marked [to verify] need the final national text.")
        heads = ["Code", "Employer", "Workers", "Size band", "Reporting frequency", "First report due",
                 "Remedy deadline if a category is flagged", "Transposition", "National instrument",
                 "National reporting rules", "Notes", "Sources", "Checked on"]
        header(ws, 4, heads, height=44)
        widths(ws, {"A": 7, "B": 16, "C": 9, "D": 14, "E": 18, "F": 13, "G": 16, "H": 16, "I": 42,
                    "J": 42, "K": 60, "L": 44, "M": 12})
        status = obligations.transposition().set_index("country")
        python = obligations.by_entity(self.w).set_index("country")
        self.obl_rows = {}
        for r, code in enumerate(self.countries, start=5):
            self.obl_rows[code] = r
            put(ws, f"A{r}", code, color=BLUE)
            put(ws, f"B{r}", ENTITIES[code], color=BLUE)
            put(ws, f"C{r}", f"=COUNTIF({c('country')},A{r})", fmt=COUNT)
            own = code if code in NATIONAL_SIZE_BANDS else ""
            match = f"MATCH(C{r},{self.refs[f'size_floor{own}']},1)"
            put(ws, f"D{r}", f"=INDEX({self.refs[f'size_label{own}']},{match})")
            put(ws, f"E{r}", f"=INDEX({self.refs[f'size_freq{own}']},{match})")
            put(ws, f"F{r}", f"=INDEX({self.refs[f'size_first{own}']},{match})", fmt=DATE, bold=True)
            put(ws, f"G{r}", f'=IFERROR(EDATE(F{r},{self.refs["months"]}),"n/a")', fmt=DATE)
            s = status.loc[code]
            put(ws, f"H{r}", s["status"], color=BLUE, bold=True)
            for col_, field in zip("IJKL", ["instrument", "reporting", "notes", "sources"], strict=True):
                put(ws, f"{col_}{r}", s[field], color=BLUE, wrap=True)
            put(ws, f"M{r}", s["checked_on"], color=BLUE)
            ws.row_dimensions[r].height = 92
            p = python.loc[code]
            self.check("Obligations", code, "workers", int(p["workers"]), f"Obligations!C{r}")
            self.check("Obligations", code, "size band", p["size_band"], f"Obligations!D{r}")
        for text, colour in {"Transposed": "D5ECDC", "Partly transposed": "FBE8B5",
                             "Draft": "FBE8B5", "Not transposed": "F5C6C2"}.items():
            ws.conditional_formatting.add(f"H5:H{4 + len(self.countries)}", CellIsRule(operator="equal", formula=[f'"{text}"'],
                                                              fill=PatternFill("solid", fgColor=colour)))
        put(ws, "A11", "Not legal advice. The national act, and any ministry guidance on method, decide how the "
                       "report is finally computed and filed.", color=MUTED, italic=True)

    def readiness(self, ws) -> None:
        title(ws, "Readiness: what has to be in place, and how far along it is",
              "Statuses are illustrative for the demonstration organisation. Change them with the drop-down.")
        widths(ws, {"A": 6, "B": 16, "C": 62, "D": 44, "E": 11, "F": 18, "G": 52})
        items = obligations.readiness()
        first, last = 8, 7 + len(items)
        put(ws, "B4", "Ready", bold=True)
        put(ws, "B5", "Partial", bold=True)
        put(ws, "B6", "Gap", bold=True)
        for i, s in enumerate(["Ready", "Partial", "Gap"]):
            put(ws, f"C{4 + i}", f'=COUNTIF($E${first}:$E${last},"{s}")', fmt="0", align="left")
            self.refs[f"ready_{s}"] = f"Readiness!$C${4 + i}"
        status_colours(ws, "B4:B6")
        header(ws, 7, ["Ref", "Article", "Requirement", "Evidence expected", "Status", "Owner", "Note"])
        dv = DataValidation(type="list", formula1='"Ready,Partial,Gap"', allow_blank=False)
        ws.add_data_validation(dv)
        for r, it in enumerate(items.itertuples(index=False), start=first):
            for col_, value in zip("ABCDEFG", [it.ref, it.article, it.requirement, it.evidence, it.status,
                                               it.owner, it.note], strict=True):
                put(ws, f"{col_}{r}", value, color=BLUE, wrap=True)
            dv.add(f"E{r}")
            ws.row_dimensions[r].height = 44
        status_colours(ws, f"E{first}:E{last}")
        counts = items["status"].value_counts()
        for i, s in enumerate(["Ready", "Partial", "Gap"]):
            self.check("Readiness", "", f"{s} count", int(counts.get(s, 0)), f"Readiness!C{4 + i}")
        ws.freeze_panes = "C8"

    def summary(self, ws) -> None:
        title(ws, "Pay transparency readiness: summary",
              f"Dry run on synthetic data for workers active on {SNAPSHOT:%d %B %Y}. Not a statutory submission.")
        widths(ws, {"A": 3, "B": 50, "C": 14, "D": 14, "E": 14, "F": 14, "G": 14})
        codes = self.countries
        header(ws, 4, ["", "Measure", *codes, "Group"])
        cols = self.cols9
        put(ws, "B5", "Employer", italic=True, color=MUTED)
        for code in codes:
            put(ws, f"{cols[code]}5", f"='Article 9'!{cols[code]}5", color=GREEN, italic=True)
        first_cat, last_cat = self.cat_range
        rows = [
            ("Workers", "workers", COUNT),
            ("Gender pay gap, mean hourly pay", "a_mean_gap_hourly", PCT),
            ("Median gender pay gap, hourly pay", "c_median_gap_hourly", PCT),
            ("Gap in complementary or variable components, mean", "b_mean_gap_components", PCT),
            ("Women in the highest quartile pay band", "f_q4_share_women", PCT),
        ]
        r = 6
        for label, key, fmt in rows:
            put(ws, f"B{r}", label, bold=key.startswith("a_"))
            for L in cols.values():
                put(ws, f"{L}{r}", f"='Article 9'!{L}{self.item_rows[key]}", color=GREEN, fmt=fmt,
                    bold=key.startswith("a_"))
            r += 1
        self.summary_gap_rows = (7, 8)
        if self.italy:
            put(ws, f"B{r}", "Italy: gender pay gap on livello retributivo, mean hourly (D.lgs. 96/2026)", bold=True)
            put(ws, f"{cols['IT']}{r}", f"=Italy!D{self.italy_rows['a_mean_gap_hourly']}", color=GREEN, fmt=PCT, bold=True)
            r += 1
        put(ws, f"B{r}", "First report due")
        for code in codes:
            put(ws, f"{cols[code]}{r}", f"=Obligations!F{self.obl_rows[code]}", color=GREEN, fmt=DATE)
        put(ws, f"{cols['Group']}{r}", f"=MIN({cols[codes[0]]}{r}:{cols[codes[-1]]}{r})", fmt=DATE)
        r += 1
        put(ws, f"B{r}", "Transposition status")
        for code in codes:
            put(ws, f"{cols[code]}{r}", f"=Obligations!H{self.obl_rows[code]}", color=GREEN)
        r += 1
        cat_rows = r
        put(ws, f"B{r}", "Categories to justify or remedy (5% or more)", bold=True)
        put(ws, f"B{r + 1}", "Categories with too few workers of one sex to share widely")
        put(ws, f"B{r + 2}", "Cost to close flagged hourly gaps, upper bound (€ a year)", bold=True)
        for code in codes:
            L = cols[code]
            put(ws, f"{L}{r}", (f'=COUNTIFS(Categories!$A${first_cat}:$A${last_cat},{L}$4,'
                                f'Categories!$R${first_cat}:$R${last_cat},"{article10.STATUS_FLAG}")'), bold=True)
            put(ws, f"{L}{r + 1}", (f'=COUNTIFS(Categories!$A${first_cat}:$A${last_cat},{L}$4,'
                                    f'Categories!$Q${first_cat}:$Q${last_cat},"Yes")'))
            put(ws, f"{L}{r + 2}", (f"=SUMIFS(Categories!$V${first_cat}:$V${last_cat},"
                                    f"Categories!$A${first_cat}:$A${last_cat},{L}$4)"), fmt=EUR, bold=True)
        G, a, b = cols["Group"], cols[codes[0]], cols[codes[-1]]
        for k in range(3):
            put(ws, f"{G}{r + k}", f"=SUM({a}{r + k}:{b}{r + k})", fmt=EUR if k == 2 else "0", bold=k != 1)
        python = article10.screen(self.w, codes, [b_ for _, b_ in BANDS])
        for code in codes:
            sub = python[python["country"] == code]
            self.check("Summary", code, "categories flagged", int((sub["status"] == article10.STATUS_FLAG).sum()),
                       f"Summary!{cols[code]}{r}")
        r += 4
        put(ws, f"B{r}", "Readiness checklist (Articles 4 to 12)", bold=True, size=11)
        for i, s in enumerate(["Ready", "Partial", "Gap"]):
            put(ws, f"B{r + 1 + i}", s)
            put(ws, f"C{r + 1 + i}", f"={self.refs[f'ready_{s}']}", color=GREEN, fmt="0")
        status_colours(ws, f"B{r + 1}:B{r + 3}")

        chart = BarChart()
        chart.type = "bar"
        chart.title = "Gender pay gap by employer, hourly pay"
        chart.y_axis.numFmt = "0%"
        chart.y_axis.majorGridlines = None
        data = Reference(ws, min_col=2, max_col=2 + len(codes), min_row=7, max_row=8)
        chart.add_data(data, from_rows=True, titles_from_data=True)
        chart.set_categories(Reference(ws, min_col=3, max_col=2 + len(codes), min_row=4, max_row=4))
        chart.height, chart.width = 7.5, 16
        ws.add_chart(chart, "I4")

        chart2 = BarChart()
        chart2.type = "col"
        chart2.title = "Categories to justify or remedy"
        chart2.legend = None
        chart2.y_axis.majorGridlines = None
        data = Reference(ws, min_col=2, max_col=2 + len(codes), min_row=cat_rows, max_row=cat_rows)
        chart2.add_data(data, from_rows=True, titles_from_data=True)
        chart2.set_categories(Reference(ws, min_col=3, max_col=2 + len(codes), min_row=4, max_row=4))
        chart2.height, chart2.width = 7.5, 16
        ws.add_chart(chart2, "I20")

    def register_sheet(self, ws) -> None:
        """The justification register: one row per flagged category, its figures linked to Categories."""
        title(ws, "Justification register: what each flag has to be justified with, by whom and by when",
              "Gap, status and cost link to Categories; the dates to Obligations. Driver, evidence and owner come from "
              "the pipeline's split of each gap (report section 6). Status, evidence held and decision are yours.")
        heads = ["Ref", "Employer", "Category", "Measure", "Gap", "Screen result", "Cost ceiling (€ a year)",
                 "Flag strength (95% interval)", "Stays flagged on the reference year", "Main driver", "Pay element",
                 "Evidence needed", "Owner", "Review by", "Remedy by", "Status", "Evidence held", "Decision"]
        header(ws, 4, heads, height=44)
        widths(ws, {get_column_letter(i): w for i, w in enumerate(
            [6, 8, 8, 9, 9, 16, 14, 22, 12, 18, 12, 70, 26, 12, 12, 12, 40, 30], start=1)})
        reg = register.build(self.w)
        screen = article10.screen(self.w, self.countries, [b for _, b in BANDS]).set_index(["country", "category"])
        dv = DataValidation(type="list", formula1='"Open,Justified,Remedied,Joint pay assessment"', allow_blank=True)
        ws.add_data_validation(dv)
        for r, x in enumerate(reg.itertuples(index=False), start=5):
            code = next(k for k, v in ENTITIES.items() if v == x.employer)
            cat_row, obl_row = self.cat_rows[(code, x.category)], self.obl_rows[code]
            put(ws, f"A{r}", x.ref, bold=True)
            put(ws, f"B{r}", code, color=BLUE)
            put(ws, f"C{r}", x.category, color=BLUE)
            put(ws, f"D{r}", x.measure, color=BLUE)
            put(ws, f"E{r}", f'=IF(D{r}="annual",Categories!P{cat_row},Categories!M{cat_row})', color=GREEN, fmt=PCT,
                bold=True)
            put(ws, f"F{r}", f"=Categories!R{cat_row}", color=GREEN)
            put(ws, f"G{r}", f"=Categories!V{cat_row}", color=GREEN, fmt=EUR)
            put(ws, f"H{r}", f"{x.flag_strength} ({x.interval_95})", color=BLUE)
            put(ws, f"I{r}", x.flagged_on_reference_year, color=BLUE)
            put(ws, f"J{r}", x.main_driver, color=BLUE)
            put(ws, f"K{r}", x.pay_element, color=BLUE)
            put(ws, f"L{r}", x.evidence_needed, color=BLUE, wrap=True)
            put(ws, f"M{r}", x.owner, color=BLUE, wrap=True)
            put(ws, f"N{r}", f"=EDATE(Obligations!F{obl_row},3)", fmt=DATE)
            put(ws, f"O{r}", f"=Obligations!G{obl_row}", color=GREEN, fmt=DATE)
            put(ws, f"P{r}", x.status, color=BLUE)
            dv.add(f"P{r}")
            put(ws, f"Q{r}", None, color=BLUE)
            put(ws, f"R{r}", None, color=BLUE)
            ws.row_dimensions[r].height = 64
            exact = float(screen.loc[(code, x.category), f"gap_{x.measure}"])
            self.check("Register", code, f"{x.ref} {x.category}: gap", exact, f"Register!E{r}")
            self.check("Register", code, f"{x.ref} {x.category}: cost ceiling", float(x.cost_ceiling_eur),
                       f"ROUND(Register!G{r},0)")
        last = 4 + len(reg)
        r = last + 2
        put(ws, f"B{r}", "Total", bold=True)
        put(ws, f"G{r}", f"=SUM(G5:G{last})", bold=True, fmt=EUR)
        ws.freeze_panes = "D5"
        ws.auto_filter.ref = f"A4:R{last}"

    def benchmark_sheet(self, ws) -> None:
        """Each employer's gap on regular pay, live from Payroll, against Eurostat's published figures."""
        c = self.col
        b = benchmark.compare(self.w)
        t = b["table"].set_index("country")
        title(ws, f"Against the official figures: Eurostat's gender pay gap, {b['year']}",
              "Eurostat leaves non-regular payments out, so the employer's gap is computed here without the annual "
              f"bonus. Eurostat earn_gr_gpgr2, updated {b['updated']}, read {b['read_on']}; the blue cells are "
              "published figures.")
        heads = ["Employer", "Gap on regular pay (live)", f"National {b['year']}",
                 *[f"{k}: {v}" for k, v in benchmark.SECTIONS.items()], "Times the national figure",
                 "Against the sectors"]
        header(ws, 4, heads, height=44)
        widths(ws, {"A": 12, "B": 16, "C": 13, "D": 18, "E": 18, "F": 18, "G": 14, "H": 14})
        for r, code in enumerate(self.countries, start=5):
            x = t.loc[code]
            mean = lambda sex, r=r: f'AVERAGEIFS({c("hourly_regular")},{c("country")},$A{r},{c("gender")},"{sex}")'
            put(ws, f"A{r}", code, color=BLUE)
            put(ws, f"B{r}", f"=({mean('M')}-{mean('F')})/{mean('M')}", fmt=PCT, bold=True)
            put(ws, f"C{r}", float(x["economy"]), color=BLUE, fmt=PCT)
            for col_, sec in zip("DEF", benchmark.SECTIONS, strict=True):
                put(ws, f"{col_}{r}", float(x[f"sec_{sec}"]), color=BLUE, fmt=PCT)
            put(ws, f"G{r}", f"=B{r}/C{r}", fmt='0.0"x"')
            put(ws, f"H{r}", f'=IF(B{r}>MAX(D{r}:F{r}),"Above",IF(B{r}<MIN(D{r}:F{r}),"Below","Inside"))')
            position = "Above" if x["regular"] > x["sec_high"] else "Below" if x["regular"] < x["sec_low"] else "Inside"
            self.check("Benchmark", code, "gap on regular pay", float(x["regular"]), f"Benchmark!B{r}")
            self.check("Benchmark", code, "times the national figure", float(x["times_economy"]), f"Benchmark!G{r}")
            self.check("Benchmark", code, "against the sectors", position, f"Benchmark!H{r}")
        r = 6 + len(self.countries)
        put(ws, f"A{r}", "Sections: J the technology staff, M finance, HR and sales, N customer service and operations. "
                         "The employer has no single activity code; the sections are a reading aid.", color=MUTED,
            italic=True)

    def reconciliation(self, ws) -> None:
        title(ws, "Reconciliation: workbook formulas against the Python pipeline",
              "Column D was written by src/build_workbook.py from the pandas results; column E is the live formula. "
              "Numbers must agree to one part in a billion. After pasting a new extract, rerun the pipeline to refresh D.")
        widths(ws, {"A": 18, "B": 8, "C": 60, "D": 18, "E": 18, "F": 14, "G": 8})
        header(ws, 6, ["Area", "Employer", "Item", "Python value", "Workbook value", "Difference", "Match"])
        first = 7
        last = first + len(self.checks) - 1
        put(ws, "B3", "Result", bold=True)
        put(ws, "C3", (f'=IF(COUNTIF(G{first}:G{last},"No")=0,"All "&COUNTA(C{first}:C{last})&" checks match",'
                       f'COUNTIF(G{first}:G{last},"No")&" of "&COUNTA(C{first}:C{last})&" checks do not match")'),
            bold=True, size=12)
        for r, (area, entity, item, value, ref) in enumerate(self.checks, start=first):
            put(ws, f"A{r}", area)
            put(ws, f"B{r}", entity)
            put(ws, f"C{r}", item)
            fmt = "0.000000000" if isinstance(value, float) else None
            put(ws, f"D{r}", value, color=BLUE, fmt=fmt)
            put(ws, f"E{r}", f"={ref}", color=GREEN, fmt=fmt)
            put(ws, f"F{r}", f'=IF(AND(ISNUMBER(D{r}),ISNUMBER(E{r})),E{r}-D{r},"")', fmt="0.0E+00")
            put(ws, f"G{r}", (f'=IF(AND(D{r}="",E{r}=""),"Yes",IF(AND(ISNUMBER(D{r}),ISNUMBER(E{r})),'
                              f'IF(ABS(E{r}-D{r})<=1E-9*MAX(1,ABS(D{r})),"Yes","No"),IF(D{r}=E{r},"Yes","No")))'))
        status_colours(ws, f"G{first}:G{last}")
        ws.freeze_panes = "A7"
        self.recon_result = "Reconciliation!C3"

    def cover(self, ws, names) -> None:
        widths(ws, {"A": 3, "B": 30, "C": 100})
        put(ws, "B2", "Pay Transparency Readiness Model", bold=True, size=18)
        put(ws, "B3", "Directive (EU) 2023/970 - a dry run for an employer in four Member States", color=MUTED, size=12)
        put(ws, "B5", "What it does", bold=True, size=11)
        lines = [
            "Computes the seven Article 9(1) reporting items for each employer from a payroll extract.",
            "Scores every role on the four Article 4(4) criteria and groups workers into categories of equal value.",
            "Screens each category against the 5% threshold of Article 10 and prices the cost of closing the gaps.",
            "Sets out each employer's deadlines, the state of national transposition, and a readiness checklist.",
        ]
        for i, line in enumerate(lines, start=6):
            put(ws, f"C{i}", line)
        put(ws, "B11", "How to read it", bold=True, size=11)
        legend = [
            ("Blue text", "an input: data, a score, an assumption", BLUE, None),
            ("Black text", "a formula", INK, None),
            ("Green text", "a link to another sheet", GREEN, None),
            ("Yellow fill", "a key assumption that moves the results", INK, YELLOW),
        ]
        for i, (label, meaning, colour, fill) in enumerate(legend, start=12):
            put(ws, f"B{i}", label, color=colour, fill=fill)
            put(ws, f"C{i}", meaning)
        put(ws, "B17", "Sheets", bold=True, size=11)
        purpose = {
            "Summary": "The page for the board: headline gaps, flagged categories, cost, readiness.",
            "Article 9": "The seven reporting items for each employer, with the workings underneath.",
            "Categories": "Pay gaps by category of workers and the Article 10 screen, with space for justifications.",
            "Italy": "Italy's narrower measure (livello retributivo): the gaps and the Article 10 screen again.",
            "Register": "One row per flagged category: driver, evidence, owner, review date and deadline, your decision.",
            "Benchmark": "Each employer's gap on regular pay against Eurostat's national and sector figures.",
            "Obligations": "Size band, deadlines and national transposition status for each employer.",
            "Readiness": "Fourteen obligations from Articles 4 to 12, with evidence, owner and status.",
            "Job Evaluation": "The scored role grid that defines the categories of workers.",
            "Payroll": "One row per worker: the extract (blue) and the derived pay figures (black).",
            "Settings": "Every assumption: hours, thresholds, factor weights, point bands, size bands.",
            "Reconciliation": "Each workbook figure checked against the Python pipeline.",
        }
        for i, n in enumerate(names[1:], start=18):
            cell = put(ws, f"B{i}", n, color="1F5FA8")
            cell.hyperlink = Hyperlink(ref=cell.coordinate, location=f"'{n}'!A1")
            put(ws, f"C{i}", purpose[n])
        k = 18 + len(names) - 1 + 1       # the first free row after the sheet list, plus one blank
        put(ws, f"B{k}", "Check", bold=True, size=11)
        put(ws, f"C{k}", f"={self.recon_result}", color=GREEN, bold=True)
        k += 2
        put(ws, f"B{k}", "Data", bold=True, size=11)
        put(ws, f"C{k}", "Synthetic. The organisation is the one analysed in hr-people-analytics; the pay components were "
                       "added by this kit with rules stated in data/README.md. No real person's pay is in this file. The "
                       "Benchmark sheet holds Eurostat's published figures.", wrap=True)
        ws.row_dimensions[k].height = 28
        put(ws, f"B{k + 1}", "Your own data", bold=True, size=11)
        put(ws, f"C{k + 1}", "Paste an extract with the same columns into Payroll A:R, extend the black columns to the last row, "
                       "and rerun the Python pipeline so the Reconciliation sheet compares against your numbers.", wrap=True)
        ws.row_dimensions[k + 1].height = 28
        put(ws, f"B{k + 2}", "Limits", bold=True, size=11)
        put(ws, f"C{k + 2}", "Not legal advice. National transposition decides the final method and filing; see Obligations "
                       "and docs/verification.md in the repository.", wrap=True)
        put(ws, f"B{k + 4}", "Domenico Perroni", color=MUTED)
        cell = put(ws, f"C{k + 4}", REPO, color="1F5FA8")
        cell.hyperlink = REPO


def build(workers: pd.DataFrame | None = None, path: Path = OUTPUT) -> Model:
    workers = load_workers() if workers is None else workers
    model = Model(workers, load_job_evaluation())
    model.build(path)
    return model


def main() -> None:
    model = build()
    print(f"workbook: {len(model.checks)} reconciliation checks -> {OUTPUT.relative_to(OUTPUT.parents[1])}")


if __name__ == "__main__":
    main()
