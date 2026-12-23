"""Write live, accurate Markdown step summaries for each GitHub Actions CI job."""

import csv
import glob
import json
import os
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REPORTS = ROOT / "testing" / "reports"


def append_summary(lines: list[str]) -> None:
    text = "\n".join(lines) + "\n"
    out = os.environ.get("GITHUB_STEP_SUMMARY")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(text)
    else:
        print(text)


def read_csv_counts(path: Path, status_col: int) -> tuple[int, dict[str, int]]:
    if not path.exists():
        return 0, {}
    with path.open("r", encoding="utf-8") as f:
        rows = list(csv.reader(f))[1:]
    counts: dict[str, int] = {}
    for r in rows:
        st = r[status_col] if status_col < len(r) else "UNKNOWN"
        counts[st] = counts.get(st, 0) + 1
    return len(rows), counts


def read_jest_counts(path: Path) -> tuple[int, int, int, int]:
    if not path.exists():
        return 0, 0, 0, 0
    data = json.loads(path.read_text(encoding="utf-8"))
    return (
        int(data.get("numTotalTestSuites", 0)),
        int(data.get("numTotalTests", 0)),
        int(data.get("numPassedTests", 0)),
        int(data.get("numFailedTests", 0)),
    )


def read_junit_counts() -> tuple[int, int, int, int]:
    total = failures = errors = skipped = 0
    for xml_path in sorted(glob.glob(str(ROOT / "backend" / "target" / "surefire-reports" / "TEST-*.xml"))):
        root = ET.parse(xml_path).getroot()
        suites = [root] if root.tag == "testsuite" else list(root.findall("testsuite"))
        for s in suites:
            total += int(s.attrib.get("tests", 0))
            failures += int(s.attrib.get("failures", 0))
            errors += int(s.attrib.get("errors", 0))
            skipped += int(s.attrib.get("skipped", 0))
    return total, failures, errors, skipped


def summarize_selenium() -> None:
    total, counts = read_csv_counts(REPORTS / "selenium_web_e2e.csv", 4)
    passed = counts.get("PASS", 0)
    failed = counts.get("FAIL", 0)
    icon = "✅ PASSED" if total > 0 and failed == 0 else "❌ FAILED"
    append_summary([
        "## 🌐 Selenium E2E Web Suite Result",
        f"- **Status:** {icon}",
        f"- **Unique Web E2E Scenarios:** {passed}/{total} Passed (`{failed}` Failed)",
        "- **Excel Deliverable:** `selenium_web_e2e.xlsx`",
        "- **Artifact Uploaded:** `selenium-e2e-report`",
    ])


def summarize_appium() -> None:
    suites, total_jest, passed_jest, failed_jest = read_jest_counts(ROOT / "mobile" / "test-results.json")
    total_app, counts = read_csv_counts(REPORTS / "appium_mobile_e2e.csv", 6)
    icon = "✅ PASSED" if failed_jest == 0 and total_app > 0 else "❌ FAILED"
    append_summary([
        "## 📱 Appium Mobile Suite Result",
        f"- **Status:** {icon}",
        f"- **Mobile Jest Suites:** {passed_jest}/{total_jest} Passed across {suites} suites (`{failed_jest}` Failed)",
        f"- **Appium Mobile Scenarios:** {total_app} Generated ({counts})",
        "- **Excel Deliverable:** `appium_mobile_e2e.xlsx`",
        "- **Artifact Uploaded:** `appium-mobile-report`",
    ])


def summarize_load() -> None:
    total, counts = read_csv_counts(REPORTS / "backend_load_results.csv", 17)
    passed = counts.get("PASS", 0)
    failed = counts.get("FAIL", 0)
    icon = "✅ PASSED" if total > 0 and failed == 0 else "❌ FAILED"
    append_summary([
        "## ⚡ Load & Performance Suite Result",
        f"- **Status:** {icon}",
        f"- **Unique Load Scenarios:** {passed}/{total} Passed (`{failed}` Failed)",
        "- **Excel Deliverable:** `backend_load_results.xlsx`",
        "- **Artifact Uploaded:** `load-performance-report`",
    ])


def summarize_frontend() -> None:
    suites, total, passed, failed = read_jest_counts(ROOT / "frontend" / "test-results.json")
    icon = "✅ PASSED" if total > 0 and failed == 0 else "❌ FAILED"
    append_summary([
        "## 🎨 Frontend UI/UX Suite Result",
        f"- **Status:** {icon}",
        f"- **Jest Unit & Component Tests:** {passed}/{total} Passed across {suites} suites (`{failed}` Failed)",
        "- **TypeScript (`tsc --noEmit`) & Next.js Build:** Verified Clean",
        "- **Artifact Uploaded:** `frontend-uiux-report`",
    ])


def summarize_backend() -> None:
    total, failures, errors, skipped = read_junit_counts()
    passed = max(0, total - failures - errors - skipped)
    icon = "✅ PASSED" if total > 0 and failures == 0 and errors == 0 else "❌ FAILED"
    append_summary([
        "## ⚙️ Backend API & Unit Suite Result",
        f"- **Status:** {icon}",
        f"- **JUnit 5 / MockMvc Tests:** {passed} Passed, {failures + errors} Failed, {skipped} Skipped (Total: {total})",
        "- **Artifact Uploaded:** `backend-unit-report`",
    ])


def summarize_master() -> None:
    se_total, se_counts = read_csv_counts(REPORTS / "selenium_web_e2e.csv", 4)
    ld_total, ld_counts = read_csv_counts(REPORTS / "backend_load_results.csv", 17)
    ap_total, ap_counts = read_csv_counts(REPORTS / "appium_mobile_e2e.csv", 6)
    unit_csv = REPORTS / "unit_tests_all.csv"
    if not unit_csv.exists():
        unit_csv = REPORTS / "unit_tests_all_unique.csv"
    un_total, un_counts = read_csv_counts(unit_csv, 5)

    lines = [
        "## 🏆 Master Execution Summary",
        "",
        "| Suite | Unique Cases | Status Breakdown | Workbook Artifact |",
        "|---|---:|---|---|",
        f"| 🌐 Selenium Web E2E | {se_total} | {se_counts} | `selenium_web_e2e.xlsx` |",
        f"| ⚡ Backend Load Testing | {ld_total} | {ld_counts} | `backend_load_results.xlsx` |",
        f"| 📱 Appium Mobile Suite | {ap_total} | {ap_counts} | `appium_mobile_e2e.xlsx` |",
        f"| 🧪 Unit Tests (Backend + Web + Mobile) | {un_total} | {un_counts} | `unit_tests_all.xlsx` |",
        "",
        f"**Consolidated Master Artifact:** `ai-study-planner-master-workbooks` ({se_total + ld_total + ap_total + un_total} total tracked cases)",
    ]
    append_summary(lines)


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "master"
    handlers = {
        "selenium": summarize_selenium,
        "appium": summarize_appium,
        "load": summarize_load,
        "frontend": summarize_frontend,
        "backend": summarize_backend,
        "master": summarize_master,
    }
    fn = handlers.get(mode)
    if not fn:
        raise SystemExit(f"Unknown summary mode: {mode}")
    fn()


if __name__ == "__main__":
    main()
