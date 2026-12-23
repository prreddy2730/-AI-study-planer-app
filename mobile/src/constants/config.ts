/**
 * Application configuration constants.
 *
 * BACKEND_URL: For local dev with `adb reverse tcp:8080 tcp:8080`, keep 'http://localhost:8080'.
 * Before building a standalone release APK, replace this with your deployed HTTPS Render URL.
 *
 * This value is hardcoded on purpose: nothing under mobile/src reads process.env,
 * so BACKEND_URL in mobile/.env is inert. Change it HERE, not there.
 */
export const CONFIG = {
  BACKEND_URL: 'http://localhost:8080',

  /** Axios timeout for standard requests (matches web client 45s) */
  REQUEST_TIMEOUT_MS: 45000,

  /**
   * Longer timeout for the endpoints that generate text with an LLM.
   *
   * The backend tries AgentRouter (22s read ceiling) and, if it fails, falls back
   * to Groq (30s read ceiling plus one 2.5s retry on a 429).
   */
  AI_REQUEST_TIMEOUT_MS: 90000,

  /** React Query stale times */
  STALE_TIME: {
    PROFILE: 5 * 60 * 1000,      // 5 min
    SUBJECTS: 5 * 60 * 1000,     // 5 min
    TIMETABLE: 2 * 60 * 1000,    // 2 min
    EXAMS: 2 * 60 * 1000,        // 2 min
    PERFORMANCE: 2 * 60 * 1000,  // 2 min
    MOTIVATION: 60 * 60 * 1000,  // 1 hour (backend caches by date)
  },

  /** Firebase project — study-planner-5c075 */
  FIREBASE: {
    PROJECT_ID: 'study-planner-5c075',
    AUTH_DOMAIN: 'study-planner-5c075.firebaseapp.com',
    GOOGLE_WEB_CLIENT_ID:
      '976236671189-930bipb9tea16ig7v44qdqiciv3heu0l.apps.googleusercontent.com',
  },
} as const;
