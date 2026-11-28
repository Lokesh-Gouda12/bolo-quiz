// All calls to the backend live here. Nginx / dev-server forwards /api to FastAPI.
const API = {
  async request(path, options = {}) {
    const r = await fetch("/api" + path, options);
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
    `/api/dashboard/export?lang=${encodeURIComponent(lang)}`,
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
};
