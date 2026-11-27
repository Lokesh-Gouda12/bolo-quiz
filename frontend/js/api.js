// All calls to the backend live here. Nginx forwards /api to the FastAPI service.
const API = {
  async get(path) {
    const r = await fetch("/api" + path);
    if (!r.ok) throw new Error("Request failed: " + r.status);
    return r.json();
  },
  async post(path, body) {
    const r = await fetch("/api" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error("Request failed: " + r.status);
    return r.json();
  },
  health: () => API.get("/health"),
  languages: () => API.get("/languages"),
  quiz: (lang) => API.get("/quiz/" + lang),
  check: (lang, question_id, answer) => API.post("/quiz/check", { lang, question_id, answer }),
};
