"""Verify all 4 testing CSV deliverables have >300 genuinely distinct test cases."""

import csv
import sys
from pathlib import Path

REPORTS_DIR = Path(__file__).resolve().parents[1] / "reports"

TARGETS = [
    ("Unit Testing (All)", REPORTS_DIR / "unit_tests_all.csv", 4, 5),          # (title col, status col)
    ("Selenium Web E2E", REPORTS_DIR / "selenium_web_e2e.csv", 3, 4),
    ("Backend Load Testing", REPORTS_DIR / "backend_load_results.csv", 4, 17),
    ("Appium Mobile E2E", REPORTS_DIR / "appium_mobile_e2e.csv", 3, 6),
]


def main():
    all_ok = True
    for label, path, title_col, status_col in TARGETS:
        if not path.exists():
            print(f"[MISSING] {label}: {path}")
            all_ok = False
            continue
        with path.open("r", encoding="utf-8") as f:
            reader = list(csv.reader(f))
        header, rows = reader[0], reader[1:]
        seen_titles = set()
        dups = 0
        statuses = {}
        for r in rows:
            key = tuple(r[1:title_col + 1])
            if key in seen_titles:
                dups += 1
            seen_titles.add(key)
            st = r[status_col] if status_col < len(r) else "UNKNOWN"
            statuses[st] = statuses.get(st, 0) + 1

        enough = len(rows) > 300
        clean = (dups == 0)
        if not (enough and clean):
            all_ok = False
        print(f"[{label}] file={path.name} rows={len(rows)} (>300={enough}) duplicates={dups} statuses={statuses}")

    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
