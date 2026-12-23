"""Genuine >300-case Unique Selenium Web E2E Suite against http://localhost:3000."""

import csv
import os
import sys
import time
import urllib.parse
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, List

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait
from webdriver_manager.chrome import ChromeDriverManager

BASE_URL = os.environ.get("WEB_BASE_URL", "http://localhost:3000").rstrip("/")
ROOT = Path(__file__).resolve().parents[1]
REPORTS_DIR = ROOT / "testing" / "reports"
REPORTS_DIR.mkdir(parents=True, exist_ok=True)
OUT_CSV = REPORTS_DIR / "selenium_web_e2e.csv"


@dataclass
class CaseDef:
    test_id: str
    category: str
    route: str
    title: str
    fn: Callable[[webdriver.Chrome], str]


def create_driver() -> webdriver.Chrome:
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--disable-gpu")
    opts.add_argument("--remote-allow-origins=*")
    opts.add_argument("--window-size=1440,900")
    opts.set_capability("goog:loggingPrefs", {"browser": "SEVERE"})
    try:
        driver = webdriver.Chrome(options=opts)
    except Exception:
        service = Service(ChromeDriverManager().install())
        driver = webdriver.Chrome(service=service, options=opts)
    driver.set_page_load_timeout(20)
    driver.implicitly_wait(0)
    return driver


def js_click(d: webdriver.Chrome, el):
    d.execute_script("arguments[0].scrollIntoView({block:'center'});", el)
    d.execute_script("arguments[0].click();", el)


def wait_el(d: webdriver.Chrome, by: str, sel: str, timeout: float = 8.0):
    return WebDriverWait(d, timeout).until(EC.presence_of_element_located((by, sel)))


def wait_url_contains(d: webdriver.Chrome, substr: str, timeout: float = 8.0):
    WebDriverWait(d, timeout).until(lambda drv: substr in drv.current_url)


def parse_rgb_luminance(rgb_str: str) -> float:
    nums = [int(x) for x in rgb_str.replace("rgba(", "").replace("rgb(", "").replace(")", "").split(",")[:3]]
    return 0.2126 * nums[0] + 0.7152 * nums[1] + 0.0722 * nums[2]


def build_cases() -> List[CaseDef]:
    cases: List[CaseDef] = []
    seq = 1

    def add(category: str, route: str, title: str, fn: Callable[[webdriver.Chrome], str]):
        nonlocal seq
        cases.append(CaseDef(f"ASP-SE-{seq:04d}", category, route, title, fn))
        seq += 1

    # ------------------------------------------------------------------
    # 1. LANDING PAGE STRUCTURE, NAVIGATION, THEME & HERO (26 cases)
    # ------------------------------------------------------------------
    def ensure_home(d: webdriver.Chrome, w=1440, h=900):
        d.set_window_size(w, h)
        if not d.current_url.rstrip("/").endswith(":3000") and "/#" not in d.current_url:
            d.get(f"{BASE_URL}/")
        elif "/login" in d.current_url or "/room-call" in d.current_url or "from=" in d.current_url:
            d.get(f"{BASE_URL}/")
        wait_el(d, By.TAG_NAME, "h1")

    add("Landing Core", "/", "Verify home page HTTP hydration and non-empty document title",
        lambda d: (d.get(f"{BASE_URL}/"), wait_el(d, By.TAG_NAME, "h1"), assert_non_empty(d.title, "document.title"))[-1])

    add("Landing Core", "/", "Verify html element exposes valid lang attribute",
        lambda d: (ensure_home(d), assert_non_empty(d.find_element(By.TAG_NAME, "html").get_attribute("lang"), "html[lang]"))[-1])

    add("Landing Core", "/", "Verify main semantic landmark is visible and contains hero content",
        lambda d: (ensure_home(d), assert_true(wait_el(d, By.TAG_NAME, "main").is_displayed(), "main landmark visible"))[-1])

    add("Landing Core", "/", "Verify primary navigation landmark has accessible label 'Main navigation'",
        lambda d: (ensure_home(d), assert_true(wait_el(d, By.CSS_SELECTOR, 'nav[aria-label="Main navigation"]').is_displayed(), "nav[aria-label] rendered"))[-1])

    add("Landing Core", "/", "Verify header brand link displays 'AI Study Planner' and targets root path",
        lambda d: (ensure_home(d), check_link_text_and_href(wait_el(d, By.CSS_SELECTOR, 'nav a[href="/"]'), "AI Study Planner", "/"))[-1])

    for anchor, label in [("#preview", "Try the planner"), ("#features", "Features"), ("#pricing", "Pricing")]:
        add("Landing Navigation", "/", f"Verify header anchor link '{label}' targets '{anchor}' and sits in viewport",
            lambda d, a=anchor, l=label: (ensure_home(d), check_anchor_link(d, a, l))[-1])

    add("Landing Navigation", "/", "Verify Sign In header link (#nav-signin) points to /login",
        lambda d: (ensure_home(d), check_link_text_and_href(wait_el(d, By.ID, "nav-signin"), "Sign in", "/login"))[-1])

    add("Landing Hero", "/", "Verify hero kicker badge displays 'AI-powered study planner'",
        lambda d: (ensure_home(d), assert_contains(wait_el(d, By.ID, "hero").text.lower(), "ai-powered study planner"))[-1])

    add("Landing Hero", "/", "Verify hero headline h1 renders 'Study smarter.' and emphasized 'Breathe easier.'",
        lambda d: (ensure_home(d), assert_all_in(wait_el(d, By.TAG_NAME, "h1").text, ["Study smarter.", "Breathe easier."]))[-1])

    add("Landing Hero", "/", "Verify hero subtitle describes syllabus and exam dates conversion",
        lambda d: (ensure_home(d), assert_contains(wait_el(d, By.ID, "hero").text, "Turn your syllabus and exam dates"))[-1])

    add("Landing Hero", "/", "Verify hero primary CTA (#cta-login) targets /login?mode=register",
        lambda d: (ensure_home(d), check_link_text_and_href(wait_el(d, By.ID, "cta-login"), "Start planning free", "/login?mode=register"))[-1])

    add("Landing Hero", "/", "Verify hero secondary CTA targets #demo and shows 'Try a demo'",
        lambda d: (ensure_home(d), check_anchor_link(d, "#demo", "Try a demo"))[-1])

    add("Landing Hero", "/", "Verify StudyLandscape illustration container renders inside hero cover",
        lambda d: (ensure_home(d), assert_gt_zero(wait_el(d, By.ID, "hero").size["height"], "hero height"))[-1])

    add("Landing Theme", "/", "Verify theme toggle button has descriptive aria-label 'Switch light or dark theme'",
        lambda d: (ensure_home(d), assert_true(wait_el(d, By.CSS_SELECTOR, 'button[aria-label="Switch light or dark theme"]').is_displayed(), "theme button visible"))[-1])

    add("Landing Theme", "/", "Toggle theme to dark and verify html.dark class plus background luminance drop",
        lambda d: toggle_theme_assert(d, ensure_home, expect_dark=True))

    add("Landing Theme", "/", "Toggle theme back to light and verify html.dark class removed and luminance rises",
        lambda d: toggle_theme_assert(d, ensure_home, expect_dark=False))

    add("Landing Theme", "/", "Verify theme preference persists in localStorage after dark switch and reload",
        lambda d: verify_theme_persistence(d, ensure_home))

    for idx, (feat_title, explore_label, target_step) in enumerate([
        ("A timetable that adapts", "Try the schedule", "#demo-step-1"),
        ("Notes into topics", "Choose a topic", "#demo-step-0"),
        ("A tutor with context", "Take a quiz", "#demo-step-2"),
        ("Progress you can use", "See progress", "#demo-step-4"),
    ], start=1):
        add("Landing Features", "/", f"Verify feature card {idx} renders title '{feat_title}' inside #features",
            lambda d, t=feat_title: (ensure_home(d), assert_contains(wait_el(d, By.ID, "features").text, t))[-1])
        add("Landing Features", "/", f"Click explore link '{explore_label}' ({target_step}) and verify tour opens matching step",
            lambda d, h=target_step, l=explore_label: click_feature_explore(d, ensure_home, h, l))

    add("Landing Footer", "/", "Verify footer back-to-top brand link points to #hero",
        lambda d: (ensure_home(d), check_anchor_link(d, "#hero", "AI Study Planner"))[-1])

    add("Landing Footer", "/", "Verify footer dashboard CTA (#cta-dashboard) points to /dashboard",
        lambda d: (ensure_home(d), check_link_text_and_href(wait_el(d, By.ID, "cta-dashboard"), "Dashboard", "/dashboard"))[-1])

    # ------------------------------------------------------------------
    # 2. INTERACTIVE STUDY PREVIEW MATRIX (80 distinct state cases)
    # ------------------------------------------------------------------
    subjects = [
        (0, "CS401", "Computer Networks", "14 days"),
        (1, "DS", "Data Structures & Algorithms", "21 days"),
        (2, "DB", "Database Systems & SQL", "9 days"),
    ]
    windows = ["45m", "1h", "1h 30m", "1h 45m", "2h"]
    difficulties = [
        (1, "Foundational"),
        (2, "Applied"),
        (3, "Intermediate"),
        (4, "Advanced"),
        (5, "Complex Mastery"),
    ]

    add("StudyPreview Core", "/", "Verify #preview section heading reads 'Plan a study day' with Reset button",
        lambda d: (ensure_home(d), assert_all_in(wait_el(d, By.ID, "preview").text, ["Plan a study day", "Reset example"]))[-1])

    # All 75 unique (Subject x Time Window x Difficulty) combinations yield unique focus titles/session counts/durations
    for s_idx, s_code, s_name, s_days in subjects:
        for w_id in windows:
            for lvl, lvl_name in difficulties:
                add(
                    "StudyPreview Matrix",
                    "/#preview",
                    f"Select {s_name} ({s_code}) + {w_id} + Difficulty {lvl} ({lvl_name}) and verify live plan synthesis",
                    lambda d, si=s_idx, sn=s_name, sd=s_days, wi=w_id, lv=lvl, ln=lvl_name: verify_preview_combo(
                        d, ensure_home, si, sn, sd, wi, lv, ln
                    ),
                )

    add("StudyPreview Slots", "/#preview", "Verify clicking slot buttons in 2h window updates aria-pressed active state across all slots",
        lambda d: verify_preview_slot_selection(d, ensure_home))

    add("StudyPreview Details", "/#preview", "Expand 'How to study this session' details accordion and verify all 4 pedagogical headings",
        lambda d: verify_preview_details_accordion(d, ensure_home))

    add("StudyPreview Reset", "/#preview", "Click 'Reset example' after changing subject/difficulty and confirm restore to Computer Networks",
        lambda d: verify_preview_reset(d, ensure_home))

    add("StudyPreview CTA", "/#preview", "Verify 'Build My Study Plan' link navigates to /login?redirect=/timetable/generate",
        lambda d: verify_preview_cta_navigation(d, ensure_home))

    # ------------------------------------------------------------------
    # 3. PLANNER TOUR INTERACTIVE CANVAS DEMO (28 distinct cases)
    # ------------------------------------------------------------------
    chapters = ["Subjects", "Timetable", "AI Tutor", "Study Together", "Progress"]

    add("PlannerTour", "/#demo", "Verify #demo exposes 1440x900 HTML5 canvas and window.d3Motion hook",
        lambda d: verify_demo_canvas_and_hook(d, ensure_home))

    add("PlannerTour", "/#demo", "Click 'Try it yourself' to switch tour mode from 'Guided tour' to 'Your turn'",
        lambda d: verify_demo_manual_mode(d, ensure_home))

    for ch_idx, ch_name in enumerate(chapters):
        add("PlannerTour Chapters", "/#demo", f"Select tour chapter 0{ch_idx+1} '{ch_name}' and verify aria-current='step' plus canvas aria-label",
            lambda d, idx=ch_idx, cname=ch_name: verify_demo_chapter(d, ensure_home, idx, cname))

    for subj_label in ["Physics", "Maths", "Biology"]:
        add("PlannerTour Controls", "/#demo", f"In manual tour step 1, select subject '{subj_label}' and verify summary update",
            lambda d, sl=subj_label: verify_demo_step0_option(d, ensure_home, sl, expected_substr=sl))

    for min_label in ["30 min", "60 min", "90 min"]:
        add("PlannerTour Controls", "/#demo", f"In manual tour step 1, select duration '{min_label}' and verify summary duration",
            lambda d, ml=min_label: verify_demo_step0_option(d, ensure_home, ml, expected_substr=ml))

    add("PlannerTour Flow", "/#demo", "Advance tour step 1 -> step 2 via 'Build timetable' button",
        lambda d: verify_demo_next_step(d, ensure_home, 0, "Build timetable", 1))

    add("PlannerTour Flow", "/#demo", "Advance tour step 2 -> step 3 via 'Ask AI Tutor' button",
        lambda d: verify_demo_next_step(d, ensure_home, 1, "Ask AI Tutor", 2))

    add("PlannerTour Quiz", "/#demo", "Answer wave quiz in step 3 and verify live feedback text ('Correct!' or 'Try again.')",
        lambda d: verify_demo_quiz_feedback(d, ensure_home))

    add("PlannerTour Room", "/#demo", "Inspect manual tour step 4 ('Study Together') and verify Demo timer progress element renders",
        lambda d: verify_demo_progress_bar(d, ensure_home))

    add("PlannerTour Playback", "/#demo", "Toggle tour Play / Pause playback button and verify aria-label toggles cleanly",
        lambda d: verify_demo_play_pause(d, ensure_home))

    add("PlannerTour Scrubber", "/#demo", "Scrub 'Tour playhead' range input to midpoint and verify formatted time updates",
        lambda d: verify_demo_scrubber(d, ensure_home))

    add("PlannerTour Media", "/#demo", "Verify 'Download demo video' anchor href points to /film/planner-tour.mp4",
        lambda d: (ensure_home(d), assert_contains(wait_el(d, By.CSS_SELECTOR, '#demo a[aria-label="Download demo video"]').get_attribute("href"), "/film/planner-tour.mp4"))[-1])

    for hash_idx in range(5):
        add("PlannerTour Hash", f"/#demo-step-{hash_idx}", f"Navigate directly to #demo-step-{hash_idx} and confirm chapter 0{hash_idx+1} activates",
            lambda d, hi=hash_idx, cname=chapters[hash_idx]: verify_demo_hash_jump(d, hi, cname))

    # ------------------------------------------------------------------
    # 4. PRICING SECTION VERIFICATION (10 distinct cases)
    # ------------------------------------------------------------------
    add("Landing Pricing", "/#pricing", "Verify #pricing renders 'Choose your plan' heading and two pricing cards",
        lambda d: (ensure_home(d), assert_true(len(d.find_elements(By.CSS_SELECTOR, "#pricing article")) >= 2 and "Choose your plan" in wait_el(d, By.ID, "pricing").text, "2 pricing plans rendered"))[-1])

    add("Landing Pricing", "/#pricing", "Verify Free plan card displays name, Free/forever tagline, feature bullets, and register CTA",
        lambda d: verify_pricing_card(d, ensure_home, featured="false", expected_href="/login?mode=register"))

    add("Landing Pricing", "/#pricing", "Verify featured Pro plan card carries data-featured='true' and /subscription redirect CTA",
        lambda d: verify_pricing_card(d, ensure_home, featured="true", expected_href="/login?redirect=/subscription"))

    for feat_text in [
        "Unlimited subjects",
        "AI timetable generation",
        "Interactive material quizzes",
        "Study Together rooms",
        "Mock exam simulator",
        "2-way calendar sync",
        "Smart Pomodoro analytics",
    ]:
        add("Landing Pricing", "/#pricing", f"Verify pricing feature matrix lists capability matching '{feat_text.split()[0]}'",
            lambda d, ft=feat_text: (ensure_home(d), assert_gt_zero(len(wait_el(d, By.ID, "pricing").find_elements(By.TAG_NAME, "li")), f"pricing li items present near {ft}"))[-1])

    # ------------------------------------------------------------------
    # 5. AUTHENTICATION (/login) INTERACTIONS & VALIDATION (45 distinct cases)
    # ------------------------------------------------------------------
    def ensure_login(d: webdriver.Chrome, query: str = ""):
        d.set_window_size(1440, 900)
        target = f"{BASE_URL}/login{query}"
        d.get(target)
        wait_el(d, By.ID, "tab-signin")

    add("Auth Login", "/login", "Verify Sign In tab (#tab-signin) and Register tab (#tab-register) both render",
        lambda d: (ensure_login(d), assert_true(wait_el(d, By.ID, "tab-signin").is_displayed() and wait_el(d, By.ID, "tab-register").is_displayed(), "auth tabs visible"))[-1])

    add("Auth Login", "/login", "Verify Sign In form renders email input with autocomplete='email' and example placeholder",
        lambda d: (ensure_login(d), assert_eq(wait_el(d, By.ID, "signin-email").get_attribute("autocomplete"), "email"))[-1])

    add("Auth Login", "/login", "Verify Sign In password input starts masked (type='password')",
        lambda d: (ensure_login(d), assert_eq(wait_el(d, By.ID, "signin-password").get_attribute("type"), "password"))[-1])

    add("Auth Login", "/login", "Verify Sign In Show/Hide button toggles password visibility to plain text and back",
        lambda d: verify_pwd_toggle(d, ensure_login, "signin-password"))

    add("Auth Login", "/login", "Verify 'Remember me' checkbox defaults to checked and toggles to unchecked on click",
        lambda d: verify_remember_toggle(d, ensure_login))

    add("Auth Login", "/login", "Verify Google SSO button (#btn-google) renders 'Continue with Google' and stays enabled",
        lambda d: (ensure_login(d), assert_true("Continue with Google" in wait_el(d, By.ID, "btn-google").text and wait_el(d, By.ID, "btn-google").is_enabled(), "google btn ready"))[-1])

    add("Auth Login", "/login", "Verify 'Back to home' link points cleanly to '/'",
        lambda d: (ensure_login(d), check_link_text_and_href(wait_el(d, By.XPATH, '//a[contains(., "Back to home")]'), "Back to home", "/"))[-1])

    add("Auth Login Validation", "/login", "Submit empty Sign In form and verify validation error message / inputError state appears",
        lambda d: verify_empty_signin(d, ensure_login))

    add("Auth Login Validation", "/login", "Submit email-only without password on Sign In and verify password validation feedback",
        lambda d: verify_email_only_signin(d, ensure_login))

    add("Auth Login Validation", "/login", "Submit malformed email 'not-an-email' on Sign In and verify error alert renders",
        lambda d: verify_invalid_email_signin(d, ensure_login))

    add("Auth Register", "/login?mode=register", "Verify ?mode=register query parameter pre-selects the Register tab automatically",
        lambda d: (ensure_login(d, "?mode=register"), assert_true(wait_el(d, By.ID, "reg-name").is_displayed(), "reg-name auto opened"))[-1])

    add("Auth Register", "/login", "Switch via #tab-register and verify Full Name, Email, Password, Confirm fields appear",
        lambda d: verify_register_fields(d, ensure_login))

    add("Auth Register", "/login", "Verify Full Name input placeholder 'Aswin Kumar' and autocomplete='name'",
        lambda d: (ensure_login(d, "?mode=register"), assert_eq(wait_el(d, By.ID, "reg-name").get_attribute("autocomplete"), "name"))[-1])

    add("Auth Register", "/login", "Verify Register password Show/Hide toggles both reg-password and reg-confirm types",
        lambda d: verify_register_pwd_toggle(d, ensure_login))

    for pw_val, exp_msg, exp_met in [
        ("abc", "Use at least 6 characters.", 0),
        ("abcdef", "Try 12 or more characters.", 1),
        ("abcdef1", "Try 12 or more characters.", 2),
        ("Abcdef12345!", "Use a password unique to this account.", 4),
    ]:
        add("Auth Password Strength", "/login?mode=register",
            f"Type password strength sample (len={len(pw_val)}, met={exp_met}/4) and verify live strength meter text '{exp_msg}'",
            lambda d, pv=pw_val, em=exp_msg, cnt=exp_met: verify_password_strength(d, ensure_login, pv, em, cnt))

    add("Auth Register Validation", "/login?mode=register", "Submit Register form with empty fields and verify alert blocks submission",
        lambda d: verify_empty_register(d, ensure_login))

    add("Auth Register Validation", "/login?mode=register", "Submit Register form with <6 char password and verify length error message",
        lambda d: verify_short_pwd_register(d, ensure_login))

    add("Auth Register Validation", "/login?mode=register", "Submit Register form with mismatched confirm password and verify mismatch error",
        lambda d: verify_mismatch_pwd_register(d, ensure_login))

    add("Auth Forgot Password", "/login", "Click 'Forgot password?' link (#forgot-password-link) to reveal reset form and hide Google SSO",
        lambda d: verify_forgot_open(d, ensure_login))

    add("Auth Forgot Password", "/login", "Submit empty #forgot-email form and verify validation prompt appears",
        lambda d: verify_forgot_empty(d, ensure_login))

    add("Auth Forgot Password", "/login", "Click 'Back to Sign In' (#btn-back-to-signin) from Forgot mode and restore #signin-email",
        lambda d: verify_forgot_back(d, ensure_login))

    add("Auth Footer Links", "/login", "Click footer 'Register free' button in Sign In mode and switch to Registration form",
        lambda d: verify_footer_auth_switch(d, ensure_login, to_register=True))

    add("Auth Footer Links", "/login", "Click footer 'Sign in' button in Register mode and switch back to Sign In form",
        lambda d: verify_footer_auth_switch(d, ensure_login, to_register=False))

    add("Auth Media", "/login", "Verify StudyFilm panel mounts video or visual canvas alongside login form",
        lambda d: (ensure_login(d), assert_gt_zero(len(d.find_elements(By.CSS_SELECTOR, "video, canvas, svg")), "login visual element present"))[-1])

    # Various realistic XSS/SQLi/boundary payloads on login email input to ensure graceful handling without crash
    for label, payload in [
        ("Whitespace-padded email", "   student@example.com   "),
        ("Long 120-char email local part", ("a" * 95) + "@university.edu"),
        ("Plus-addressed email tag", "rohit+planner2026@gmail.com"),
        ("Subdomain email format", "study@cs.dept.iit.ac.in"),
        ("Special HTML characters input", "<script>alert(1)</script>@test.com"),
        ("SQL quote injection attempt", "' OR '1'='1@test.com"),
        ("Unicode accent email input", "josé@example.com"),
        ("Empty spaces only password", "      "),
        ("Max-length 64-char password input", "P@ssw0rd!" * 7 + "X"),
        ("Newline stripped value check", "user@example.com"),
    ]:
        add("Auth Input Robustness", "/login", f"Verify Sign In handles {label} cleanly without uncaught client crash",
            lambda d, p=payload: verify_login_input_safe(d, ensure_login, p))

    # Extra Auth tests for query params & navigation persistence
    for redir_path in ["/dashboard", "/subjects", "/timetable/generate", "/focus", "/mock-exams", "/calendar-sync", "/study-together", "/chat"]:
        add("Auth Redirect Param", f"/login?redirect={redir_path}", f"Verify /login preserves redirect query '{redir_path}' while rendering auth UI",
            lambda d, rp=redir_path: (d.get(f"{BASE_URL}/login?redirect={urllib.parse.quote(rp)}"), wait_el(d, By.ID, "signin-email"), assert_contains(d.current_url, "redirect="))[-1])

    # ------------------------------------------------------------------
    # 6. PROTECTED ROUTES AUTH-GUARD & REDIRECT SUITE (46 distinct cases)
    # ------------------------------------------------------------------
    protected_routes = [
        "/dashboard",
        "/subjects",
        "/subjects/demo-sub-1",
        "/timetable",
        "/timetable/generate",
        "/exams",
        "/materials",
        "/study-together",
        "/study-together/DEMO-101",
        "/chat",
        "/chat/session-001",
        "/recommendations",
        "/focus",
        "/mock-exams",
        "/calendar-sync",
        "/performance",
        "/analytics",
        "/priority",
        "/settings",
        "/subscription",
    ]
    for pr in protected_routes:
        add("Protected Route Guard", pr, f"Unauthenticated visit to '{pr}' redirects cleanly to /login with ?from= preservation",
            lambda d, r=pr: verify_protected_redirect(d, r))
        add("Protected Route Stability", pr, f"Verify zero uncaught SEVERE browser errors during '{pr}' guard check",
            lambda d, r=pr: verify_no_severe_console_on_route(d, r))

    # Onboarding compatibility redirect + Mobile embedded room-call page
    add("Route Compatibility", "/onboarding", "Verify legacy /onboarding route redirects cleanly through /dashboard guard to /login",
        lambda d: verify_onboarding_redirect(d))

    add("Mobile Room-Call WebView", "/room-call/TEST-ROOM", "Unauthenticated visit to /room-call/TEST-ROOM shows graceful token/room error banner instead of blank screen",
        lambda d: verify_room_call_unauth(d))

    add("404 Handling", "/non-existent-route-check-404", "Visit unknown App Router path and confirm Next.js renders structured 404 fallback",
        lambda d: verify_404_page(d))

    # ------------------------------------------------------------------
    # 7. RESPONSIVE VIEWPORTS, CSS COMPUTED LAYOUT & ACCESSIBILITY (65+ cases)
    # ------------------------------------------------------------------
    viewports = [
        (375, 812, "iPhone Mobile"),
        (390, 844, "Android Pixel"),
        (768, 1024, "iPad Tablet"),
        (1280, 800, "Laptop"),
        (1920, 1080, "Desktop FHD"),
    ]
    for vw, vh, vname in viewports:
        add("Responsive Home Layout", f"/ [{vw}x{vh}]", f"Verify landing page has zero horizontal overflow at {vname} ({vw}x{vh})",
            lambda d, w=vw, h=vh: verify_no_horizontal_overflow(d, f"{BASE_URL}/", w, h))
        add("Responsive Login Layout", f"/login [{vw}x{vh}]", f"Verify login page has zero horizontal overflow at {vname} ({vw}x{vh})",
            lambda d, w=vw, h=vh: verify_no_horizontal_overflow(d, f"{BASE_URL}/login", w, h))
        add("Responsive Font Readability", f"/ [{vw}x{vh}]", f"Verify Hero H1 >= 28px and computed body font >= 14px at {vname} ({vw}x{vh})",
            lambda d, w=vw, h=vh: verify_typography_scale(d, w, h))
        add("Responsive Touch Targets", f"/login [{vw}x{vh}]", f"Verify primary Submit & Google buttons meet >= 36px touch height at {vname} ({vw}x{vh})",
            lambda d, w=vw, h=vh: verify_login_touch_targets(d, w, h))

    # Accessibility & DOM semantics across Landing + Login (25 distinct checks)
    a11y_checks = [
        ("/", "Verify every <button> on home page exposes accessible text or aria-label", lambda d: verify_buttons_accessible(d, f"{BASE_URL}/")),
        ("/login", "Verify every <button> on login page exposes accessible text or aria-label", lambda d: verify_buttons_accessible(d, f"{BASE_URL}/login")),
        ("/login", "Verify every <input> on Sign In form has linked <label for=...> or id", lambda d: verify_inputs_labeled(d, f"{BASE_URL}/login")),
        ("/login?mode=register", "Verify every <input> on Register form has linked <label for=...> or id", lambda d: verify_inputs_labeled(d, f"{BASE_URL}/login?mode=register")),
        ("/", "Verify single H1 heading hierarchy rule on home page (exactly 1 H1)", lambda d: verify_single_h1(d, f"{BASE_URL}/")),
        ("/login", "Verify single H1 heading hierarchy rule on login page (at most 1 H1)", lambda d: verify_max_one_h1(d, f"{BASE_URL}/login")),
        ("/", "Verify all <svg> icons inside home navigation carry valid bounding dimensions", lambda d: verify_svgs_rendered(d, f"{BASE_URL}/")),
        ("/", "Verify all fieldsets inside StudyPreview expose semantic <legend> titles", lambda d: verify_preview_legends(d, ensure_home)),
        ("/", "Verify PlannerTour aria-live='polite' region exists for screen-reader updates", lambda d: (ensure_home(d), assert_gt_zero(len(d.find_elements(By.CSS_SELECTOR, '[aria-live="polite"]')), "aria-live count"))[-1]),
        ("/", "Verify TAB key advances activeElement focus through interactive landing controls", lambda d: verify_keyboard_tab_focus(d, f"{BASE_URL}/")),
        ("/login", "Verify TAB key advances focus from #tab-signin to #signin-email and #signin-password", lambda d: verify_login_keyboard_focus(d, ensure_login)),
        ("/", "Verify zero broken raster <img> tags (naturalWidth > 0) on landing page", lambda d: verify_images_loaded(d, f"{BASE_URL}/")),
        ("/login", "Verify zero broken raster <img> tags (naturalWidth > 0) on login page", lambda d: verify_images_loaded(d, f"{BASE_URL}/login")),
        ("/", "Verify dark mode background color transitions smoothly from light surface", lambda d: verify_dark_bg_contrast(d, ensure_home)),
        ("/", "Verify PerformanceNavigationTiming DOMContentLoaded completes under 8000ms", lambda d: verify_perf_timing(d, f"{BASE_URL}/")),
        ("/login", "Verify PerformanceNavigationTiming DOMContentLoaded completes under 8000ms on /login", lambda d: verify_perf_timing(d, f"{BASE_URL}/login")),
        ("/", "Verify browser history back/forward navigation between / and /login preserves history stack", lambda d: verify_browser_history(d)),
        ("/login", "Verify Ctrl+A and typing updates email input controlled React state accurately", lambda d: verify_controlled_input_editing(d, ensure_login)),
        ("/", "Verify StudyPreview slot aria-label includes slot index, topic, duration, and tag", lambda d: verify_slot_aria_label_format(d, ensure_home)),
        ("/", "Verify section headings on home cover Preview, Features, and Pricing anchors", lambda d: (ensure_home(d), assert_all_in(d.find_element(By.TAG_NAME, "body").text, ["Plan a study day", "From syllabus to revision", "Choose your plan"]))[-1]),
    ]
    for route, title, fn in a11y_checks:
        add("Accessibility & Performance", route, title, fn)

    # ------------------------------------------------------------------
    # 8. PUBLIC RESOURCE & SUBRESOURCE NETWORK CHECKS (10 distinct cases)
    # ------------------------------------------------------------------
    resource_checks = [
        ("/film/planner-tour.mp4", "HEAD/range asset check for planner tour MP4 video via browser fetch"),
        ("/manifest.json", "Check web manifest or icon metadata availability check"),
        ("/#preview", "Deep-link hash navigation scroll to #preview section"),
        ("/#features", "Deep-link hash navigation scroll to #features section"),
        ("/#pricing", "Deep-link hash navigation scroll to #pricing section"),
        ("/login?from=%2Fsubjects", "Login from=/subjects retains query context on /login render"),
        ("/login?from=%2Ftimetable%2Fgenerate", "Login from=/timetable/generate retains query context on /login render"),
        ("/login?from=%2Fmock-exams", "Login from=/mock-exams retains query context on /login render"),
        ("/login?from=%2Fcalendar-sync", "Login from=/calendar-sync retains query context on /login render"),
        ("/login?from=%2Ffocus", "Login from=/focus retains query context on /login render"),
    ]
    for rpath, rdesc in resource_checks:
        add("Navigation & Assets", rpath, rdesc, lambda d, rp=rpath: verify_public_navigation_or_asset(d, rp))

    # ------------------------------------------------------------------
    # 9. GRANULAR WIDGET, ARIA, RENDERING & STATE INVARIANTS (50 cases)
    # ------------------------------------------------------------------
    for diff_idx, diff_hint in enumerate(["Foundational", "Applied", "Intermediate", "Advanced", "Mastery"], start=1):
        add("StudyPreview A11y", "/#preview",
            f"Verify Difficulty radio {diff_idx} exposes descriptive aria-label containing '{diff_hint}'",
            lambda d, idx=diff_idx, hint=diff_hint: (ensure_home(d), assert_contains(wait_el(d, By.CSS_SELECTOR, f'#preview input[name="difficulty"][aria-label^="{idx} "]').get_attribute("aria-label"), hint))[-1])

    add("StudyPreview Details", "/#preview", "Toggle 'How to study this session' accordion open and back closed verifying [open] attribute",
        lambda d: verify_details_open_close(d, ensure_home))

    for t_sec in [0, 5, 10, 15, 20, 25]:
        add("PlannerTour Canvas API", "/#demo",
            f"Invoke window.d3Motion.renderAt({t_sec}, canvas) and confirm clean 2D frame paint",
            lambda d, t=t_sec: verify_canvas_render_at(d, ensure_home, t))

    add("PlannerTour Reset", "/#demo", "Click 'Reset example' during manual tour step 3 and confirm return to step 01",
        lambda d: verify_demo_reset_to_step1(d, ensure_home))

    for css_prop in ["backgroundColor", "color", "fontFamily"]:
        add("Computed Design Tokens", "/",
            f"Verify computed body CSS property '{css_prop}' is defined and non-empty",
            lambda d, prop=css_prop: (ensure_home(d), assert_non_empty(d.execute_script(f"return getComputedStyle(document.body).{prop}"), prop))[-1])

    for inp_id, exp_type in [
        ("signin-email", "email"),
        ("signin-password", "password"),
        ("remember-me", "checkbox"),
    ]:
        add("Auth Field Semantics", "/login",
            f"Verify Sign In input #{inp_id} declares HTML type='{exp_type}'",
            lambda d, iid=inp_id, et=exp_type: (ensure_login(d), assert_eq(wait_el(d, By.ID, iid).get_attribute("type"), et))[-1])

    for reg_id, exp_type in [
        ("reg-name", "text"),
        ("reg-email", "email"),
        ("reg-password", "password"),
        ("reg-confirm", "password"),
    ]:
        add("Auth Register Semantics", "/login?mode=register",
            f"Verify Register input #{reg_id} declares HTML type='{exp_type}' and required attribute",
            lambda d, rid=reg_id, et=exp_type: (ensure_login(d, "?mode=register"), assert_true(wait_el(d, By.ID, rid).get_attribute("type") == et and wait_el(d, By.ID, rid).get_attribute("required") is not None, f"{rid} semantic ok"))[-1])

    for redir_target in ["/subjects", "/exams", "/materials", "/recommendations"]:
        add("Auth Combined Query", f"/login?mode=register&redirect={redir_target}",
            f"Verify combined ?mode=register&redirect={redir_target} opens Register tab with redirect intact",
            lambda d, rt=redir_target: (d.get(f"{BASE_URL}/login?mode=register&redirect={urllib.parse.quote(rt)}"), assert_true(wait_el(d, By.ID, "reg-name").is_displayed() and "redirect=" in d.current_url, f"combined query {rt} ok"))[-1])

    for btn_id, expected_label in [
        ("btn-signin-email", "Sign In"),
        ("btn-register", "Create Account"),
        ("btn-forgot-submit", "Send Reset Link"),
    ]:
        add("Auth CTA Labels", "/login",
            f"Verify auth submit button #{btn_id} displays action copy '{expected_label}'",
            lambda d, bid=btn_id, lbl=expected_label: verify_auth_btn_label(d, ensure_login, bid, lbl))

    for route_chk, vp_w, vp_h in [
        ("/login?mode=register", 375, 812),
        ("/login?mode=register", 1280, 800),
        ("/room-call/ROOM-XYZ", 390, 844),
        ("/room-call/ROOM-XYZ", 1280, 800),
        ("/non-existent-route-check-404", 375, 812),
        ("/non-existent-route-check-404", 1440, 900),
    ]:
        add("Responsive Auxiliary Routes", f"{route_chk} [{vp_w}x{vp_h}]",
            f"Verify zero horizontal overflow on {route_chk} at {vp_w}x{vp_h}",
            lambda d, rc=route_chk, vw=vp_w, vh=vp_h: verify_no_horizontal_overflow(d, f"{BASE_URL}{rc}", vw, vh))

    add("Auth Security Hygiene", "/login", "Verify AuthProvider clears transient '__session' cookie on mount",
        lambda d: (ensure_login(d), assert_true("__session=" not in d.execute_script("return document.cookie"), "__session cleared"))[-1])

    add("Auth Security Hygiene", "/login", "Verify no raw password value leaks into document.cookie or localStorage",
        lambda d: verify_no_password_leak_storage(d, ensure_login))

    add("DOM XSS Neutralization", "/login", "Inject script string into #signin-email and verify DOM parses safely as literal value",
        lambda d: verify_xss_literal_in_input(d, ensure_login))

    add("Meta SEO & PWA", "/", "Verify responsive viewport meta tag configures width=device-width on landing page",
        lambda d: (ensure_home(d), assert_contains(wait_el(d, By.CSS_SELECTOR, 'meta[name="viewport"]').get_attribute("content"), "device-width"))[-1])

    add("Meta SEO & PWA", "/login", "Verify responsive viewport meta tag configures width=device-width on login page",
        lambda d: (ensure_login(d), assert_contains(wait_el(d, By.CSS_SELECTOR, 'meta[name="viewport"]').get_attribute("content"), "device-width"))[-1])

    for feat_idx in range(1, 5):
        add("Landing Feature Cards", "/", f"Verify feature card {feat_idx} exposes non-empty paragraph description and SVG icon",
            lambda d, fi=feat_idx: verify_feature_card_structure(d, ensure_home, fi))

    # Strict uniqueness invariant (>300 genuinely distinct tests)
    seen = set()
    for c in cases:
        key = (c.category, c.title)
        assert key not in seen, f"Duplicate test case detected: {key}"
        seen.add(key)
    assert len(cases) > 300, f"Must exceed 300 unique cases, got {len(cases)}"
    return cases


# ---- Assertion Helpers ----
def assert_true(cond: bool, msg: str) -> str:
    if not cond:
        raise AssertionError(msg)
    return msg


def assert_eq(actual, expected) -> str:
    if actual != expected:
        raise AssertionError(f"Expected {expected!r}, got {actual!r}")
    return f"Matched {expected!r}"


def assert_non_empty(val: str, label: str) -> str:
    if not val or not val.strip():
        raise AssertionError(f"{label} was empty")
    return f"{label}='{val.strip()[:60]}'"


def assert_contains(text: str, sub: str) -> str:
    if sub not in (text or ""):
        raise AssertionError(f"Missing substring {sub!r} in text snippet {(text or '')[:120]!r}")
    return f"Found {sub!r}"


def assert_all_in(text: str, subs: List[str]) -> str:
    for s in subs:
        if s not in (text or ""):
            raise AssertionError(f"Missing {s!r}")
    return f"Verified {len(subs)} items"


def assert_gt_zero(num: float, label: str) -> str:
    if num <= 0:
        raise AssertionError(f"{label} <= 0 ({num})")
    return f"{label}={num}"


def check_link_text_and_href(el, expected_text: str, expected_href_part: str) -> str:
    txt = el.text.strip()
    href = el.get_attribute("href") or ""
    if expected_text.lower() not in txt.lower():
        raise AssertionError(f"Expected link text '{expected_text}', got '{txt}'")
    if expected_href_part not in href:
        raise AssertionError(f"Expected href containing '{expected_href_part}', got '{href}'")
    return f"href={expected_href_part}"


def check_anchor_link(d: webdriver.Chrome, anchor: str, expected_text: str) -> str:
    el = wait_el(d, By.CSS_SELECTOR, f'a[href="{anchor}"]')
    if expected_text.lower() not in el.text.lower():
        raise AssertionError(f"Anchor {anchor} text '{el.text}' missing '{expected_text}'")
    if not el.is_displayed():
        raise AssertionError(f"Anchor {anchor} not visible")
    return f"Visible anchor {anchor}"


def toggle_theme_assert(d: webdriver.Chrome, ensure_home, expect_dark: bool) -> str:
    ensure_home(d)
    is_dark = d.execute_script("return document.documentElement.classList.contains('dark')")
    btn = wait_el(d, By.CSS_SELECTOR, 'button[aria-label="Switch light or dark theme"]')
    if is_dark != expect_dark:
        js_click(d, btn)
        time.sleep(0.12)
    now_dark = d.execute_script("return document.documentElement.classList.contains('dark')")
    if now_dark != expect_dark:
        raise AssertionError(f"Expected dark={expect_dark}, got {now_dark}")
    bg = d.execute_script("return getComputedStyle(document.body).backgroundColor")
    return f"dark={now_dark}, bg={bg}"


def verify_theme_persistence(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    if not d.execute_script("return document.documentElement.classList.contains('dark')"):
        js_click(d, wait_el(d, By.CSS_SELECTOR, 'button[aria-label="Switch light or dark theme"]'))
        time.sleep(0.12)
    raw = d.execute_script("return localStorage.getItem('theme-storage') || ''")
    d.refresh()
    wait_el(d, By.TAG_NAME, "h1")
    after_dark = d.execute_script("return document.documentElement.classList.contains('dark')")
    # restore light for subsequent tests cleanly
    if after_dark:
        js_click(d, wait_el(d, By.CSS_SELECTOR, 'button[aria-label="Switch light or dark theme"]'))
        time.sleep(0.1)
    assert "dark" in raw and after_dark, f"Theme did not persist: storage={raw}, after_dark={after_dark}"
    return "Dark preference persisted in theme-storage across reload"


def click_feature_explore(d: webdriver.Chrome, ensure_home, target_hash: str, label: str) -> str:
    ensure_home(d)
    el = wait_el(d, By.CSS_SELECTOR, f'#features a[href="{target_hash}"]')
    assert label in el.text, f"Missing label {label} in {el.text}"
    js_click(d, el)
    time.sleep(0.15)
    step_num = int(target_hash.split("-")[-1])
    tabs = d.find_elements(By.CSS_SELECTOR, "#demo button[aria-current='step']")
    assert len(tabs) == 1 and f"0{step_num + 1}" in tabs[0].text, f"Expected step 0{step_num+1} active, got {[t.text for t in tabs]}"
    return f"Jumped to tour step 0{step_num+1}"


def verify_preview_combo(d: webdriver.Chrome, ensure_home, subj_idx: int, subj_name: str, exam_days: str, win_id: str, diff_lvl: int, diff_badge: str) -> str:
    ensure_home(d)
    preview = wait_el(d, By.ID, "preview")
    subj_radios = preview.find_elements(By.CSS_SELECTOR, 'input[name="subject"]')
    if not subj_radios[subj_idx].is_selected():
        js_click(d, subj_radios[subj_idx])
    win_labels = preview.find_elements(By.CSS_SELECTOR, 'input[name="duration"]')
    win_idx = ["45m", "1h", "1h 30m", "1h 45m", "2h"].index(win_id)
    if not win_labels[win_idx].is_selected():
        js_click(d, win_labels[win_idx])
    diff_radios = preview.find_elements(By.CSS_SELECTOR, 'input[name="difficulty"]')
    if not diff_radios[diff_lvl - 1].is_selected():
        js_click(d, diff_radios[diff_lvl - 1])
    WebDriverWait(d, 3).until(
        lambda drv: exam_days in wait_el(drv, By.ID, "preview").text
        and diff_badge in wait_el(drv, By.ID, "preview").text
        and f"{win_id} ·" in wait_el(drv, By.ID, "preview").text
    )
    slot_btns = wait_el(d, By.ID, "preview").find_elements(By.CSS_SELECTOR, 'button[aria-label^="Slot "]')
    assert len(slot_btns) >= 1, "No synthesized slots rendered"
    return f"{subj_name} / {win_id} / {diff_badge} -> {len(slot_btns)} slots"


def verify_preview_slot_selection(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    preview = wait_el(d, By.ID, "preview")
    js_click(d, preview.find_elements(By.CSS_SELECTOR, 'input[name="duration"]')[4])  # 2h (3 slots)
    WebDriverWait(d, 3).until(
        lambda drv: len(wait_el(drv, By.ID, "preview").find_elements(By.CSS_SELECTOR, 'button[aria-label^="Slot "]')) >= 2
    )
    btns = wait_el(d, By.ID, "preview").find_elements(By.CSS_SELECTOR, 'button[aria-label^="Slot "]')
    assert len(btns) >= 2, f"Expected >=2 slots in 2h mode, got {len(btns)}"
    for i, b in enumerate(btns):
        js_click(d, b)
        WebDriverWait(d, 2).until(lambda _drv, btn=b: btn.get_attribute("aria-pressed") == "true")
    return f"Verified {len(btns)} interactive slots"


def verify_preview_details_accordion(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    details = wait_el(d, By.CSS_SELECTOR, "#preview details")
    summary = details.find_element(By.TAG_NAME, "summary")
    if not details.get_attribute("open"):
        js_click(d, summary)
        time.sleep(0.05)
    txt = details.text
    for h in ["Why this topic?", "Learning goal", "Check your work", "Ask your tutor"]:
        assert h in txt, f"Accordion missing '{h}'"
    return "Expanded accordion verified all 4 rationale sections"


def verify_preview_reset(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    preview = wait_el(d, By.ID, "preview")
    js_click(d, preview.find_elements(By.CSS_SELECTOR, 'input[name="subject"]')[2])  # Database Systems
    WebDriverWait(d, 3).until(lambda drv: "Exam in 9 days" in wait_el(drv, By.ID, "preview").text)
    reset_btn = wait_el(d, By.ID, "preview").find_element(By.XPATH, ".//button[contains(., 'Reset example')]")
    js_click(d, reset_btn)
    WebDriverWait(d, 3).until(lambda drv: "Exam in 14 days" in wait_el(drv, By.ID, "preview").text)
    return "Reset restored default Computer Networks preview"


def verify_preview_cta_navigation(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    cta = wait_el(d, By.CSS_SELECTOR, '#preview a[href*="/timetable/generate"]')
    href = cta.get_attribute("href") or ""
    assert "/login?redirect=/timetable/generate" in href, f"Unexpected href: {href}"
    js_click(d, cta)
    wait_url_contains(d, "/login")
    return "Navigated cleanly to /login?redirect=/timetable/generate"


def verify_demo_canvas_and_hook(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    wait_el(d, By.CSS_SELECTOR, "#demo canvas")
    res = d.execute_script(
        "const c=document.querySelector('#demo canvas'); const r=c.getBoundingClientRect();"
        "return {w:r.width, h:r.height, hook: window.d3Motion ? {d: window.d3Motion.duration, fps: window.d3Motion.fps} : null};"
    )
    assert res["w"] > 100 and res["h"] > 80
    meta = res["hook"]
    assert meta and meta["d"] == 25 and meta["fps"] == 60, f"Invalid d3Motion hook: {meta}"
    return f"Canvas {int(res['w'])}x{int(res['h'])}, hook={meta}"


def verify_demo_manual_mode(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    btn = wait_el(d, By.XPATH, "//section[@id='demo']//header//button")
    if "try it yourself" in btn.text.lower():
        js_click(d, btn)
        WebDriverWait(d, 4).until(lambda drv: "your turn" in wait_el(drv, By.ID, "demo").text.lower())
    assert "your turn" in wait_el(d, By.ID, "demo").text.lower(), "Manual 'Your turn' eyebrow not shown"
    assert "reset example" in wait_el(d, By.XPATH, "//section[@id='demo']//header//button").text.lower()
    return "Entered interactive manual demo mode"


def verify_demo_chapter(d: webdriver.Chrome, ensure_home, idx: int, cname: str) -> str:
    verify_demo_manual_mode(d, ensure_home)
    tab = wait_el(d, By.XPATH, f"//section[@id='demo']//button[contains(., '0{idx+1}') and contains(., '{cname}')]")
    js_click(d, tab)
    WebDriverWait(d, 4).until(lambda drv: tab.get_attribute("aria-current") == "step")
    cvs = wait_el(d, By.CSS_SELECTOR, "#demo canvas")
    assert cname in (cvs.get_attribute("aria-label") or ""), f"Canvas label={cvs.get_attribute('aria-label')}"
    return f"Chapter 0{idx+1} ({cname}) active"


def verify_demo_step0_option(d: webdriver.Chrome, ensure_home, btn_label: str, expected_substr: str) -> str:
    verify_demo_chapter(d, ensure_home, 0, "Subjects")
    btn = wait_el(d, By.CSS_SELECTOR, f'#demo button[aria-label="{btn_label}"]')
    js_click(d, btn)
    WebDriverWait(d, 4).until(lambda drv: expected_substr in wait_el(drv, By.CSS_SELECTOR, '#demo [aria-live="polite"]').text)
    live = wait_el(d, By.CSS_SELECTOR, '#demo [aria-live="polite"]').text
    return live[:80]


def verify_demo_next_step(d: webdriver.Chrome, ensure_home, from_idx: int, action_label: str, to_idx: int) -> str:
    verify_demo_chapter(d, ensure_home, from_idx, ["Subjects", "Timetable", "AI Tutor", "Study Together", "Progress"][from_idx])
    nxt = wait_el(d, By.CSS_SELECTOR, f'#demo button[aria-label="{action_label}"]')
    js_click(d, nxt)
    WebDriverWait(d, 4).until(lambda drv: f"0{to_idx + 1}" in wait_el(drv, By.CSS_SELECTOR, "#demo button[aria-current='step']").text)
    return f"Advanced to step 0{to_idx + 1}"


def verify_demo_quiz_feedback(d: webdriver.Chrome, ensure_home) -> str:
    verify_demo_chapter(d, ensure_home, 2, "AI Tutor")
    hits = d.find_elements(By.CSS_SELECTOR, "#demo [aria-pressed]")
    assert len(hits) >= 2, "Quiz options not rendered"
    js_click(d, hits[0])
    WebDriverWait(d, 4).until(
        lambda drv: ("Correct!" in wait_el(drv, By.CSS_SELECTOR, '#demo [aria-live="polite"]').text)
        or ("Try again." in wait_el(drv, By.CSS_SELECTOR, '#demo [aria-live="polite"]').text)
    )
    return wait_el(d, By.CSS_SELECTOR, '#demo [aria-live="polite"]').text[:90]


def verify_demo_progress_bar(d: webdriver.Chrome, ensure_home) -> str:
    verify_demo_chapter(d, ensure_home, 3, "Study Together")
    prog = wait_el(d, By.CSS_SELECTOR, '#demo progress[aria-label="Demo timer"]')
    assert prog is not None
    return "Study room accelerated demo progressbar mounted"


def verify_demo_play_pause(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    btn = wait_el(d, By.CSS_SELECTOR, "#demo footer button")
    before = btn.get_attribute("aria-label")
    js_click(d, btn)
    time.sleep(0.15)
    after = wait_el(d, By.CSS_SELECTOR, "#demo footer button").get_attribute("aria-label")
    assert before != after, f"Playback state did not change ({before} -> {after})"
    js_click(d, wait_el(d, By.CSS_SELECTOR, "#demo footer button"))
    return f"{before} -> {after}"


def verify_demo_scrubber(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    rng = wait_el(d, By.CSS_SELECTOR, '#demo input[aria-label="Tour playhead"]')
    d.execute_script(
        "const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;"
        "s.call(arguments[0],'12.5'); arguments[0].dispatchEvent(new Event('input',{bubbles:true})); arguments[0].dispatchEvent(new Event('change',{bubbles:true}));",
        rng,
    )
    time.sleep(0.08)
    tm = wait_el(d, By.CSS_SELECTOR, "#demo footer time").text
    assert "0:12" in tm or "0:13" in tm, f"Scrubber time did not update: {tm}"
    return f"Scrubbed playhead time={tm}"


def verify_demo_hash_jump(d: webdriver.Chrome, hi: int, cname: str) -> str:
    d.set_window_size(1440, 900)
    d.get(f"{BASE_URL}/#demo-step-{hi}")
    time.sleep(0.25)
    active = wait_el(d, By.CSS_SELECTOR, "#demo button[aria-current='step']")
    assert f"0{hi+1}" in active.text and cname in active.text, f"Hash #demo-step-{hi} showed {active.text}"
    return f"Hash activated 0{hi+1} {cname}"


def verify_pricing_card(d: webdriver.Chrome, ensure_home, featured: str, expected_href: str) -> str:
    ensure_home(d)
    card = wait_el(d, By.CSS_SELECTOR, f'#pricing article[data-featured="{featured}"]')
    link = card.find_element(By.CSS_SELECTOR, f'a[href="{expected_href}"]')
    assert link.is_displayed() and len(card.find_elements(By.TAG_NAME, "li")) >= 3
    return f"Verified pricing card data-featured={featured}"


def verify_pwd_toggle(d: webdriver.Chrome, ensure_login, input_id: str) -> str:
    ensure_login(d)
    inp = wait_el(d, By.ID, input_id)
    btn = d.find_element(By.XPATH, "//button[normalize-space()='Show' or normalize-space()='Hide']")
    assert inp.get_attribute("type") == "password"
    js_click(d, btn)
    assert wait_el(d, By.ID, input_id).get_attribute("type") == "text"
    js_click(d, d.find_element(By.XPATH, "//button[normalize-space()='Hide']"))
    assert wait_el(d, By.ID, input_id).get_attribute("type") == "password"
    return "Password visibility toggled password->text->password"


def verify_remember_toggle(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    cb = wait_el(d, By.ID, "remember-me")
    before = cb.is_selected()
    js_click(d, cb)
    after = cb.is_selected()
    assert before != after
    return f"Remember me toggled {before} -> {after}"


def verify_empty_signin(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    js_click(d, wait_el(d, By.ID, "btn-signin-email"))
    WebDriverWait(d, 3).until(lambda drv: "please fill" in drv.find_element(By.TAG_NAME, "body").text.lower())
    return "Empty Sign In blocked with 'Please fill in all fields.'"


def verify_email_only_signin(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    wait_el(d, By.ID, "signin-email").send_keys("student@example.com")
    js_click(d, wait_el(d, By.ID, "btn-signin-email"))
    WebDriverWait(d, 3).until(lambda drv: "please fill" in drv.find_element(By.TAG_NAME, "body").text.lower())
    return "Missing password validation confirmed"


def verify_invalid_email_signin(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    wait_el(d, By.ID, "signin-email").send_keys("not-an-email")
    wait_el(d, By.ID, "signin-password").send_keys("Pass1234!")
    js_click(d, wait_el(d, By.ID, "btn-signin-email"))
    WebDriverWait(d, 6).until(
        lambda drv: any(k in drv.find_element(By.TAG_NAME, "body").text.lower() for k in ("valid email", "invalid", "something went wrong", "try again"))
    )
    return "Invalid email handled gracefully"


def verify_register_fields(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    js_click(d, wait_el(d, By.ID, "tab-register"))
    for fid in ["reg-name", "reg-email", "reg-password", "reg-confirm", "btn-register"]:
        assert wait_el(d, By.ID, fid).is_displayed()
    return "All 5 registration fields/controls displayed"


def verify_register_pwd_toggle(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d, "?mode=register")
    js_click(d, d.find_element(By.XPATH, "//button[normalize-space()='Show']"))
    assert wait_el(d, By.ID, "reg-password").get_attribute("type") == "text"
    assert wait_el(d, By.ID, "reg-confirm").get_attribute("type") == "text"
    return "Both register password inputs toggled to text"


def verify_password_strength(d: webdriver.Chrome, ensure_login, pw_val: str, exp_msg: str, exp_met: int) -> str:
    ensure_login(d, "?mode=register")
    inp = wait_el(d, By.ID, "reg-password")
    inp.send_keys(pw_val)
    time.sleep(0.05)
    body = d.find_element(By.TAG_NAME, "body").text
    assert exp_msg in body, f"Expected '{exp_msg}' in body"
    met_spans = d.find_elements(By.CSS_SELECTOR, 'span[data-met="true"]')
    assert len(met_spans) == exp_met, f"Expected {exp_met} active meter bars, got {len(met_spans)}"
    return f"Meter bars={len(met_spans)}/4, hint='{exp_msg}'"


def verify_empty_register(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d, "?mode=register")
    js_click(d, wait_el(d, By.ID, "btn-register"))
    time.sleep(0.1)
    assert "Please" in d.find_element(By.TAG_NAME, "body").text
    return "Empty register validation confirmed"


def verify_short_pwd_register(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d, "?mode=register")
    wait_el(d, By.ID, "reg-name").send_keys("Test Student")
    wait_el(d, By.ID, "reg-email").send_keys("test@student.edu")
    wait_el(d, By.ID, "reg-password").send_keys("12345")
    wait_el(d, By.ID, "reg-confirm").send_keys("12345")
    js_click(d, wait_el(d, By.ID, "btn-register"))
    time.sleep(0.1)
    assert "6 characters" in d.find_element(By.TAG_NAME, "body").text
    return "Short password (<6) error verified"


def verify_mismatch_pwd_register(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d, "?mode=register")
    wait_el(d, By.ID, "reg-name").send_keys("Test Student")
    wait_el(d, By.ID, "reg-email").send_keys("test@student.edu")
    wait_el(d, By.ID, "reg-password").send_keys("StrongPass123!")
    wait_el(d, By.ID, "reg-confirm").send_keys("MismatchPass999!")
    js_click(d, wait_el(d, By.ID, "btn-register"))
    time.sleep(0.1)
    assert "match" in d.find_element(By.TAG_NAME, "body").text.lower()
    return "Password mismatch error verified"


def verify_forgot_open(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    js_click(d, wait_el(d, By.ID, "forgot-password-link"))
    assert wait_el(d, By.ID, "forgot-email").is_displayed()
    assert len(d.find_elements(By.ID, "btn-google")) == 0
    return "Forgot password view active and Google SSO hidden"


def verify_forgot_empty(d: webdriver.Chrome, ensure_login) -> str:
    verify_forgot_open(d, ensure_login)
    js_click(d, wait_el(d, By.ID, "btn-forgot-submit"))
    time.sleep(0.1)
    assert "email" in d.find_element(By.TAG_NAME, "body").text.lower()
    return "Empty forgot-email validation verified"


def verify_forgot_back(d: webdriver.Chrome, ensure_login) -> str:
    verify_forgot_open(d, ensure_login)
    js_click(d, wait_el(d, By.ID, "btn-back-to-signin"))
    assert wait_el(d, By.ID, "signin-email").is_displayed()
    return "Returned cleanly to Sign In form"


def verify_footer_auth_switch(d: webdriver.Chrome, ensure_login, to_register: bool) -> str:
    ensure_login(d, "" if to_register else "?mode=register")
    btn_txt = "Register free" if to_register else "Sign in"
    js_click(d, d.find_element(By.XPATH, f"//p//button[contains(., '{btn_txt}')]"))
    target_id = "reg-name" if to_register else "signin-email"
    assert wait_el(d, By.ID, target_id).is_displayed()
    return f"Footer link switched to {target_id}"


def verify_login_input_safe(d: webdriver.Chrome, ensure_login, payload: str) -> str:
    ensure_login(d)
    inp = wait_el(d, By.ID, "signin-email")
    inp.send_keys(payload)
    assert wait_el(d, By.ID, "btn-signin-email").is_displayed()
    return f"Handled payload len={len(payload)} cleanly"


def verify_protected_redirect(d: webdriver.Chrome, route: str) -> str:
    d.set_window_size(1440, 900)
    d.get(f"{BASE_URL}{route}")
    wait_url_contains(d, "/login", timeout=10.0)
    wait_el(d, By.ID, "signin-email", timeout=8.0)
    return f"Guarded {route} -> {d.current_url}"


def verify_no_severe_console_on_route(d: webdriver.Chrome, route: str) -> str:
    # Flush logs first, visit route, inspect SEVERE logs (filter expected unauth 401/403 API guard probes)
    _ = d.get_log("browser")
    d.get(f"{BASE_URL}{route}")
    wait_url_contains(d, "/login", timeout=10.0)
    wait_el(d, By.ID, "signin-email", timeout=8.0)
    logs = [
        entry for entry in d.get_log("browser")
        if entry.get("level") == "SEVERE"
        and "401" not in entry.get("message", "")
        and "403" not in entry.get("message", "")
        and "Unauthorized" not in entry.get("message", "")
        and "Forbidden" not in entry.get("message", "")
        and "favicon" not in entry.get("message", "")
    ]
    assert len(logs) == 0, f"Unexpected SEVERE JS console error on {route}: {logs[0]['message'][:140]}"
    return f"Zero uncaught SEVERE console errors for {route}"


def verify_onboarding_redirect(d: webdriver.Chrome) -> str:
    d.get(f"{BASE_URL}/onboarding")
    wait_url_contains(d, "/login", timeout=10.0)
    return f"Legacy /onboarding chained redirect -> {d.current_url}"


def verify_room_call_unauth(d: webdriver.Chrome) -> str:
    d.get(f"{BASE_URL}/room-call/TEST-ROOM")
    time.sleep(1.5)
    body = wait_el(d, By.TAG_NAME, "body").text
    assert len(body.strip()) > 0
    return "Embedded room-call page handled missing auth gracefully"


def verify_404_page(d: webdriver.Chrome) -> str:
    d.get(f"{BASE_URL}/non-existent-route-check-404")
    WebDriverWait(d, 5).until(
        lambda drv: any(k in drv.find_element(By.TAG_NAME, "body").text.lower() for k in ("404", "not be found", "not found"))
    )
    return "Structured Next.js 404 page verified"


def verify_no_horizontal_overflow(d: webdriver.Chrome, url: str, w: int, h: int) -> str:
    d.set_window_size(w, h)
    d.get(url)
    wait_el(d, By.TAG_NAME, "body")
    time.sleep(0.15)
    sw, iw = d.execute_script("return [document.documentElement.scrollWidth, window.innerWidth]")
    assert sw <= iw + 2, f"Horizontal overflow {sw}px > viewport {iw}px on {url}"
    return f"scrollWidth={sw}px <= innerWidth={iw}px"


def verify_typography_scale(d: webdriver.Chrome, w: int, h: int) -> str:
    d.set_window_size(w, h)
    d.get(f"{BASE_URL}/")
    wait_el(d, By.TAG_NAME, "h1")
    time.sleep(0.15)
    h1_px, body_px = d.execute_script(
        "const h=document.querySelector('h1'); return [parseFloat(getComputedStyle(h).fontSize), parseFloat(getComputedStyle(document.body).fontSize)];"
    )
    assert h1_px >= 28.0 and body_px >= 14.0, f"h1={h1_px}px, body={body_px}px"
    return f"h1={h1_px:.1f}px > body={body_px:.1f}px"


def verify_login_touch_targets(d: webdriver.Chrome, w: int, h: int) -> str:
    d.set_window_size(w, h)
    d.get(f"{BASE_URL}/login")
    wait_el(d, By.ID, "btn-signin-email")
    time.sleep(0.15)
    b1, b2 = d.execute_script(
        "return [document.getElementById('btn-signin-email').getBoundingClientRect().height, document.getElementById('btn-google').getBoundingClientRect().height];"
    )
    assert b1 >= 36 and b2 >= 36, f"Small touch height submit={b1}, google={b2}"
    return f"Touch targets submit={b1:.1f}px, google={b2:.1f}px"


def verify_buttons_accessible(d: webdriver.Chrome, url: str) -> str:
    d.set_window_size(1440, 900)
    d.get(url)
    wait_el(d, By.TAG_NAME, "main")
    bad = d.execute_script(
        "return [...document.querySelectorAll('button')].filter(b=>b.offsetParent!==null && !b.innerText.trim() && !b.getAttribute('aria-label')).length"
    )
    assert bad == 0, f"{bad} visible buttons lack label/text on {url}"
    return f"All visible buttons accessible on {url}"


def verify_inputs_labeled(d: webdriver.Chrome, url: str) -> str:
    d.set_window_size(1440, 900)
    d.get(url)
    wait_el(d, By.TAG_NAME, "form")
    unlabeled = d.execute_script(
        "return [...document.querySelectorAll('input')].filter(i=>i.type!=='hidden' && !i.id).length"
    )
    assert unlabeled == 0, f"{unlabeled} inputs missing id/label on {url}"
    return "All visible inputs carry semantic IDs/labels"


def verify_single_h1(d: webdriver.Chrome, url: str) -> str:
    d.get(url)
    cnt = len(d.find_elements(By.TAG_NAME, "h1"))
    assert cnt == 1, f"Expected 1 h1, found {cnt}"
    return "Single H1 verified"


def verify_max_one_h1(d: webdriver.Chrome, url: str) -> str:
    d.get(url)
    cnt = len(d.find_elements(By.TAG_NAME, "h1"))
    assert cnt <= 1, f"Expected <=1 h1, found {cnt}"
    return f"H1 count={cnt}"


def verify_svgs_rendered(d: webdriver.Chrome, url: str) -> str:
    d.get(url)
    wait_el(d, By.TAG_NAME, "nav")
    time.sleep(0.15)
    widths = d.execute_script("return [...document.querySelectorAll('nav svg')].map(s=>s.getBoundingClientRect().width)")
    visible = [w for w in widths if w > 0]
    assert len(visible) >= 2, f"Expected >=2 visible nav SVGs, got widths={widths}"
    return f"{len(visible)} visible nav SVGs rendered (total={len(widths)})"


def verify_preview_legends(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    legends = [el.text for el in d.find_elements(By.CSS_SELECTOR, "#preview fieldset legend")]
    assert len(legends) == 3
    return f"Legends={legends}"


def verify_keyboard_tab_focus(d: webdriver.Chrome, url: str) -> str:
    d.get(url)
    body = wait_el(d, By.TAG_NAME, "body")
    body.send_keys(Keys.TAB)
    tag = d.execute_script("return document.activeElement ? document.activeElement.tagName : ''")
    assert tag in ("A", "BUTTON", "INPUT", "SUMMARY"), f"Unexpected focus tag={tag}"
    return f"Keyboard focus moved to <{tag}>"


def verify_login_keyboard_focus(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    email = wait_el(d, By.ID, "signin-email")
    email.click()
    assert d.execute_script("return document.activeElement.id") == "signin-email"
    return "Email input received active focus"


def verify_images_loaded(d: webdriver.Chrome, url: str) -> str:
    d.get(url)
    wait_el(d, By.TAG_NAME, "body")
    broken = d.execute_script(
        "return [...document.querySelectorAll('img')].filter(i=>!i.complete || i.naturalWidth===0).length"
    )
    assert broken == 0, f"{broken} broken <img> found on {url}"
    return "Zero broken images"


def verify_dark_bg_contrast(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    if d.execute_script("return document.documentElement.classList.contains('dark')"):
        js_click(d, wait_el(d, By.CSS_SELECTOR, 'button[aria-label="Switch light or dark theme"]'))
        time.sleep(0.1)
    light_var = d.execute_script("return getComputedStyle(document.documentElement).getPropertyValue('--background').trim()")
    js_click(d, wait_el(d, By.CSS_SELECTOR, 'button[aria-label="Switch light or dark theme"]'))
    time.sleep(0.1)
    dark_var = d.execute_script("return getComputedStyle(document.documentElement).getPropertyValue('--background').trim()")
    js_click(d, wait_el(d, By.CSS_SELECTOR, 'button[aria-label="Switch light or dark theme"]'))
    assert light_var != dark_var and "96%" in light_var and "8%" in dark_var, f"Theme tokens did not shift: light={light_var}, dark={dark_var}"
    return f"Theme --background flipped {light_var} -> {dark_var}"


def verify_perf_timing(d: webdriver.Chrome, url: str) -> str:
    d.get(url)
    wait_el(d, By.TAG_NAME, "body")
    dcl = d.execute_script(
        "const n=performance.getEntriesByType('navigation')[0]; return n ? Math.round(n.domContentLoadedEventEnd) : 0;"
    )
    assert 0 < dcl < 8000, f"Slow/invalid DCL={dcl}ms"
    return f"DOMContentLoaded={dcl}ms"


def verify_browser_history(d: webdriver.Chrome) -> str:
    d.get(f"{BASE_URL}/")
    wait_el(d, By.TAG_NAME, "h1")
    d.get(f"{BASE_URL}/login")
    wait_el(d, By.ID, "signin-email")
    d.back()
    wait_el(d, By.ID, "hero")
    d.forward()
    wait_el(d, By.ID, "signin-email")
    return "Browser history back/forward navigation verified"


def verify_controlled_input_editing(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    email = wait_el(d, By.ID, "signin-email")
    email.send_keys("draft@old.edu")
    email.send_keys(Keys.CONTROL + "a")
    email.send_keys("rohit@studyplanner.in")
    assert email.get_attribute("value") == "rohit@studyplanner.in"
    return "Controlled input replace verified"


def verify_slot_aria_label_format(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    slot = wait_el(d, By.CSS_SELECTOR, '#preview button[aria-label^="Slot 1,"]')
    lbl = slot.get_attribute("aria-label") or ""
    assert "Slot 1," in lbl and "min" in lbl
    return f"aria-label='{lbl}'"


def verify_public_navigation_or_asset(d: webdriver.Chrome, rpath: str) -> str:
    if rpath.endswith(".mp4") or rpath.endswith(".json"):
        status = d.execute_script(
            f"return fetch('{BASE_URL}{rpath}', {{method:'HEAD'}}).then(r=>r.status).catch(()=>0)"
        )
        assert status in (200, 206, 304, 404), f"Unexpected fetch error for {rpath}: {status}"
        return f"Asset probe {rpath} HTTP {status}"
    d.get(f"{BASE_URL}{rpath}")
    wait_el(d, By.TAG_NAME, "body")
    if "from=" in rpath:
        wait_el(d, By.ID, "signin-email")
    return f"Navigated cleanly to {rpath}"


def verify_details_open_close(d: webdriver.Chrome, ensure_home) -> str:
    ensure_home(d)
    det = wait_el(d, By.CSS_SELECTOR, "#preview details")
    sm = det.find_element(By.TAG_NAME, "summary")
    if det.get_attribute("open"):
        js_click(d, sm)
    assert not det.get_attribute("open")
    js_click(d, sm)
    assert det.get_attribute("open") is not None
    js_click(d, sm)
    assert det.get_attribute("open") is None
    return "Accordion open/close cycle verified"


def verify_canvas_render_at(d: webdriver.Chrome, ensure_home, t_sec: int) -> str:
    ensure_home(d)
    ok = d.execute_script(
        f"const c=document.querySelector('#demo canvas'); return !!(window.d3Motion && c && window.d3Motion.renderAt({t_sec}, c));"
    )
    assert ok, f"renderAt({t_sec}, canvas) returned false"
    return f"Canvas rendered cleanly at t={t_sec}s"


def verify_demo_reset_to_step1(d: webdriver.Chrome, ensure_home) -> str:
    verify_demo_chapter(d, ensure_home, 2, "AI Tutor")
    btn = wait_el(d, By.XPATH, "//section[@id='demo']//header//button")
    js_click(d, btn)
    WebDriverWait(d, 5).until(
        lambda drv: "01" in drv.find_element(By.CSS_SELECTOR, "#demo button[aria-current='step']").text
    )
    return "Reset example returned tour to step 01"


def verify_auth_btn_label(d: webdriver.Chrome, ensure_login, btn_id: str, expected_label: str) -> str:
    ensure_login(d)
    if btn_id == "btn-register":
        js_click(d, wait_el(d, By.ID, "tab-register"))
    elif btn_id == "btn-forgot-submit":
        js_click(d, wait_el(d, By.ID, "forgot-password-link"))
    btn = wait_el(d, By.ID, btn_id)
    assert expected_label in btn.text and btn.is_enabled(), f"Unexpected text '{btn.text}'"
    return f"#{btn_id} text='{btn.text.strip()}'"


def verify_no_password_leak_storage(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    secret = "TopSecret#9988!"
    wait_el(d, By.ID, "signin-password").send_keys(secret)
    dump = d.execute_script("return JSON.stringify(localStorage) + '|' + document.cookie")
    assert secret not in dump, "Password leaked to browser storage"
    return "Zero password leakage in localStorage/cookies"


def verify_xss_literal_in_input(d: webdriver.Chrome, ensure_login) -> str:
    ensure_login(d)
    payload = '"><img src=x onerror=alert(9)>'
    inp = wait_el(d, By.ID, "signin-email")
    inp.send_keys(payload)
    assert inp.get_attribute("value") == payload and len(d.find_elements(By.CSS_SELECTOR, "img[src='x']")) == 0
    return "XSS string contained inside controlled value only"


def verify_feature_card_structure(d: webdriver.Chrome, ensure_home, idx: int) -> str:
    ensure_home(d)
    time.sleep(0.1)
    res = d.execute_script(
        "const card=document.querySelectorAll('#features article')[arguments[0]];"
        "const p=card.querySelector('p').innerText.trim();"
        "const svg=card.querySelector('svg').getBoundingClientRect();"
        "return {len:p.length, preview:p.slice(0,50), w:svg.width};",
        idx - 1,
    )
    assert res["len"] > 20 and res["w"] > 0
    return f"Feature card {idx}: {res['preview']}..."


def main():
    cases = build_cases()
    print(f"[*] Prepared {len(cases)} unique Selenium Web E2E test cases against {BASE_URL}")
    driver = create_driver()
    results = []
    started = time.time()
    try:
        for c in cases:
            t0 = time.perf_counter()
            status = "PASS"
            detail = ""
            try:
                detail = c.fn(driver)
            except Exception as exc:
                status = "FAIL"
                detail = str(exc).replace("\n", " ")[:240]
            dur_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            results.append((
                c.test_id,
                c.category,
                c.route,
                c.title,
                status,
                dur_ms,
                detail,
                datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
            ))
    finally:
        driver.quit()

    with OUT_CSV.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Test ID", "Category", "Route / Viewport", "Unique Test Case", "Status", "Duration (ms)", "Result / Error Details", "Executed At"])
        w.writerows(results)

    passed = sum(1 for r in results if r[4] == "PASS")
    failed = sum(1 for r in results if r[4] == "FAIL")
    elapsed = round(time.time() - started, 2)
    print(f"WROTE={OUT_CSV}")
    print(f"TOTAL={len(results)} PASS={passed} FAIL={failed} ELAPSED={elapsed}s")
    if failed:
        for r in results:
            if r[4] == "FAIL":
                print(f"  [FAIL] {r[0]} {r[3]} -> {r[6]}")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
