"""App settings, read from environment variables. Every value has a safe default,
so the app starts without a .env file and without any secret keys."""
import os

APP_NAME = os.getenv("APP_NAME", "Bolo Quiz API")
APP_ENV = os.getenv("APP_ENV", "development")
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8000,http://127.0.0.1:8000,http://localhost:5500,http://127.0.0.1:5500,https://bolo-quiz-frontend.onrender.com",
    ).split(",")
    if o.strip()
]
# Optional. Only used by future AI features. Missing key must never crash the app.
AI_API_KEY = os.getenv("AI_API_KEY", "")
