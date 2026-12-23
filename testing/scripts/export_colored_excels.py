"""Convert all 4 testing CSVs into richly styled, color-coded Excel (.xlsx) workbooks."""

import csv
import sys
from pathlib import Path
from typing import Dict, List, Tuple

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

REPORTS_DIR = Path(__file__).resolve().parents[1] / "reports"

# Clean corporate palette
HEADER_FILL = PatternFill("solid", fgColor="1E3A5F")
HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
SUBHEADER_FILL = PatternFill("solid", fgColor="2B547E")
TITLE_FILL = PatternFill("solid", fgColor="0F2942")
TITLE_FONT = Font(name="Calibri", size=15, bold=True, color="FFFFFF")

ZEBRA_EVEN = PatternFill("solid", fgColor="F5F8FC")
ZEBRA_ODD = PatternFill("solid", fgColor="FFFFFF")

STATUS_STYLES: Dict[str, Tuple[PatternFill, Font]] = {
    "PASS": (PatternFill("solid", fgColor="D4EDDA"), Font(name="Calibri", size=10, bold=True, color="155724")),
    "FAIL": (PatternFill("solid", fgColor="F8D7DA"), Font(name="Calibri", size=10, bold=True, color="721C24")),
    "ERROR": (PatternFill("solid", fgColor="F8D7DA"), Font(name="Calibri", size=10, bold=True, color="721C24")),
    "SKIPPED": (PatternFill("solid", fgColor="FFF3CD"), Font(name="Calibri", size=10, bold=True, color="856404")),
    "BLOCKED_NO_DEVICE": (PatternFill("solid", fgColor="FFE5CC"), Font(name="Calibri", size=10, bold=True, color="8A4B08")),
}

CAT_PALETTE = [
    PatternFill("solid", fgColor="EBF3FE"),
    PatternFill("solid", fgColor="EEF7F2"),
    PatternFill("solid", fgColor="F3EFFD"),
    PatternFill("solid", fgColor="FEF6E8"),
    PatternFill("solid", fgColor="FDF0F3"),
    PatternFill("solid", fgColor="ECF7F9"),
]

THIN_BORDER = Border(
    left=Side(style="thin", color="D5DCE5"),
    right=Side(style="thin", color="D5DCE5"),
    top=Side(style="thin", color="D5DCE5"),
    bottom=Side(style="thin", fgColor="D5DCE5") if False else Side(style="thin", color="D5DCE5"),
)


def pick_unit_csv() -> Path:
    u2 = REPORTS_DIR / "unit_tests_all_unique.csv"
    u1 = REPORTS_DIR / "unit_tests_all.csv"
    if u2.exists() and (not u1.exists() or u2.stat().st_mtime >= u1.stat().st_mtime):
        return u2
    return u1


def load_csv(path: Path) -> Tuple[List[str], List[List[str]]]:
    with path.open("r", encoding="utf-8") as f:
        rows = list(csv.reader(f))
    return rows[0], rows[1:]


def style_workbook(suite_title: str, csv_path: Path, xlsx_path: Path, cat_col: int, status_col: int, duration_col: int):
    headers, rows = load_csv(csv_path)
    wb = Workbook()

    # --- Sheet 1: Executive Summary ---
    ws_sum = wb.active
    ws_sum.title = "Summary"
    ws_sum.views.sheetView[0].showGridLines = True

    ws_sum.merge_cells("A1:E1")
    ws_sum["A1"] = f"AI Study Planner — {suite_title}"
    ws_sum["A1"].font = TITLE_FONT
    ws_sum["A1"].fill = TITLE_FILL
    ws_sum["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    ws_sum.row_dimensions[1].height = 34

    ws_sum["A2"] = "Source CSV:"
    ws_sum["B2"] = csv_path.name
    ws_sum["A2"].font = Font(bold=True, color="1E3A5F")

    status_counts: Dict[str, int] = {}
    cat_counts: Dict[str, Dict[str, int]] = {}
    durations: List[float] = []
    for r in rows:
        st = r[status_col]
        status_counts[st] = status_counts.get(st, 0) + 1
        cat = r[cat_col]
        cat_counts.setdefault(cat, {"TOTAL": 0, "PASS": 0, "FAIL": 0, "SKIPPED": 0, "BLOCKED": 0})
        cat_counts[cat]["TOTAL"] += 1
        if st == "PASS":
            cat_counts[cat]["PASS"] += 1
        elif st in ("FAIL", "ERROR"):
            cat_counts[cat]["FAIL"] += 1
        elif st == "SKIPPED":
            cat_counts[cat]["SKIPPED"] += 1
        else:
            cat_counts[cat]["BLOCKED"] += 1
        try:
            durations.append(float(r[duration_col]))
        except Exception:
            pass

    avg_dur = round(sum(durations) / len(durations), 2) if durations else 0.0

    # KPI table
    ws_sum["A4"] = "Metric"
    ws_sum["B4"] = "Value"
    for col in ("A4", "B4"):
        ws_sum[col].fill = HEADER_FILL
        ws_sum[col].font = HEADER_FONT
        ws_sum[col].alignment = Alignment(horizontal="left", vertical="center")

    kpis = [
        ("Total Unique Test Cases", len(rows)),
        ("Passed Cases", status_counts.get("PASS", 0)),
        ("Failed / Error Cases", status_counts.get("FAIL", 0) + status_counts.get("ERROR", 0)),
        ("Skipped Cases", status_counts.get("SKIPPED", 0)),
        ("Blocked (No Device)", status_counts.get("BLOCKED_NO_DEVICE", 0)),
        ("Average Duration / P95 (ms)", avg_dur),
    ]
    for offset, (k, v) in enumerate(kpis, start=5):
        ws_sum[f"A{offset}"] = k
        ws_sum[f"B{offset}"] = v
        ws_sum[f"A{offset}"].border = THIN_BORDER
        ws_sum[f"B{offset}"].border = THIN_BORDER
        ws_sum[f"A{offset}"].font = Font(bold=True, size=10)
        ws_sum[f"B{offset}"].font = Font(bold=True, size=11)
        if "Passed" in k:
            ws_sum[f"B{offset}"].fill = STATUS_STYLES["PASS"][0]
            ws_sum[f"B{offset}"].font = STATUS_STYLES["PASS"][1]
        elif "Failed" in k and v > 0:
            ws_sum[f"B{offset}"].fill = STATUS_STYLES["FAIL"][0]
            ws_sum[f"B{offset}"].font = STATUS_STYLES["FAIL"][1]
        elif "Skipped" in k and v > 0:
            ws_sum[f"B{offset}"].fill = STATUS_STYLES["SKIPPED"][0]
            ws_sum[f"B{offset}"].font = STATUS_STYLES["SKIPPED"][1]
        elif "Blocked" in k and v > 0:
            ws_sum[f"B{offset}"].fill = STATUS_STYLES["BLOCKED_NO_DEVICE"][0]
            ws_sum[f"B{offset}"].font = STATUS_STYLES["BLOCKED_NO_DEVICE"][1]

    # Category breakdown
    start_cat = 13
    cat_hdrs = ["Category / Component", "Total", "Pass", "Fail", "Skipped / Blocked"]
    for idx, ch in enumerate(cat_hdrs, start=1):
        cell = ws_sum.cell(row=start_cat, column=idx, value=ch)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center" if idx > 1 else "left", vertical="center")

    for row_idx, (cat_name, cstats) in enumerate(sorted(cat_counts.items()), start=start_cat + 1):
        vals = [cat_name, cstats["TOTAL"], cstats["PASS"], cstats["FAIL"], cstats["SKIPPED"] + cstats["BLOCKED"]]
        bg = ZEBRA_EVEN if row_idx % 2 == 0 else ZEBRA_ODD
        for c_i, val in enumerate(vals, start=1):
            cell = ws_sum.cell(row=row_idx, column=c_i, value=val)
            cell.fill = bg
            cell.border = THIN_BORDER
            cell.alignment = Alignment(horizontal="center" if c_i > 1 else "left", vertical="center")
            if c_i == 3 and cstats["PASS"] > 0:
                cell.fill = STATUS_STYLES["PASS"][0]
                cell.font = STATUS_STYLES["PASS"][1]
            elif c_i == 4 and cstats["FAIL"] > 0:
                cell.fill = STATUS_STYLES["FAIL"][0]
                cell.font = STATUS_STYLES["FAIL"][1]

    ws_sum.column_dimensions["A"].width = 38
    ws_sum.column_dimensions["B"].width = 18
    ws_sum.column_dimensions["C"].width = 14
    ws_sum.column_dimensions["D"].width = 14
    ws_sum.column_dimensions["E"].width = 20

    # --- Sheet 2: Detailed Test Cases ---
    ws_det = wb.create_sheet("Test Cases")
    ws_det.freeze_panes = "A2"
    ws_det.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(rows) + 1}"

    ws_det.row_dimensions[1].height = 26
    for c_i, h in enumerate(headers, start=1):
        cell = ws_det.cell(row=1, column=c_i, value=h)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.border = THIN_BORDER
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

    cat_color_map: Dict[str, PatternFill] = {}
    for r_i, row in enumerate(rows, start=2):
        zebra = ZEBRA_EVEN if r_i % 2 == 0 else ZEBRA_ODD
        cat_val = row[cat_col]
        if cat_val not in cat_color_map:
            cat_color_map[cat_val] = CAT_PALETTE[len(cat_color_map) % len(CAT_PALETTE)]

        for c_i, raw_val in enumerate(row, start=1):
            val: object = raw_val
            if c_i - 1 == duration_col or (raw_val.replace(".", "", 1).isdigit() and headers[c_i - 1] in ("VUs", "Requests", "RPS", "Min (ms)", "Avg (ms)", "P50 (ms)", "P95 (ms)", "P99 (ms)", "Max (ms)", "SLA P95 Target (ms)", "Unexpected Error Rate (%)", "Duration (ms)")):
                try:
                    val = float(raw_val) if "." in raw_val else int(raw_val)
                except Exception:
                    val = raw_val
            cell = ws_det.cell(row=r_i, column=c_i, value=val)
            cell.border = THIN_BORDER
            cell.font = Font(name="Calibri", size=10, color="1F2933")
            cell.fill = zebra
            cell.alignment = Alignment(vertical="center", wrap_text=True, horizontal="center" if c_i == 1 or c_i - 1 == status_col else "left")

            if c_i == 1:
                cell.font = Font(name="Consolas", size=9.5, bold=True, color="1E3A5F")
            elif c_i - 1 == cat_col:
                cell.fill = cat_color_map[cat_val]
                cell.font = Font(name="Calibri", size=10, bold=True, color="1E3A5F")
            elif c_i - 1 == status_col:
                st_fill, st_font = STATUS_STYLES.get(str(raw_val), (zebra, Font(name="Calibri", size=10, bold=True)))
                cell.fill = st_fill
                cell.font = st_font

    for c_i, h in enumerate(headers, start=1):
        max_len = len(h)
        for r in rows[:250]:
            max_len = max(max_len, len(str(r[c_i - 1])[:65]))
        ws_det.column_dimensions[get_column_letter(c_i)].width = min(max(max_len + 4, 14), 56)

    target_xlsx = xlsx_path
    try:
        wb.save(target_xlsx)
    except PermissionError:
        target_xlsx = xlsx_path.with_name(f"{xlsx_path.stem}_updated.xlsx")
        wb.save(target_xlsx)
    print(f"WROTE_XLSX={target_xlsx} (rows={len(rows)})")


def main():
    unit_csv = pick_unit_csv()
    specs = [
        ("Selenium Web E2E Suite", REPORTS_DIR / "selenium_web_e2e.csv", REPORTS_DIR / "selenium_web_e2e.xlsx", 1, 4, 5),
        ("Backend Load Test Suite", REPORTS_DIR / "backend_load_results.csv", REPORTS_DIR / "backend_load_results.xlsx", 1, 17, 11),
        ("Appium Mobile E2E Suite", REPORTS_DIR / "appium_mobile_e2e.csv", REPORTS_DIR / "appium_mobile_e2e.xlsx", 2, 6, 7),
        ("Unit Testing Suite (All Layers)", unit_csv, REPORTS_DIR / "unit_tests_all.xlsx", 1, 5, 6),
    ]
    for title, cpath, xpath, cat_c, st_c, dur_c in specs:
        if not cpath.exists():
            print(f"[SKIP] Missing {cpath}")
            continue
        style_workbook(title, cpath, xpath, cat_c, st_c, dur_c)


if __name__ == "__main__":
    main()
