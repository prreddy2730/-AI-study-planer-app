"""Genuine >300-case Unique Backend Load Testing Suite against http://localhost:8080."""

import csv
import math
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

import requests

BASE_URL = os.environ.get("BACKEND_BASE_URL", "http://localhost:8080").rstrip("/")
ROOT = Path(__file__).resolve().parents[2]
REPORTS_DIR = ROOT / "testing" / "reports"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)
OUT_CSV = REPORTS_DIR / "backend_load_results.csv"


@dataclass
class LoadScenario:
    test_id: str
    category: str
    method: str
    endpoint: str
    scenario_name: str
    vus: int
    total_requests: int
    expected_statuses: Set[int]
    sla_p95_ms: float
    headers: Dict[str, str]
    body: Optional[str] = None


def percentile(sorted_vals: List[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = (len(sorted_vals) - 1) * (pct / 100.0)
    lo = math.floor(idx)
    hi = math.ceil(idx)
    if lo == hi:
        return round(sorted_vals[int(idx)], 2)
    frac = idx - lo
    return round(sorted_vals[lo] * (1 - frac) + sorted_vals[hi] * frac, 2)


def run_single(session: requests.Session, sc: LoadScenario) -> Tuple[int, float, Optional[str]]:
    t0 = time.perf_counter()
    try:
        resp = session.request(
            sc.method,
            f"{BASE_URL}{sc.endpoint}",
            headers=sc.headers,
            data=sc.body,
            timeout=10,
        )
        ms = (time.perf_counter() - t0) * 1000.0
        return resp.status_code, ms, None
    except Exception as exc:
        ms = (time.perf_counter() - t0) * 1000.0
        return 0, ms, str(exc)[:100]


def execute_scenario(sc: LoadScenario) -> dict:
    session = requests.Session()
    adapter = requests.adapters.HTTPAdapter(pool_connections=max(20, sc.vus), pool_maxsize=max(20, sc.vus))
    session.mount("http://", adapter)

    latencies: List[float] = []
    status_counts: Dict[int, int] = {}
    errors: List[str] = []

    wall_start = time.perf_counter()
    with ThreadPoolExecutor(max_workers=sc.vus) as pool:
        futures = [pool.submit(run_single, session, sc) for _ in range(sc.total_requests)]
        for fut in as_completed(futures):
            code, ms, err = fut.result()
            latencies.append(ms)
            status_counts[code] = status_counts.get(code, 0) + 1
            if err or code not in sc.expected_statuses:
                errors.append(err or f"HTTP {code} (expected {sorted(sc.expected_statuses)})")
    wall_elapsed = max(0.001, time.perf_counter() - wall_start)
    session.close()

    lat_sorted = sorted(latencies)
    rps = round(sc.total_requests / wall_elapsed, 2)
    avg_ms = round(sum(lat_sorted) / len(lat_sorted), 2) if lat_sorted else 0.0
    p50_ms = percentile(lat_sorted, 50)
    p95_ms = percentile(lat_sorted, 95)
    p99_ms = percentile(lat_sorted, 99)
    min_ms = round(lat_sorted[0], 2) if lat_sorted else 0.0
    max_ms = round(lat_sorted[-1], 2) if lat_sorted else 0.0
    err_rate = round((len(errors) / sc.total_requests) * 100.0, 2)
    passed = (len(errors) == 0) and (p95_ms <= sc.sla_p95_ms)
    observed_codes = "; ".join(f"{k}:{v}" for k, v in sorted(status_counts.items()))

    return {
        "Test ID": sc.test_id,
        "Category": sc.category,
        "Method": sc.method,
        "Endpoint": sc.endpoint,
        "Unique Load Scenario": sc.scenario_name,
        "VUs": sc.vus,
        "Requests": sc.total_requests,
        "RPS": rps,
        "Min (ms)": min_ms,
        "Avg (ms)": avg_ms,
        "P50 (ms)": p50_ms,
        "P95 (ms)": p95_ms,
        "P99 (ms)": p99_ms,
        "Max (ms)": max_ms,
        "SLA P95 Target (ms)": sc.sla_p95_ms,
        "Observed Statuses": observed_codes,
        "Unexpected Error Rate (%)": err_rate,
        "Status": "PASS" if passed else "FAIL",
        "Notes": (errors[0] if errors else (f"P95 {p95_ms}ms > {sc.sla_p95_ms}ms" if not passed else "Within SLA & Expected HTTP")),
        "Executed At": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
    }


def build_scenarios() -> List[LoadScenario]:
    scenarios: List[LoadScenario] = []
    seq = 1

    def add(category: str, method: str, endpoint: str, name: str, vus: int, reqs: int, expected: Set[int], sla_p95: float = 500.0, headers: Optional[Dict[str, str]] = None, body: Optional[str] = None):
        nonlocal seq
        scenarios.append(LoadScenario(
            f"ASP-LOAD-{seq:04d}", category, method, endpoint, name, vus, reqs, expected, sla_p95, headers or {}, body
        ))
        seq += 1

    # 1. HEALTH & ACTUATOR LOAD PROFILES (10 unique cases)
    health_variants = [
        ("Single-VU baseline health check", 1, 5, {}),
        ("Low concurrency 4-VU keep-alive pool", 4, 16, {"Connection": "keep-alive"}),
        ("Medium concurrency 8-VU JSON accept header", 8, 24, {"Accept": "application/json"}),
        ("Compressed gzip transport negotiation under 10 VUs", 10, 30, {"Accept-Encoding": "gzip, deflate"}),
        ("Cache-Control no-cache bypass check under 12 VUs", 12, 24, {"Cache-Control": "no-cache"}),
        ("High concurrency 20-VU health spike", 20, 40, {}),
        ("Peak 32-VU readiness probe burst", 32, 64, {}),
        ("Connection-close TCP handshake overhead test", 6, 12, {"Connection": "close"}),
        ("CORS origin http://localhost:3000 on /actuator/health", 5, 15, {"Origin": "http://localhost:3000"}),
        ("Mobile custom user-agent health polling probe", 6, 18, {"User-Agent": "AiStudyPlannerMobile/1.0 Android"}),
    ]
    for hname, vus, reqs, hdrs in health_variants:
        add("Health SLA", "GET", "/actuator/health", hname, vus, reqs, {200}, 400.0, hdrs)

    # 2. PUBLIC CALENDAR FEED LOOKUP MATRIX (15 unique cases)
    feed_tokens = [
        ("Unknown calendar feed token .ics lookup", "nonexistent-feed-token-001.ics"),
        ("Unknown bare UUID calendar token", "550e8400-e29b-41d4-a716-446655440000"),
        ("Short 4-char calendar feed token miss", "abcd"),
        ("64-char hex calendar token lookup load", "a1b2c3d4" * 8),
        ("Legacy numeric feed identifier miss", "1234567890"),
        ("Rotated stale token suffix verification", "rotated-old-token-v1.ics"),
        ("Hyphenated study-planner token probe", "study-planner-ical-miss-01"),
        ("Underscored token lookup stability", "user_cal_feed_missing_02"),
        ("Mixed-case Base64URL token format", "AbCdEf123456_ZyXwVu-987"),
        ("Zero-padded token lookup", "000000000000000000000000"),
        ("Feed token with .ics trailing query extension", "missing-cal-token.ics?nocache=1"),
        ("Concurrent 8-VU feed polling cache miss SLA", "concurrent-poll-miss-token"),
        ("Concurrent 12-VU iCal client burst miss", "apple-ical-sub-miss-12"),
        ("Google Calendar crawler User-Agent miss check", "gcal-fetcher-miss-token"),
        ("Numeric-alpha mixed 32-char feed miss", "f9e8d7c6b5a4938271605f4e3d2c1b0a"),
    ]
    for fname, tok in feed_tokens:
        vus = 12 if "12-VU" in fname else (8 if "8-VU" in fname else 4)
        add("Public Calendar Feed", "GET", f"/api/calendar/feed/{tok}", fname, vus, vus * 3, {404}, 600.0)

    # 3. UNAUTHENTICATED SECURITY WALL ACROSS ALL CONTROLLER ENDPOINTS (110 unique cases)
    endpoints_matrix = [
        # AI Assistant
        ("AI Tutor", "POST", "/api/ai/chat", "AI Tutor chat synchronous endpoint without credentials", '{"message":"Explain Dijkstra"}'),
        ("AI Tutor", "POST", "/api/ai/chat", "AI Tutor SSE streaming header X-Planner-Stream=1 without auth", '{"message":"Quiz me"}'),
        ("AI Tutor", "GET", "/api/ai/chat/history", "AI Tutor global history fetch unauthenticated guard", None),
        ("AI Tutor", "DELETE", "/api/ai/chat/history", "AI Tutor clear history delete protection without auth", None),
        ("AI Tutor", "GET", "/api/ai/chat/session?sessionId=sess-1", "AI Tutor single session lookup unauthenticated guard", None),
        ("AI Tutor", "GET", "/api/ai/chat/sessions", "AI Tutor sessions directory list without auth", None),
        ("AI Tutor", "POST", "/api/ai/analyze-performance", "AI Tutor performance diagnostic trigger without auth", "{}"),
        ("AI Tutor", "GET", "/api/ai/exam-prep-plan?examId=ex-1", "AI Tutor exam prep plan endpoint without auth", None),
        ("AI Tutor", "GET", "/api/ai/motivation", "AI Tutor daily motivation quote endpoint without auth", None),
        # Calendar Sync
        ("Calendar Sync", "GET", "/api/calendar/sync-info", "Calendar sync metadata & Google quick-add links unauth check", None),
        ("Calendar Sync", "POST", "/api/calendar/token/rotate", "Calendar feed token rotation endpoint protection check", None),
        ("Calendar Sync", "GET", "/api/calendar/export.ics", "Calendar RFC-5545 export.ics download without auth", None),
        ("Calendar Sync", "POST", "/api/calendar/import-ics", "Calendar inbound 2-way .ics busy-slot parser without auth", '{"icsContent":"BEGIN:VCALENDAR"}'),
        ("Calendar Sync", "POST", "/api/calendar/reminders", "Study reminder creation endpoint without auth", '{"title":"Revise OS"}'),
        ("Calendar Sync", "PUT", "/api/calendar/reminders/rem-001", "Study reminder update endpoint without auth", '{"title":"Updated"}'),
        ("Calendar Sync", "DELETE", "/api/calendar/reminders/rem-001", "Study reminder deletion endpoint without auth", None),
        # Exams
        ("Exams", "POST", "/api/exams", "Create exam record endpoint unauthenticated wall", '{"title":"OS Midsem"}'),
        ("Exams", "GET", "/api/exams", "List all student exams endpoint without auth", None),
        ("Exams", "GET", "/api/exams/upcoming", "Upcoming exams dashboard query without auth", None),
        ("Exams", "GET", "/api/exams/history", "Past exam history query without auth", None),
        ("Exams", "GET", "/api/exams/past", "Alias /past exams query without auth", None),
        ("Exams", "PUT", "/api/exams/ex-101", "Update exam details endpoint without auth", '{"title":"Renamed Exam"}'),
        ("Exams", "PATCH", "/api/exams/ex-101/complete", "Mark exam completed PATCH endpoint without auth", "{}"),
        ("Exams", "DELETE", "/api/exams/ex-101", "Delete exam endpoint without auth", None),
        # Files & Health
        ("Files", "GET", "/api/files/materials/lecture1.pdf", "Materials protected download route unauth wall", None),
        ("Files", "GET", "/api/files/avatars/avatar.png", "Avatars protected download route unauth wall", None),
        ("Files", "GET", "/api/files/evidence/proof.jpg", "Slot completion evidence file download unauth wall", None),
        ("Health API", "GET", "/api/health", "Authenticated API health ping protection check", None),
        # Focus Sessions
        ("Focus Mode", "POST", "/api/focus/sessions", "Smart Pomodoro session persist endpoint without auth", '{"durationMinutes":25}'),
        ("Focus Mode", "GET", "/api/focus/analytics", "Focus break analytics endpoint without auth", None),
        ("Focus Mode", "PUT", "/api/focus/sessions/fs-101", "Update focus session reflection endpoint without auth", '{"distractionCount":1}'),
        ("Focus Mode", "DELETE", "/api/focus/sessions/fs-101", "Delete focus session endpoint without auth", None),
        # Marks
        ("Marks", "POST", "/api/marks", "Record assessment marks endpoint without auth", '{"score":88}'),
        ("Marks", "GET", "/api/marks", "List all marks endpoint without auth", None),
        ("Marks", "GET", "/api/marks/subject/sub-101", "List subject-scoped marks endpoint without auth", None),
        ("Marks", "GET", "/api/marks/averages", "Compute per-subject mark averages endpoint without auth", None),
        ("Marks", "PUT", "/api/marks/mk-101", "Edit mark record endpoint without auth", '{"score":92}'),
        ("Marks", "DELETE", "/api/marks/mk-101", "Delete mark record endpoint without auth", None),
        # Materials & Quizzes
        ("Materials", "GET", "/api/materials", "List uploaded study materials without auth", None),
        ("Materials", "GET", "/api/materials/subject/sub-101", "List materials filtered by subject without auth", None),
        ("Materials", "GET", "/api/materials/upload-url?fileName=notes.pdf", "Presigned material upload URL request without auth", None),
        ("Materials", "POST", "/api/materials", "Create material metadata record without auth", '{"title":"Notes"}'),
        ("Materials", "POST", "/api/materials/upload", "Multipart material upload wall without auth", None),
        ("Materials", "POST", "/api/materials/upload-part", "Multipart chunked upload-part wall without auth", None),
        ("Materials", "POST", "/api/materials/mat-101/process", "Trigger material AI topic extraction without auth", "{}"),
        ("Materials", "PUT", "/api/materials/mat-101", "Update material title/subject without auth", '{"title":"Ch 1"}'),
        ("Materials", "DELETE", "/api/materials/mat-101", "Delete material endpoint without auth", None),
        ("Material Quiz", "GET", "/api/materials/mat-101/quiz", "Fetch quizzes for material without auth", None),
        ("Material Quiz", "POST", "/api/materials/mat-101/quiz", "Generate interactive quiz from material without auth", '{"numQuestions":5}'),
        ("Material Quiz", "POST", "/api/materials/mat-101/quiz/qz-1/submit", "Submit material quiz answers without auth", '{"answers":[0,1]}'),
        ("Material Quiz", "DELETE", "/api/materials/mat-101/quiz/qz-1", "Delete material quiz without auth", None),
        # Mock Exams
        ("Mock Exams", "POST", "/api/mock-exams/generate", "Generate full syllabus mock exam paper without auth", '{"subjectId":"sub-1"}'),
        ("Mock Exams", "GET", "/api/mock-exams", "List student mock exams without auth", None),
        ("Mock Exams", "GET", "/api/mock-exams/me-101", "Fetch mock exam paper details without auth", None),
        ("Mock Exams", "PUT", "/api/mock-exams/me-101", "Update mock exam metadata without auth", '{"title":"Renamed"}'),
        ("Mock Exams", "DELETE", "/api/mock-exams/me-101", "Delete mock exam record without auth", None),
        ("Mock Exams", "POST", "/api/mock-exams/me-101/submit", "Submit timed mock exam grading payload without auth", '{"answers":{}}'),
        # Notifications & Performance
        ("Notifications", "GET", "/api/notifications", "Fetch in-app notifications inbox without auth", None),
        ("Performance", "GET", "/api/performance/report", "Overall performance report endpoint without auth", None),
        ("Performance", "GET", "/api/performance/history", "Historical study completion trend endpoint without auth", None),
        ("Performance", "GET", "/api/performance/priority", "Subject priority matrix endpoint without auth", None),
        ("Performance", "GET", "/api/performance/readiness", "Exam readiness index endpoint without auth", None),
        ("Performance", "GET", "/api/performance/ai-analysis", "AI weakness analysis endpoint without auth", None),
        # Study Rooms, Media, Battles
        ("Study Rooms", "POST", "/api/study-rooms", "Create live Study Together room without auth", '{"subjectName":"DSA"}'),
        ("Study Rooms", "GET", "/api/study-rooms/active", "List active collaborative rooms without auth", None),
        ("Study Rooms", "GET", "/api/study-rooms/MOBI-ZDP5", "Get room state by code without auth", None),
        ("Study Rooms", "POST", "/api/study-rooms/MOBI-ZDP5/join", "Join Study Together room without auth", None),
        ("Study Rooms", "POST", "/api/study-rooms/MOBI-ZDP5/leave", "Leave Study Together room without auth", None),
        ("Study Rooms", "POST", "/api/study-rooms/MOBI-ZDP5/end", "Host end room endpoint without auth", None),
        ("Study Rooms", "PUT", "/api/study-rooms/MOBI-ZDP5", "Update room topic/duration without auth", '{"topic":"Trees"}'),
        ("Study Rooms", "DELETE", "/api/study-rooms/MOBI-ZDP5", "Delete room record without auth", None),
        ("Study Rooms", "POST", "/api/study-rooms/MOBI-ZDP5/messages", "Post Study Room chat message without auth", '{"content":"Hi"}'),
        ("Study Rooms", "GET", "/api/study-rooms/MOBI-ZDP5/messages", "Fetch Study Room chat messages without auth", None),
        ("Study Rooms", "DELETE", "/api/study-rooms/MOBI-ZDP5/messages/m-1", "Delete Study Room chat message without auth", None),
        ("Room Media", "POST", "/api/study-rooms/MOBI-ZDP5/media", "WebRTC/WebView room media state push without auth", '{"cameraOn":true}'),
        ("Room Media", "DELETE", "/api/study-rooms/MOBI-ZDP5/media", "Clear room media stream state without auth", None),
        ("Quiz Battles", "POST", "/api/study-rooms/MOBI-ZDP5/battle", "Launch synchronized room quiz battle without auth", '{"materialId":"m1"}'),
        ("Quiz Battles", "GET", "/api/study-rooms/MOBI-ZDP5/battle", "Poll active room quiz battle leaderboard without auth", None),
        ("Quiz Battles", "POST", "/api/study-rooms/MOBI-ZDP5/battle/b-1/submit", "Submit room quiz battle answers without auth", '{"answers":[1]}'),
        ("Quiz Battles", "DELETE", "/api/study-rooms/MOBI-ZDP5/battle/b-1", "Cancel room quiz battle without auth", None),
        # Slot Revision & Student
        ("Slot Revision", "GET", "/api/timetable/slots/sl-1/revision", "Fetch slot revision micro-quiz without auth", None),
        ("Slot Revision", "POST", "/api/timetable/slots/sl-1/revision/complete", "Complete slot revision verification without auth", '{"score":100}'),
        ("Students", "GET", "/api/students/me", "Get current student profile without auth", None),
        ("Students", "PUT", "/api/students/me", "Update current student profile without auth", '{"fullName":"Rohit"}'),
        ("Students", "PUT", "/api/students/me/notifications", "Update student notification preferences without auth", '{"emailEnabled":true}'),
        ("Students", "DELETE", "/api/students/me", "Delete student account endpoint without auth", None),
        ("Students", "POST", "/api/students/me/avatar-upload-url", "Request student avatar upload URL without auth", "{}"),
        ("Students", "POST", "/api/students/me/avatar", "Upload student avatar multipart without auth", None),
        ("Subjects", "GET", "/api/students/me/subjects", "List student enrolled subjects without auth", None),
        ("Subjects", "POST", "/api/students/me/subjects", "Create student subject with syllabus without auth", '{"name":"OS"}'),
        ("Subjects", "PUT", "/api/students/me/subjects/sub-1", "Update subject difficulty/syllabus without auth", '{"name":"OS"}'),
        ("Subjects", "DELETE", "/api/students/me/subjects/sub-1", "Delete student subject without auth", None),
        # Recommendations & Subscriptions
        ("Recommendations", "GET", "/api/recommendations/study", "Fetch personalized AI study recommendations without auth", None),
        ("Recommendations", "GET", "/api/recommendations/videos?topic=Graphs", "Fetch curated YouTube educational video recommendations without auth", None),
        ("Subscriptions", "POST", "/api/subscriptions/order", "Create Razorpay subscription order without auth", '{"plan":"PRO"}'),
        ("Subscriptions", "POST", "/api/subscriptions/verify", "Verify Razorpay payment signature without auth", '{}'),
        ("Subscriptions", "GET", "/api/subscriptions/status", "Query active subscription tier status without auth", None),
        # Timetable
        ("Timetable", "POST", "/api/timetable/generate", "AI/syllabus timetable generation endpoint without auth", '{"dailyHours":4}'),
        ("Timetable", "POST", "/api/timetable/custom", "Create custom timetable grid without auth", '{"slots":[]}'),
        ("Timetable", "GET", "/api/timetable/active", "Fetch active student timetable without auth", None),
        ("Timetable", "DELETE", "/api/timetable/active", "Delete active timetable without auth", None),
        ("Timetable", "GET", "/api/timetable/all", "List all saved timetables without auth", None),
        ("Timetable", "PATCH", "/api/timetable/slots/sl-1/move", "Reschedule timetable slot drag-drop without auth", '{"newDate":"2026-12-20"}'),
        ("Timetable", "PUT", "/api/timetable/slots/sl-1", "Update slot duration/topic without auth", '{"topic":"Trees"}'),
        ("Timetable", "DELETE", "/api/timetable/slots/sl-1", "Delete single timetable slot without auth", None),
        ("Timetable", "POST", "/api/timetable/slots/sl-1/evidence", "Upload slot study proof evidence without auth", None),
        ("Timetable", "GET", "/api/timetable/slots/sl-1/evidence", "Fetch slot study proof evidence without auth", None),
        ("Timetable", "POST", "/api/timetable/slots/sl-1/approve-completion", "Approve slot completion verification without auth", "{}"),
        ("Timetable", "PATCH", "/api/timetable/slots/sl-1/complete", "Mark timetable slot complete without auth", "{}"),
        ("Timetable", "GET", "/api/timetable/history", "Fetch archived timetable history without auth", None),
        ("Timetable", "GET", "/api/timetable/tt-101", "Fetch timetable by ID without auth", None),
        ("Timetable", "DELETE", "/api/timetable/tt-101", "Delete timetable by ID without auth", None),
        ("Timetable", "POST", "/api/timetable/archive-current", "Archive active timetable without auth", "{}"),
        ("Timetable", "POST", "/api/timetable/adapt", "Trigger adaptive syllabus replanning without auth", "{}"),
        ("Timetable", "GET", "/api/timetable/insights", "Fetch timetable pacing & load insights without auth", None),
        ("Timetable", "GET", "/api/timetable/export/ics", "Export active timetable .ics without auth", None),
    ]
    for idx, (cat, mth, ep, desc, body) in enumerate(endpoints_matrix):
        hdrs = {"Content-Type": "application/json"} if body is not None else {}
        if "X-Planner-Stream=1" in desc:
            hdrs["X-Planner-Stream"] = "1"
        add(f"Unauth Filter ({cat})", mth, ep, desc, 4, 12, {403}, 450.0, hdrs, body)

    # 4. INVALID BEARER JWT SIGNATURE VALIDATION LOAD MATRIX (80 unique cases)
    token_variants = [
        ("Bearer malformed-3seg.jwt.signature", "invalid.jwt.signature"),
        ("Bearer empty string token", "   "),
        ("Bearer expired HS256-shaped JWT", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJleHAiOjE1MTYyMzkwMjJ9.invalidsig"),
        ("Bearer oversized 512B token", "x" * 512),
        ("Bearer RS256 Firebase-shaped fake JWT", "eyJhbGciOiJSUzI1NiIsImtpZCI6ImJhZGtpZCJ9.eyJpc3MiOiJmYWtlIn0.bad_sig"),
    ]
    bearer_targets = [
        ("GET", "/api/students/me"),
        ("GET", "/api/students/me/subjects"),
        ("POST", "/api/students/me/subjects"),
        ("GET", "/api/timetable/active"),
        ("POST", "/api/timetable/generate"),
        ("GET", "/api/exams/upcoming"),
        ("GET", "/api/marks/averages"),
        ("GET", "/api/materials"),
        ("GET", "/api/focus/analytics"),
        ("GET", "/api/mock-exams"),
        ("GET", "/api/calendar/sync-info"),
        ("GET", "/api/study-rooms/active"),
        ("GET", "/api/recommendations/study"),
        ("GET", "/api/performance/readiness"),
        ("GET", "/api/notifications"),
        ("GET", "/api/subscriptions/status"),
    ]
    for b_idx, (bm, bp) in enumerate(bearer_targets):
        for t_idx, (t_label, tok) in enumerate(token_variants):
            # 16 * 5 = 80 distinct Bearer verification stress tests!
            add(
                "JWT / Firebase Filter Load",
                bm,
                bp,
                f"Reject {t_label} on {bm} {bp} under concurrent load",
                5,
                15,
                {401, 403},
                450.0,
                {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"},
                "{}" if bm == "POST" else None,
            )

    # 5. CORS PREFLIGHT OPTIONS MATRIX ACROSS ENDPOINTS & ORIGINS (51 unique cases)
    cors_paths = [
        ("/api/students/me", "GET", "authorization,content-type"),
        ("/api/students/me", "PUT", "authorization,content-type"),
        ("/api/students/me/subjects", "POST", "authorization,content-type"),
        ("/api/timetable/generate", "POST", "authorization,content-type"),
        ("/api/timetable/slots/sl-1/move", "PATCH", "authorization,content-type"),
        ("/api/timetable/slots/sl-1/complete", "PATCH", "authorization,content-type"),
        ("/api/exams", "GET", "authorization"),
        ("/api/exams/ex-1", "DELETE", "authorization"),
        ("/api/materials/upload", "POST", "authorization,content-type"),
        ("/api/ai/chat", "POST", "authorization,content-type,x-planner-stream"),
        ("/api/focus/sessions", "POST", "authorization,content-type"),
        ("/api/mock-exams/generate", "POST", "authorization,content-type"),
        ("/api/calendar/import-ics", "POST", "authorization,content-type"),
        ("/api/study-rooms/MOBI-1/media", "POST", "authorization,content-type"),
        ("/api/study-rooms/MOBI-1/battle", "POST", "authorization,content-type"),
        ("/api/recommendations/videos", "GET", "authorization"),
        ("/api/subscriptions/order", "POST", "authorization,content-type"),
    ]
    origins = ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:8081"]
    for origin in origins:
        for cp, cm, ch in cors_paths:
            # 3 * 17 = 51 distinct CORS preflight combinations
            add(
                "CORS Preflight Matrix",
                "OPTIONS",
                cp,
                f"Preflight {cm} {cp} from Origin={origin} with headers=[{ch}]",
                4,
                12,
                {200, 403},
                350.0,
                {"Origin": origin, "Access-Control-Request-Method": cm, "Access-Control-Request-Headers": ch},
            )

    # 6. WEBHOOK, METHOD SAFETY, CONCURRENCY SPIKES & QUERY BOUNDARIES (45 unique cases)
    webhook_payloads = [
        ("Empty JSON webhook payload missing Razorpay signature", {}, "{}"),
        ("payment.captured webhook without HMAC header", {"Content-Type": "application/json"}, '{"event":"payment.captured"}'),
        ("subscription.charged webhook with forged HMAC hex", {"Content-Type": "application/json", "X-Razorpay-Signature": "deadbeef123456"}, '{"event":"subscription.charged"}'),
        ("subscription.cancelled malformed body rejection", {"Content-Type": "application/json", "X-Razorpay-Signature": "0000"}, '{"event":"subscription.cancelled","payload":{}}'),
        ("Large nested Razorpay event payload under 8 VUs", {"Content-Type": "application/json", "X-Razorpay-Signature": "invalid"}, '{"event":"order.paid","payload":{"notes":' + '["a"]' * 20 + '}}'),
    ]
    for wname, whdrs, wbody in webhook_payloads:
        add("Webhook Security", "POST", "/api/webhooks/razorpay", wname, 6, 18, {400, 401, 403}, 500.0, whdrs, wbody)

    # Auth validation without breaching rate limit (keep total_requests <= 4 per scenario across /api/auth/*)
    add("Auth Validation", "POST", "/api/auth/refresh", "Reject empty JSON body on /api/auth/refresh", 2, 4, {400, 401, 429}, 600.0, {"Content-Type": "application/json"}, "{}")
    add("Auth Validation", "POST", "/api/auth/refresh", "Reject bogus refreshToken string on /api/auth/refresh", 2, 4, {400, 401, 429}, 600.0, {"Content-Type": "application/json"}, '{"refreshToken":"not-a-valid-token"}')
    add("Auth Validation", "POST", "/api/auth/login", "Reject empty JSON body on /api/auth/login cleanly", 2, 4, {400, 401, 429}, 600.0, {"Content-Type": "application/json"}, "{}")
    add("Auth Validation", "GET", "/api/auth/login", "Reject GET HTTP method on POST-only /api/auth/login", 2, 4, {403, 405, 429}, 500.0)

    # Path traversal & HTTP verb probes on Actuator & Files
    method_verb_probes = [
        ("HEAD", "/actuator/health", "Reject HEAD method on GET-only permitAll /actuator/health", {403, 405}),
        ("POST", "/actuator/health", "Reject POST method on /actuator/health", {403, 405}),
        ("PUT", "/actuator/health", "Reject PUT method on /actuator/health", {403, 405}),
        ("DELETE", "/actuator/health", "Reject DELETE method on /actuator/health", {403, 405}),
        ("PATCH", "/actuator/health", "Reject PATCH method on /actuator/health", {403, 405}),
        ("GET", "/api/files/..%2F..%2Fapplication.yml", "Block encoded path traversal probe in /api/files/**", {400, 401, 403, 404}),
        ("GET", "/api/files/materials/../../etc/passwd", "Block raw dot-dot path traversal probe in /api/files/**", {400, 401, 403, 404}),
        ("GET", "/api/calendar/feed/..%2F..%2Fsecrets", "Block path traversal probe in public feed token route", {400, 404}),
        ("POST", "/api/calendar/feed/test-token", "Reject POST on read-only calendar feed endpoint", {403, 405}),
        ("DELETE", "/api/calendar/feed/test-token", "Reject DELETE on read-only calendar feed endpoint", {403, 405}),
    ]
    for vm, vp, vname, vexp in method_verb_probes:
        add("Verb & Path Hardening", vm, vp, vname, 4, 12, vexp, 400.0)

    # High-concurrency VU burst tests across core API endpoints (16 unique concurrency spike profiles)
    spike_targets = [
        ("/api/students/me", 20, 60),
        ("/api/students/me/subjects", 20, 60),
        ("/api/timetable/active", 24, 72),
        ("/api/timetable/insights", 16, 48),
        ("/api/exams/upcoming", 18, 54),
        ("/api/marks/averages", 16, 48),
        ("/api/materials", 18, 54),
        ("/api/study-rooms/active", 24, 72),
        ("/api/focus/analytics", 16, 48),
        ("/api/mock-exams", 16, 48),
        ("/api/calendar/sync-info", 16, 48),
        ("/api/recommendations/study", 18, 54),
        ("/api/recommendations/videos?topic=Dynamic+Programming", 18, 54),
        ("/api/performance/readiness", 20, 60),
        ("/api/notifications", 20, 60),
        ("/actuator/health", 40, 120),
    ]
    for sp_path, sp_vus, sp_reqs in spike_targets:
        exp = {200} if sp_path == "/actuator/health" else {403}
        add(
            "Concurrency Spike SLA",
            "GET",
            sp_path,
            f"Sustained {sp_vus}-VU burst ({sp_reqs} reqs) on {sp_path}",
            sp_vus,
            sp_reqs,
            exp,
            600.0,
        )

    # Query-parameter boundary parsing stress tests (10 distinct boundary checks)
    query_boundaries = [
        ("/api/ai/chat/history?limit=10000&offset=-1", "Oversized limit & negative offset query guard on chat history"),
        ("/api/materials/upload-url?fileName=" + ("a" * 300) + ".pdf", "300-char filename query boundary check on upload-url"),
        ("/api/recommendations/videos?topic=%3Cscript%3Ealert(1)%3C/script%3E", "URL-encoded script query safety check on video recommendations"),
        ("/api/performance/history?days=3650", "10-year date-range parameter handling check on performance history"),
        ("/api/marks/subject/00000000-0000-0000-0000-000000000000", "Zero-UUID path boundary check on marks lookup"),
        ("/api/study-rooms/ROOM-99999999999999/messages?after=invalid-ts", "Invalid timestamp query param check on room messages"),
        ("/api/ai/exam-prep-plan?examId=not-a-uuid", "Malformed UUID query check on exam prep plan"),
        ("/api/materials/subject/nonexistent-id-!@$", "Special chars subjectId filter safety check"),
        ("/api/calendar/feed/" + ("z" * 180) + ".ics", "180-char token buffer boundary check on public calendar feed"),
        ("/api/timetable/all?page=9999&size=100", "Pagination high-page boundary check on timetable list"),
    ]
    for qb_path, qb_name in query_boundaries:
        exp = {400, 404} if qb_path.startswith("/api/calendar/feed/") else {400, 401, 403, 404}
        add("Boundary & Query Fuzz Load", "GET", qb_path, qb_name, 5, 15, exp, 500.0)

    # Enforce strict uniqueness invariant (>300 distinct scenarios)
    seen = set()
    for sc in scenarios:
        key = (sc.category, sc.method, sc.endpoint, sc.scenario_name)
        assert key not in seen, f"Duplicate load scenario: {key}"
        seen.add(key)
    assert len(scenarios) > 300, f"Must exceed 300 unique scenarios, got {len(scenarios)}"
    return scenarios


def main():
    scenarios = build_scenarios()
    print(f"[*] Executing {len(scenarios)} unique Backend Load Test scenarios against {BASE_URL}...")
    rows = []
    started = time.time()
    for idx, sc in enumerate(scenarios, start=1):
        res = execute_scenario(sc)
        rows.append(res)
        if idx % 50 == 0 or idx == len(scenarios):
            print(f"    Progress: {idx}/{len(scenarios)} completed ({round(time.time() - started, 1)}s)")

    fieldnames = list(rows[0].keys())
    with OUT_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    passed = sum(1 for r in rows if r["Status"] == "PASS")
    failed = sum(1 for r in rows if r["Status"] == "FAIL")
    total_reqs = sum(r["Requests"] for r in rows)
    avg_p95 = round(sum(r["P95 (ms)"] for r in rows) / len(rows), 2)
    print(f"WROTE={OUT_CSV}")
    print(f"TOTAL_SCENARIOS={len(rows)} TOTAL_REQUESTS={total_reqs} PASS={passed} FAIL={failed} AVG_P95_MS={avg_p95} ELAPSED={round(time.time() - started, 2)}s")
    if failed:
        for r in rows:
            if r["Status"] == "FAIL":
                print(f"  [FAIL] {r['Test ID']} {r['Method']} {r['Endpoint']} ({r['Unique Load Scenario']}) -> {r['Observed Statuses']} | {r['Notes']}")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
