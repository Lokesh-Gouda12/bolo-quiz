"""Loads questions from data/questions.json, manages teacher-created custom questions, and serves them."""
import json
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

from app.schemas import CustomQuestionCreate

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "questions.json"
_CUSTOM_QUESTIONS: dict[str, list[dict]] = defaultdict(list)

PUBLIC_QUESTION_FIELDS = (
    "id",
    "text",
    "hint",
    "options",
    "topic",
    "difficulty",
    "sample_phrases",
    "speak_native",
    "speak_phonetic",
)


@lru_cache(maxsize=1)
def load_data() -> dict:
    with DATA_FILE.open(encoding="utf-8") as f:
        return json.load(f)


def _all_questions_for_lang(lang: dict) -> list[dict]:
    return [*lang["questions"], *_CUSTOM_QUESTIONS.get(lang["id"], [])]


def get_languages() -> list[dict]:
    result = []
    for lang in load_data()["languages"]:
        item = {k: v for k, v in lang.items() if k != "questions"}
        item["question_count"] = len(_all_questions_for_lang(lang))
        result.append(item)
    return result


def get_language(lang_id: str) -> dict | None:
    return next((l for l in load_data()["languages"] if l["id"] == lang_id), None)


def _to_public_question(q: dict) -> dict:
    return {
        k: q.get(
            k,
            [] if k == "sample_phrases" else ("" if k.startswith("speak_") else "General"),
        )
        for k in PUBLIC_QUESTION_FIELDS
    }


def get_questions(
    lang_id: str, pack: str = "core", topic: str | None = None
) -> list[dict] | None:
    lang = get_language(lang_id)
    if not lang:
        return None
    questions = _all_questions_for_lang(lang)
    if topic and topic.lower() != "all":
        filtered = [
            q for q in questions if q.get("topic", "General").lower() == topic.lower()
        ]
    elif pack == "all":
        filtered = questions
    else:
        filtered = [q for q in questions if q.get("pack", "core") == "core"]
    return [_to_public_question(q) for q in filtered]


def get_question(lang_id: str, question_id: str) -> dict | None:
    lang = get_language(lang_id)
    if not lang:
        return None
    return next(
        (q for q in _all_questions_for_lang(lang) if q["id"] == question_id), None
    )


def add_custom_question(payload: CustomQuestionCreate) -> dict | None:
    lang = get_language(payload.lang)
    if not lang:
        return None
    existing = _CUSTOM_QUESTIONS[payload.lang]
    q_id = f"custom-{len(existing) + 1}"
    prompt_text = payload.text.strip()
    new_q = {
        "id": q_id,
        "pack": "extended",
        "topic": payload.topic.strip(),
        "difficulty": payload.difficulty,
        "text": prompt_text,
        "speak_native": prompt_text,
        "speak_phonetic": prompt_text,
        "hint": payload.hint.strip() or "Say your answer out loud",
        "sample_phrases": [a.strip() for a in payload.accepted[:3] if a.strip()],
        "accepted": [a.strip() for a in payload.accepted if a.strip()],
        "options": [o.strip() for o in payload.options if o.strip()],
        "explanation": payload.explanation.strip(),
        "misconceptions": payload.misconceptions or [],
    }
    existing.append(new_q)
    return _to_public_question(new_q)


def clear_custom_questions() -> None:
    _CUSTOM_QUESTIONS.clear()
