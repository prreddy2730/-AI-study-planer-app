"""Aggregate executed JUnit (Backend) and Jest (Frontend + Mobile) unit tests into a unique, detailed CSV."""

import csv
import glob
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[2]
REPORTS_DIR = ROOT / "testing" / "reports"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)
OUT_CSV = REPORTS_DIR / "unit_tests_all.csv"


def humanize_identifier(name: str) -> str:
    # Convert camelCase / snake_case method names into clear natural-language test scenarios
    base = name.split("[")[0].strip()
    suffix = ""
    if "[" in name:
        suffix = " [" + name.split("[", 1)[1].rstrip("]") + "]"
    s = re.sub(r"^(should_|test_|when_)", "", base)
    if s.startswith("test") and len(s) > 4 and s[4].isupper():
        s = s[4:]
    s = s.replace("_", " ")
    s = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", s)
    s = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1 \2", s)
    s = re.sub(r"\s+", " ", s).strip()
    if s:
        s = s[0].upper() + s[1:]
    return f"{s}{suffix}"


def extract_java_test_metadata(cls_fqn: str) -> Tuple[str, Dict[str, Tuple[int, str, Optional[str]]]]:
    rel_java = ROOT / "backend" / "src" / "test" / "java" / (cls_fqn.replace(".", "/") + ".java")
    if not rel_java.exists():
        # Check inner class file if Test$Nested
        outer = cls_fqn.split("$")[0]
        rel_java = ROOT / "backend" / "src" / "test" / "java" / (outer.replace(".", "/") + ".java")
    if not rel_java.exists():
        return f"backend/src/test/java/{cls_fqn.replace('.', '/')}.java", {}

    rel_display = str(rel_java.relative_to(ROOT)).replace("\\", "/")
    lines = rel_java.read_text(encoding="utf-8", errors="ignore").splitlines()
    meta: Dict[str, Tuple[int, str, Optional[str]]] = {}

    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if any(ann in line for ann in ("@Test", "@ParameterizedTest", "@RepeatedTest")):
            display_name = None
            j = max(0, i - 3)
            for k in range(j, min(len(lines), i + 4)):
                dm = re.search(r'@DisplayName\("([^"]+)"\)', lines[k])
                if dm:
                    display_name = dm.group(1).strip()
            # Scan forward for method signature
            method_name = None
            sig_line = i
            for k in range(i, min(len(lines), i + 8)):
                mm = re.search(r"(?:void|public\s+void)\s+([A-Za-z0-9_]+)\s*\(", lines[k])
                if mm:
                    method_name = mm.group(1)
                    sig_line = k + 1
                    break
            if method_name:
                # Extract real assertion / verify / throws / status checks inside method body
                evidence: List[str] = []
                brace_depth = 0
                entered = False
                for k in range(sig_line - 1, min(len(lines), sig_line + 85)):
                    ltxt = lines[k]
                    brace_depth += ltxt.count("{") - ltxt.count("}")
                    if "{" in ltxt:
                        entered = True
                    st = ltxt.strip()
                    if any(tok in st for tok in ("mockMvc.perform", "assert", "verify(", "status()", "jsonPath(", "expect(", "fail(")):
                        clean = re.sub(r"\s+", " ", st).rstrip(";")
                        if clean and len(clean) > 8:
                            evidence.append(clean)
                            if len(evidence) >= 2:
                                break
                    if entered and brace_depth <= 0 and k > sig_line:
                        break
                summary = " | ".join(evidence) if evidence else f"Invokes {cls_fqn.split('.')[-1]}.{method_name}() verification block"
                if summary == ".andExpect(status().isOk())":
                    summary = f"{cls_fqn.split('.')[-1]}.{method_name}(): {summary}"
                meta[method_name] = (sig_line, summary[:220], display_name)
        i += 1
    return rel_display, meta


def extract_jest_assertion_detail(abs_file: str, title: str) -> Tuple[Optional[int], str]:
    p = Path(abs_file)
    if not p.exists():
        return None, f"Verified behavior '{title}' in {p.name}"
    lines = p.read_text(encoding="utf-8", errors="ignore").splitlines()
    # Find line containing exact title snippet
    needle = title[:36]
    start_idx = None
    for idx, ln in enumerate(lines):
        if needle in ln and ("it(" in ln or "test(" in ln or "it." in ln or "test." in ln):
            start_idx = idx
            break
    if start_idx is None:
        for idx, ln in enumerate(lines):
            if needle in ln:
                start_idx = idx
                break
    if start_idx is None:
        return None, f"Jest spec assertion in {p.name}: {title}"

    expects: List[str] = []
    for k in range(start_idx, min(len(lines), start_idx + 45)):
        st = lines[k].strip()
        if k > start_idx and re.match(r"^(it|test|describe)\s*\(", st):
            break
        if "expect(" in st:
            clean = re.sub(r"\s+", " ", st).rstrip(";")
            expects.append(clean)
            if len(expects) >= 2:
                break
    detail = " | ".join(expects) if expects else f"Verified in {p.name}:L{start_idx + 1} for '{title}'"
    return start_idx + 1, detail[:220]


def load_backend_junit():
    rows = []
    xml_files = sorted(glob.glob(str(ROOT / "backend" / "target" / "surefire-reports" / "TEST-*.xml")))
    java_cache: Dict[str, Tuple[str, Dict[str, Tuple[int, str, Optional[str]]]]] = {}

    for xml_path in xml_files:
        tree = ET.parse(xml_path)
        suite = tree.getroot()
        suite_name = suite.attrib.get("name", Path(xml_path).stem)
        for tc in suite.findall("testcase"):
            cls = tc.attrib.get("classname", suite_name)
            if cls not in java_cache:
                java_cache[cls] = extract_java_test_metadata(cls)
            src_file, method_map = java_cache[cls]

            raw_method = tc.attrib.get("name", "").strip()
            base_method = raw_method.split("(")[0].split("[")[0].strip()
            simple_cls = cls.split(".")[-1]
            module_under_test = simple_cls.removesuffix("IntegrationTest").removesuffix("Test")

            line_no, src_assert, display_name = method_map.get(
                base_method, (None, f"JUnit check on {simple_cls}.{base_method}()", None)
            )
            human_title = display_name if display_name else humanize_identifier(raw_method)
            unique_case = f"[{module_under_test}] {human_title}"

            time_sec = float(tc.attrib.get("time", "0") or "0")
            duration_ms = round(time_sec * 1000.0, 2)
            status = "PASS"
            details = src_assert
            failure = tc.find("failure")
            error = tc.find("error")
            skipped = tc.find("skipped")
            if failure is not None:
                status = "FAIL"
                details = (failure.attrib.get("message") or failure.text or "Assertion failed").strip().splitlines()[0]
            elif error is not None:
                status = "ERROR"
                details = (error.attrib.get("message") or error.text or "Test execution error").strip().splitlines()[0]
            elif skipped is not None:
                status = "SKIPPED"
                details = (skipped.attrib.get("message") or "Skipped in test suite").strip()

            src_ref = f"{src_file}:L{line_no}" if line_no else src_file
            rows.append({
                "component": "Backend (Spring Boot / JUnit 5)",
                "target_module": module_under_test,
                "source_ref": src_ref,
                "suite_path": suite_name.split(".")[-1],
                "unique_case": unique_case,
                "status": status,
                "duration_ms": duration_ms,
                "details": details[:240],
            })
    return rows


def load_jest_json(json_path: Path, component_label: str):
    data = json.loads(json_path.read_text(encoding="utf-8"))
    rows = []
    for suite_res in data.get("testResults", []):
        raw_file = suite_res.get("name", "")
        try:
            rel_file = str(Path(raw_file).resolve().relative_to(ROOT)).replace("\\", "/")
        except Exception:
            rel_file = raw_file.replace("\\", "/")
        stem = Path(rel_file).stem.removesuffix(".test")

        for assertion in suite_res.get("assertionResults", []):
            ancestors = assertion.get("ancestorTitles") or []
            title = assertion.get("title", "").strip()
            line_no, src_assert = extract_jest_assertion_detail(raw_file, title)
            prefix = "Web" if "Frontend" in component_label else "Mobile"
            scope = ancestors[-1] if ancestors else stem
            unique_case = f"[{prefix}: {stem}] {title}" if stem.lower() not in scope.lower() else f"[{prefix}: {scope}] {title}"

            raw_status = (assertion.get("status") or "unknown").upper()
            status = "PASS" if raw_status == "PASSED" else ("SKIPPED" if raw_status in ("PENDING", "SKIPPED", "TODO") else "FAIL")
            duration_ms = round(float(assertion.get("duration") or 0.0), 2)
            msgs = assertion.get("failureMessages") or []
            details = msgs[0].strip().splitlines()[0] if msgs else src_assert
            src_ref = f"{rel_file}:L{line_no}" if line_no else rel_file

            rows.append({
                "component": component_label,
                "target_module": stem,
                "source_ref": src_ref,
                "suite_path": " > ".join(ancestors) if ancestors else Path(rel_file).name,
                "unique_case": unique_case,
                "status": status,
                "duration_ms": duration_ms,
                "details": details[:240],
            })
    return rows


def main():
    be_rows = load_backend_junit()
    fe_rows = load_jest_json(ROOT / "frontend" / "test-results.json", "Frontend (Next.js / Jest)")
    mb_rows = load_jest_json(ROOT / "mobile" / "test-results.json", "Mobile (React Native / Jest)")
    all_rows = be_rows + fe_rows + mb_rows

    seen = set()
    unique_rows = []
    for r in all_rows:
        candidate = r["unique_case"]
        # Guarantee 100% distinct unique_case strings (e.g., append suite context only if two different files share identical phrasing)
        if candidate in seen:
            candidate = f"{candidate} ({r['suite_path']})"
        assert candidate not in seen, f"Duplicate unit test scenario after disambiguation: {candidate}"
        seen.add(candidate)
        r["unique_case"] = candidate
        unique_rows.append(r)

    seen_details: Dict[str, int] = {}
    for r in unique_rows:
        dtxt = r["details"]
        seen_details[dtxt] = seen_details.get(dtxt, 0) + 1
    for r in unique_rows:
        if seen_details[r["details"]] > 1:
            r["details"] = f"{r['target_module']}: {r['unique_case'].split('] ', 1)[-1]} — {r['details']}"
            r["details"] = r["details"][:240]

    assert len(unique_rows) > 300, f"Expected >300 unique unit tests, got {len(unique_rows)}"

    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    target_csv = OUT_CSV
    try:
        f_ctx = target_csv.open("w", newline="", encoding="utf-8")
    except PermissionError:
        target_csv = REPORTS_DIR / "unit_tests_all_unique.csv"
        print(f"[!] {OUT_CSV.name} is open/locked in another program; writing updated CSV to {target_csv.name}")
        f_ctx = target_csv.open("w", newline="", encoding="utf-8")

    with f_ctx as f:
        writer = csv.writer(f)
        writer.writerow([
            "Test ID",
            "Component",
            "Target Module",
            "Suite / Describe Block",
            "Unique Test Case",
            "Status",
            "Duration (ms)",
            "Verified Assertion / Source Behavior",
            "Source Reference",
            "Executed At",
        ])
        for idx, r in enumerate(unique_rows, start=1):
            writer.writerow([
                f"ASP-UNIT-{idx:04d}",
                r["component"],
                r["target_module"],
                r["suite_path"],
                r["unique_case"],
                r["status"],
                r["duration_ms"],
                r["details"],
                r["source_ref"],
                ts,
            ])

    counts = {}
    for r in unique_rows:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    distinct_details = len(set(r["details"] for r in unique_rows))
    print(f"WROTE={target_csv}")
    print(f"TOTAL_UNIQUE={len(unique_rows)} DISTINCT_ASSERTION_TEXTS={distinct_details} BACKEND={len(be_rows)} FRONTEND={len(fe_rows)} MOBILE={len(mb_rows)}")
    print(f"STATUS_BREAKDOWN={counts}")


if __name__ == "__main__":
    main()
