# 🎙️ Bolo Quiz

> **Voice-first multilingual quiz for Indian classrooms.**  
> Students answer questions *out loud* in Hindi, Kannada, Tamil or English — including mixed speech like *"jawab aath hai"*. Teachers get a live class dashboard with analytics, attention alerts, and doubt management.

---

## ⚡ Quick Start (Judges)

```bash
git clone <your-repo-url>
cd bolo-quiz
docker compose up --build
```

Open **http://localhost:3000** — the full app loads immediately.  
**No secret keys required. No `.env` file needed.**

| Port | What you see |
|------|--------------|
| **http://localhost:3000** | Full app (nginx + frontend + API proxy) |
| **http://localhost:8000** | Raw FastAPI (interactive docs at `/docs`) |

Demo accounts (pre-seeded, no sign-up needed):

| Role | Email | Password |
|------|-------|----------|
| Student | `aarav.sharma@school.edu.in` | `pass123` |
| Teacher | `meena.math@school.edu.in` | `pass123` |

---

## 🗂️ Project Structure

```
bolo-quiz/
├── backend/                FastAPI service
│   ├── app/
│   │   ├── routers/        API endpoints (quiz, doubts, users, dashboard, tts)
│   │   ├── services/       Business logic (matching, TTS, dashboard analytics)
│   │   ├── data/           questions.json  (Math, Science, EVS in 4 languages)
│   │   ├── config.py       All settings from env vars — safe defaults for every var
│   │   ├── main.py         FastAPI app + CORS + router mounts
│   │   └── schemas.py      Pydantic models
│   ├── tests/              Pytest: answer-matcher unit tests
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend/               Vanilla HTML/CSS/JS (zero build step)
│   ├── js/
│   │   ├── app.js          SPA controller — 3 400+ lines of original code
│   │   ├── api.js          Fetch wrapper + auto-detect Docker/local/Render
│   │   ├── speech.js       Web Speech API wrapper (record + TTS playback)
│   │   └── confetti.js     Celebration animation
│   ├── css/styles.css      Design-token system, dark mode, 2 400+ lines
│   ├── index.html
│   ├── nginx.conf          Serves SPA; proxies /api/* → backend:8000
│   └── Dockerfile
│
├── docker-compose.yml      One command to run everything
├── .env.example            All variables documented; none are required
├── Makefile                Local dev helpers
└── README.md
```

---

## 🔑 No Secret Keys

The app runs **fully** without any API key:

- Voice recognition → browser **Web Speech API** (free, built-in)
- Text-to-speech → **edge-tts** (Microsoft Edge TTS, no key needed)
- Answer matching → custom **rule-based tokenizer** (`answer_matcher.py`)
- All data is **in-memory** — no database, resets on restart by design

If `AI_API_KEY` is set in `.env`, it *would* enable future AI features — but it is optional and the app never crashes without it.

---

## 🌐 Environment Variables

Copy `.env.example` to `.env` only if you want to override a default:

```bash
cp .env.example .env
```

| Variable | Default | Required? |
|----------|---------|-----------|
| `APP_ENV` | `development` | ❌ No |
| `CORS_ORIGINS` | `http://localhost:3000,...` | ❌ No |
| `AI_API_KEY` | *(empty)* | ❌ No |

---

## 🚀 Features

| Feature | Detail |
|---------|--------|
| **Voice quiz** | Speak your answer in Hindi, Kannada, Tamil or English |
| **Mixed-language matching** | Accepts "jawab aath hai", "uttara yentu", native script digits |
| **Multilingual TTS** | Female Indian accent reads questions aloud in each language |
| **Streak & gamification** | Streak counter, celebration toast, confetti burst |
| **Doubt Desk** | Students ask doubts in their language; teachers reply with TTS |
| **Full i18n** | Doubt Desk UI translates fully on language change |
| **Teacher Dashboard** | Live class analytics, attention alerts, leaderboard, open doubts |
| **Dark / Light mode** | Persisted in localStorage |
| **Cold-start resilience** | Auto-retries with "Server Waking Up" UI (for Render free tier) |

---

## 🛠️ Local Development

```bash
make setup    # Create backend/.venv and install Python packages
make test     # Run pytest (6 answer-matcher tests)
make run      # Start API on http://localhost:8000 (docs at /docs)
```

Then open `frontend/index.html` via any static server, or use Docker.

---

## 🧪 Tests

```bash
cd backend
.venv/Scripts/python -m pytest tests/ -v   # Windows
# or
python -m pytest tests/ -v                  # Linux/Mac
```

```
tests/test_matcher.py::test_digit_word_and_native   PASSED
tests/test_matcher.py::test_native_script_digits    PASSED
tests/test_matcher.py::test_code_mixed_sentence     PASSED
tests/test_matcher.py::test_whole_word_only         PASSED
tests/test_matcher.py::test_empty_and_wrong         PASSED
tests/test_matcher.py::test_fraction_not_confused   PASSED
6 passed in 0.33s
```

---

## 📡 API Reference

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Server status |
| `GET` | `/api/languages` | Supported languages with metadata |
| `GET` | `/api/quiz/{lang}` | Questions (answers NOT sent to client) |
| `POST` | `/api/quiz/check` | Evaluate a spoken answer |
| `GET` | `/api/doubts` | List student doubts |
| `POST` | `/api/doubts` | Submit a doubt |
| `POST` | `/api/doubts/{id}/reply` | Teacher replies to a doubt |
| `GET` | `/api/dashboard/summary` | Class analytics for teacher |
| `POST` | `/api/tts/speak` | Convert text → speech audio |
| `POST` | `/api/users/login` | Authenticate user |
| `GET` | `/api/users` | List students (teacher only) |

Interactive docs: **http://localhost:8000/docs**
