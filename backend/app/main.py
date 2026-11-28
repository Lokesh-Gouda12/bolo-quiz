from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import config
from app.routers import dashboard, doubts, health, quiz, tts, users

app = FastAPI(title=config.APP_NAME)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api")
app.include_router(quiz.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(doubts.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(tts.router, prefix="/api")
