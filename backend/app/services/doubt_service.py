"""In-memory Student Doubt Desk & Teacher Q&A workflow with seeded multilingual doubts."""
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.schemas import DoubtCreate, DoubtReplyCreate
from app.services import quiz_service


def _seed_doubts() -> list[dict]:
    now = datetime.now(timezone.utc)
    samples = [
        {
            "student_name": "Rohan",
            "lang": "hi",
            "question_id": "q1",
            "student_answer": "nau",
            "doubt_text": "Ma'am, 5 aur 3 ko jaldi aur bina galti ke kaise ginein? Mujhe 9 lag raha tha.",
            "input_mode": "voice",
            "status": "answered",
            "teacher_name": "Meena Ma'am",
            "reply_text": "Bahut achha sawal Rohan! 5 ko dimaag mein rakho aur aage 3 ungliyan gino: 6, 7, 8. Isliye sahi jawab 8 hai.",
            "mins_ago": 24,
            "replied_mins_ago": 19,
            "upvotes": 4,
            "pinned_faq": True,
        },
        {
            "student_name": "Arjun",
            "lang": "kn",
            "question_id": "q2",
            "student_answer": "Digestion",
            "doubt_text": "Sir, gidagalige aahara tayaru madalu belaku yaake beku?",
            "input_mode": "voice",
            "status": "answered",
            "teacher_name": "Suresh Sir",
            "reply_text": "Olleya prashne Arjun! Surya belaku gidagalige shakti (energy) koduttade. Ee shaktiyinda neeru mattu gaali upayogisi aahara tayaru maduttave — idanne photosynthesis antare.",
            "mins_ago": 17,
            "replied_mins_ago": 12,
            "upvotes": 3,
            "pinned_faq": True,
        },
        {
            "student_name": "Meera",
            "lang": "ta",
            "question_id": "q3",
            "student_answer": "1/4",
            "doubt_text": "1/2 + 1/2 eppadi 1 aagum? 2/4 aagaadhaa?",
            "input_mode": "voice",
            "status": "open",
            "teacher_name": None,
            "reply_text": None,
            "mins_ago": 7,
            "replied_mins_ago": None,
            "upvotes": 2,
            "pinned_faq": False,
        },
        {
            "student_name": "Vikram",
            "lang": "en",
            "question_id": "q6",
            "student_answer": "",
            "doubt_text": "Does water still boil at 100°C on high mountains like Shimla or Leh?",
            "input_mode": "type",
            "status": "open",
            "teacher_name": None,
            "reply_text": None,
            "mins_ago": 3,
            "replied_mins_ago": None,
            "upvotes": 5,
            "pinned_faq": False,
        },
    ]

    records: list[dict] = []
    for item in samples:
        lang_meta = quiz_service.get_language(item["lang"]) or {}
        q = quiz_service.get_question(item["lang"], item["question_id"]) or {}
        created_at = (now - timedelta(minutes=item["mins_ago"])).isoformat()
        replied_at = (
            (now - timedelta(minutes=item["replied_mins_ago"])).isoformat()
            if item["replied_mins_ago"] is not None
            else None
        )
        records.append(
            {
                "id": f"d-{uuid4().hex[:8]}",
                "created_at": created_at,
                "student_name": item["student_name"],
                "lang": item["lang"],
                "lang_english": lang_meta.get("english", item["lang"]),
                "topic": q.get("topic", "General"),
                "question_id": item["question_id"],
                "question_text": q.get("text", ""),
                "student_answer": item["student_answer"],
                "doubt_text": item["doubt_text"],
                "input_mode": item["input_mode"],
                "status": item["status"],
                "teacher_name": item["teacher_name"],
                "reply_text": item["reply_text"],
                "replied_at": replied_at,
                "upvotes": item["upvotes"],
                "pinned_faq": item["pinned_faq"],
            }
        )
    return records


_DOUBTS: list[dict] = _seed_doubts()


def list_doubts(
    lang: str | None = None,
    status: str | None = None,
    student_name: str | None = None,
    question_id: str | None = None,
    faq_only: bool = False,
) -> list[dict]:
    items = list(_DOUBTS)
    if lang and lang != "all":
        items = [d for d in items if d["lang"] == lang]
    if status and status != "all":
        items = [d for d in items if d["status"] == status]
    if student_name:
        target = student_name.strip().lower()
        items = [d for d in items if d["student_name"].strip().lower() == target]
    if question_id:
        items = [d for d in items if d.get("question_id") == question_id]
    if faq_only:
        items = [d for d in items if d.get("pinned_faq") and d["status"] == "answered"]
    # Show newest first
    return sorted(items, key=lambda d: d["created_at"], reverse=True)


def get_doubt(doubt_id: str) -> dict | None:
    return next((d for d in _DOUBTS if d["id"] == doubt_id), None)


def create_doubt(payload: DoubtCreate) -> dict | None:
    lang_meta = quiz_service.get_language(payload.lang)
    if not lang_meta:
        return None
    q = (
        quiz_service.get_question(payload.lang, payload.question_id)
        if payload.question_id
        else None
    )
    rec = {
        "id": f"d-{uuid4().hex[:8]}",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "student_name": payload.student_name.strip() or "Guest Student",
        "lang": payload.lang,
        "lang_english": lang_meta.get("english", payload.lang),
        "topic": (q.get("topic") if q else None) or payload.topic.strip() or "General",
        "question_id": payload.question_id,
        "question_text": (q.get("text") if q else "") or payload.question_text.strip(),
        "student_answer": payload.student_answer.strip(),
        "doubt_text": payload.doubt_text.strip(),
        "input_mode": payload.input_mode,
        "status": "open",
        "teacher_name": None,
        "reply_text": None,
        "replied_at": None,
        "upvotes": 0,
        "pinned_faq": False,
    }
    _DOUBTS.append(rec)
    return rec


def reply_doubt(doubt_id: str, payload: DoubtReplyCreate) -> dict | None:
    doubt = get_doubt(doubt_id)
    if not doubt:
        return None
    doubt["status"] = "answered"
    doubt["teacher_name"] = payload.teacher_name.strip() or "Teacher"
    doubt["reply_text"] = payload.reply_text.strip()
    doubt["replied_at"] = datetime.now(timezone.utc).isoformat()
    if payload.pin_to_faq:
        doubt["pinned_faq"] = True
    return doubt


def upvote_doubt(doubt_id: str) -> dict | None:
    doubt = get_doubt(doubt_id)
    if not doubt:
        return None
    doubt["upvotes"] = int(doubt.get("upvotes", 0)) + 1
    return doubt


def toggle_pin_doubt(doubt_id: str) -> dict | None:
    doubt = get_doubt(doubt_id)
    if not doubt:
        return None
    doubt["pinned_faq"] = not bool(doubt.get("pinned_faq"))
    return doubt


def suggest_reply(doubt_id: str) -> str | None:
    """Generate a helpful, offline, context-aware draft reply for the teacher."""
    doubt = get_doubt(doubt_id)
    if not doubt:
        return None
    q = (
        quiz_service.get_question(doubt["lang"], doubt["question_id"])
        if doubt.get("question_id")
        else None
    )
    student = doubt["student_name"]
    text_low = doubt["doubt_text"].lower()

    if "mountain" in text_low or "boil" in text_low or "100" in text_low:
        return (
            f"Great observation, {student}! At sea level water boils at 100°C. "
            "High up in the mountains (like Leh or Shimla), air pressure is lower, "
            "so water actually boils below 100°C (around 88–95°C)!"
        )
    if "1/2" in text_low or "2/4" in text_low or "fraction" in text_low or "paadhi" in text_low:
        return (
            f"Super question, {student}! When adding fractions with the same bottom number (1/2 + 1/2), "
            "we only add the top numbers: (1+1)/2 = 2/2 = 1 whole. Imagine two half-rotis joining to make 1 full roti!"
        )
    if q:
        hint = q.get("hint", "")
        exp = q.get("explanation", "")
        hint_part = f" Hint to remember: {hint}." if hint else ""
        return f"Great question, {student}! {exp}{hint_part} Try speaking the answer once again to lock it in!"
    return (
        f"Thanks for asking, {student}! Let's break down this {doubt['topic']} concept step-by-step "
        "in class together. Feel free to try the practice question again after reading the hint!"
    )


def get_stats() -> dict:
    total = len(_DOUBTS)
    open_count = sum(1 for d in _DOUBTS if d["status"] == "open")
    answered_count = total - open_count
    faq_count = sum(1 for d in _DOUBTS if d.get("pinned_faq") and d["status"] == "answered")
    return {
        "total_doubts": total,
        "open_doubts": open_count,
        "answered_doubts": answered_count,
        "faq_count": faq_count,
    }


def reset_doubts() -> list[dict]:
    global _DOUBTS
    _DOUBTS = _seed_doubts()
    return list_doubts()
