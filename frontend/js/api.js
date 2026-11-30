// All calls to the backend live here.
// Automatically uses local proxy (/api) or local FastAPI (:8000) in development,
// and falls back to the deployed Render backend when hosted remotely.
const API_BASE_URL = (() => {
  const { protocol, hostname, port } = window.location;
  if (protocol === "file:") return "http://127.0.0.1:8000";
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    if (!port || port === "3000" || port === "8000" || port === "80" || port === "443") {
      return "";
    }
    return "http://127.0.0.1:8000";
  }
  return "https://bolo-quiz-backend.onrender.com";
})();

const API = {
  async request(path, options = {}) {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs || (API_BASE_URL ? 65000 : 8000);
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let r;
    try {
      r = await fetch(API_BASE_URL + "/api" + path, {
        ...options,
        signal: options.signal || controller.signal,
      });
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error("Request timed out");
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
    if (!r.ok) {
      let msg = "Request failed: " + r.status;
      try {
        const err = await r.json();
        if (err && err.detail) msg = typeof err.detail === "string" ? err.detail : msg;
      } catch (_) {}
      throw new Error(msg);
    }
    return r.json();
  },
  get(path) {
    return API.request(path);
  },
  post(path, body) {
    return API.request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },
  health: () => API.get("/health"),
  languages: () => API.get("/languages"),
  quiz: (lang, { pack = "core", topic = "" } = {}) => {
    const params = new URLSearchParams({ pack });
    if (topic && topic !== "all") params.set("topic", topic);
    return API.get(`/quiz/${encodeURIComponent(lang)}?${params.toString()}`);
  },
  check: (lang, question_id, answer) =>
    API.post("/quiz/check", { lang, question_id, answer }),
  createCustomQuestion: (payload) => API.post("/quiz/custom", payload),
  dashboardSummary: (lang = "all") =>
    API.get(`/dashboard/summary?lang=${encodeURIComponent(lang)}`),
  exportDashboardCsvUrl: (lang = "all") =>
    API_BASE_URL + `/api/dashboard/export?lang=${encodeURIComponent(lang)}`,
  logAttempt: (payload) => API.post("/dashboard/attempts", payload),
  resetDashboard: () => API.post("/dashboard/reset", {}),
  doubts: ({ lang = "all", status = "all", student_name = "", question_id = "", faq_only = false } = {}) => {
    const params = new URLSearchParams();
    if (lang && lang !== "all") params.set("lang", lang);
    if (status && status !== "all") params.set("status", status);
    if (student_name) params.set("student_name", student_name);
    if (question_id) params.set("question_id", question_id);
    if (faq_only) params.set("faq_only", "true");
    const qs = params.toString();
    return API.get("/doubts" + (qs ? "?" + qs : ""));
  },
  createDoubt: (payload) => API.post("/doubts", payload),
  replyDoubt: (doubtId, payload) =>
    API.post(`/doubts/${encodeURIComponent(doubtId)}/reply`, payload),
  upvoteDoubt: (doubtId) =>
    API.post(`/doubts/${encodeURIComponent(doubtId)}/upvote`, {}),
  togglePinDoubt: (doubtId) =>
    API.post(`/doubts/${encodeURIComponent(doubtId)}/pin`, {}),
  suggestDoubtReply: (doubtId) =>
    API.get(`/doubts/${encodeURIComponent(doubtId)}/suggest-reply`),
  registerStudent: (payload) => API.post("/auth/register/student", payload),
  registerTeacher: (payload) => API.post("/auth/register/teacher", payload),
  loginByEmail: (email) => API.post("/auth/login", { email }),
  teachers: () => API.get("/users/teachers"),
  students: ({ search = "", student_class = "all" } = {}) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (student_class && student_class !== "all") params.set("student_class", student_class);
    const qs = params.toString();
    return API.get("/students" + (qs ? "?" + qs : ""));
  },
  studentDetail: (studentId) => API.get(`/students/${encodeURIComponent(studentId)}`),
  exportStudentsCsvUrl: ({ search = "", student_class = "all" } = {}) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (student_class && student_class !== "all") params.set("student_class", student_class);
    const qs = params.toString();
    return API_BASE_URL + "/api/students/export" + (qs ? "?" + qs : "");
  },
  ranking: (student_class = "all") =>
    API.get(
      "/ranking" +
        (student_class && student_class !== "all"
          ? `?student_class=${encodeURIComponent(student_class)}`
          : "")
    ),
  studyDetails: (student_name) =>
    API.get(`/study-details?student_name=${encodeURIComponent(student_name)}`),
};
