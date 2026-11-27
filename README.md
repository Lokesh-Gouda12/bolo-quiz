# Bolo Quiz

A voice-first spoken quiz for students in India. Students answer out loud in their own language
(Hindi, Kannada, Tamil, English), including mixed speech like "jawab aath hai". Teachers get a class dashboard.

## Structure
```
backend/    FastAPI service (API, answer matching, question data, tests)
frontend/   Static web app (HTML, CSS, JS) served by Nginx
docs/       Notes, pitch deck text, demo script
docker-compose.yml   Starts both services with one command
```

## Run with Docker (what the judges will do)
```
docker compose up --build
```
Open http://localhost:3000. No secret keys are needed.

## Run locally for development
```
make setup     # creates backend/.venv and installs packages
make test      # runs the tests
make run       # API on http://localhost:8000 (docs at /docs)
```
Open `frontend/index.html` through a static server, or use Docker.

## API
| Method | Path | What it does |
|---|---|---|
| GET | /api/health | Server status |
| GET | /api/languages | Supported languages |
| GET | /api/quiz/{lang} | Questions (answers are not sent) |
| POST | /api/quiz/check | Checks a spoken answer |

## Team workflow
Branch per feature (`feature/quiz-screen`), open a pull request, lead merges into `main`.
