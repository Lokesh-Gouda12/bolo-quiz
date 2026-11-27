"""Loads questions from data/questions.json and serves them."""
import json
from functools import lru_cache
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "questions.json"


@lru_cache(maxsize=1)
def load_data() -> dict:
    with DATA_FILE.open(encoding="utf-8") as f:
        return json.load(f)


def get_languages() -> list[dict]:
    return [{k: v for k, v in lang.items() if k != "questions"} for lang in load_data()["languages"]]


def get_language(lang_id: str) -> dict | None:
    return next((l for l in load_data()["languages"] if l["id"] == lang_id), None)


def get_question(lang_id: str, question_id: str) -> dict | None:
    lang = get_language(lang_id)
    if not lang:
        return None
    return next((q for q in lang["questions"] if q["id"] == question_id), None)
