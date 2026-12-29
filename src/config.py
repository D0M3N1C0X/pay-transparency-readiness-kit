"""
Every assumption the kit makes, in one place.

Anything a client would change - hours, thresholds, factor weights, band limits - lives
here and is written into the workbook's Settings sheet, so the Python pipeline and the
Excel model always start from the same numbers.
"""
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SOURCE_EMPLOYEES = DATA / "source" / "employees.csv"
JOB_EVALUATION = DATA / "job_evaluation.csv"
PAYROLL_EXTRACT = DATA / "payroll_extract.csv"
REPORTS = ROOT / "reports"
DELIVERABLES = ROOT / "deliverables"
TABLEAU = ROOT / "tableau"

# Provenance of the vendored source table (see data/README.md).
SOURCE_REPO = "https://github.com/D0M3N1C0X/hr-people-analytics"
SOURCE_COMMIT = "201495b"
SOURCE_SHA256 = "372723241e92aa3d233c9298f8a0d2e713e72ff8f0c989e24a7bf743fc7da79c"

SEED = 2026
SNAPSHOT = date(2026, 6, 30)          # population: workers active on this date
# The reference year: pay actually paid over twelve months, leavers and joiners included (src/build_period.py).
# The statutory report covers a calendar year; hr-people-analytics records exits from 1 July 2025 to its 30 June
# 2026 snapshot, so these twelve months are the only full year the data can show. The mechanics are the same.
REFERENCE_START = date(2025, 7, 1)
REFERENCE_END = date(2026, 6, 30)
# The annual bonus for 2025 is paid on this date to workers still employed, pro rata to their service in 2025.
BONUS_PAYDAY = date(2026, 3, 31)
PAYROLL_PERIOD = DATA / "payroll_reference_year.csv"
SOURCES_CHECKED = date(2026, 12, 29)   # last recheck of the register in docs/verification.md
ASSESSMENT_DATE = date(2026, 9, 16)   # date of this dry run and of the legal status notes

# Legal entities, one per Member State. Pay is reported per employer.
ENTITIES = {
    "IT": "IT · Milan",
    "PL": "PL · Kraków",
    "DE": "DE · Munich",
    "ES": "ES · Barcelona",
}

# Synthetic assumption: a 40-hour contractual full-time week in all four entities.
FULL_TIME_WEEKLY_HOURS = 40
WEEKS_PER_YEAR = 52

# Article 10(1)(a): a difference of at least 5% in any category of workers.
JPA_THRESHOLD = 0.05
# Italy measures the gaps on "livello retributivo" (D.lgs. 96/2026, art. 3(1)(b)): the fixed and continuing
# elements of pay, without individual components granted on a personal, discretionary or temporary basis. Items
# (a) and (c), the quartile bands of item (f) and the Article 10 screen use it there; the Directive's own measure
# is total pay. Read here as base pay plus the allowances this employer pays by a general rule (shift and car);
# bonus and commission are left out. docs/method.md gives the reasoning and the question it leaves open.
NATIONAL_MEASURE = {"IT": "livello retributivo, D.lgs. 96/2026 art. 3(1)(b)"}
FIXED_COMPONENTS = ["shift_allowance", "car_allowance"]
# Article 10(1)(c): six months from submission to remedy an unjustified difference.
REMEDY_MONTHS = 6
# Disclosure control (Article 12(3)): below this many workers of one sex in a category,
# an average can reveal an identifiable person's pay. The Directive sets no number;
# five matches the confidentiality threshold of engagement-survey-analytics.
MIN_CELL = 5

# Article 9(2)-(4): size bands, reporting frequency and first deadline.
SIZE_BANDS = [  # (minimum workers, label, frequency, first deadline)
    (250, "250 or more", "Every year", date(2027, 6, 7)),
    (150, "150 to 249", "Every three years", date(2027, 6, 7)),
    (100, "100 to 149", "Every three years", date(2031, 6, 7)),
    (0, "Fewer than 100", "Voluntary, unless national law requires it", None),
]

# Where national law draws its own bands. Spain: from 50 workers, not 100 (RD 902/2020 art. 11(3) and transitional
# provision 2 as amended by Real Decreto-ley 39/2026; docs/verification.md N09).
NATIONAL_SIZE_BANDS = {
    "ES": [
        (250, "250 or more", "Every year", date(2027, 6, 7)),
        (150, "150 to 249", "Every three years", date(2027, 6, 7)),
        (50, "50 to 149", "Every three years", date(2031, 6, 7)),
        (0, "Fewer than 50", "Voluntary, unless national law requires it", None),
    ],
}

# What a bill not yet passed would change, shown beside the Directive's dates and never instead of them. Poland, draft
# of 4 December 2026 (docs/verification.md N06): the first report of employers of 150 or more moves to the 31 March
# after the year in which the act takes effect, 2028 if that is 2027.
DRAFTS = {
    "PL": {"dated": date(2026, 12, 4), "first": [(150, date(2028, 3, 31))]},
}

# Gender-neutral job evaluation (Article 4(4)): the four criteria the Directive names.
FACTORS = ["skills", "effort", "responsibility", "working_conditions"]
# Whole-number weights that sum to 100, so points are exact integers in Python and Excel
# alike: a role scores between 100 and 500.
FACTOR_WEIGHTS = {"skills": 35, "effort": 15, "responsibility": 35, "working_conditions": 15}
# The default factor weights of the EU-wide guidelines on gender-neutral job evaluation (EC and EIGE, March 2026,
# Table 5): a sensitivity test, since the categories of workers depend on the weights.
EIGE_WEIGHTS = {"skills": 40, "effort": 15, "responsibility": 35, "working_conditions": 10}

# Categories of workers: point bands. Lower limit inclusive.
BANDS = [
    (100, "Cat A"),
    (160, "Cat B"),
    (200, "Cat C"),
    (250, "Cat D"),
    (300, "Cat E"),
    (340, "Cat F"),
    (400, "Cat G"),
]

# ---- Pay components used to build the synthetic payroll extract ------------------------
# Annual target bonus as a share of base pay, by job level.
BONUS_TARGET = {"L1": 0.0, "L2": 0.0, "L3": 0.05, "L4": 0.08, "L5": 0.12, "L6": 0.20}
# Payout multiplier by performance rating (1-5).
BONUS_PAYOUT = {1: 0.0, 2: 0.5, 3: 1.0, 4: 1.25, 5: 1.5}
# Sales commission: share of base pay at an average territory.
COMMISSION_RATE = 0.15
# Monthly shift allowance for on-site Operations and Customer Service staff, L1-L3.
SHIFT_ALLOWANCE_MONTHLY = {"IT": 110, "PL": 70, "DE": 150, "ES": 100}
# Annual car allowance for L5-L6.
CAR_ALLOWANCE_ANNUAL = {"IT": 6000, "PL": 4200, "DE": 7200, "ES": 5400}

# ---- Benchmark in the browser tool: where-pay-transparency-bites outputs, pinned by checksum --------------
BENCHMARK = DATA / "benchmark"
BENCHMARK_REPO = "https://github.com/D0M3N1C0X/where-pay-transparency-bites"
BENCHMARK_COMMIT = "df5e00c"
BENCHMARK_SHA256 = {
    "gap_latest.csv": "c67bf51a32582a1af53a13ea4c9218e1b6415909f86199ca453ee20452dacdf8",
    "gap_by_sector_latest.csv": "dc5de01eb82ce15a3ecc107baa153ba62b705675500fbbf2a484fc08f547ad54",
    "decomposition_sector_2022.csv": "2c11af86fd870d97419ea910c182529be0e32a2152ea8053f31b9f9492b464fd",
    "gap_by_size_2022.csv": "40a80f27f821bddf7b00d4e959d049206a3e3b148172e1bc43b8f70a4d986542",
    "names.csv": "58da03829d2386e5d9bd06cdff15f4f98429559b2a967c451cff410f9d9a9e7e",
}
