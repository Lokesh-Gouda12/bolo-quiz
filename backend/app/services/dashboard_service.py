"""In-memory classroom analytics & live attempt feed for the Teacher Dashboard."""
import csv
import io
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.schemas import AttemptCreate
from app.services import answer_matcher, doubt_service, quiz_service


def _resolve_misconception(q: dict, spoken_text: str, correct: bool) -> tuple[str, str, str]:
    if correct or not q:
        return "", "", ""
    hit = answer_matcher.match_misconception(spoken_text, q.get("misconceptions", []))
    if not hit:
        return "", "", ""
    return hit["code"], hit["label"], hit["feedback"]


def _seed_attempts() -> list[dict]:
    now = datetime.now(timezone.utc)
    samples = [
        ("Aarav", "hi", "q1", "jawab aath hai", "voice", True, 2400, 18),
        ("Diya", "hi", "q2", "prakash sansleshan", "voice", True, 3100, 16),
        ("Rohan", "hi", "q1", "nau", "voice", False, 2900, 14),
        ("Karthik", "kn", "q1", "uttara yentu", "voice", True, 2200, 12),
        ("Sneha", "kn", "q3", "ondu", "voice", True, 1950, 10),
        ("Meera", "ta", "q1", "vidai ettu", "voice", True, 2600, 8),
        ("Arjun", "ta", "q2", "Digestion", "tap", False, 3400, 6),
        ("Kavya", "en", "q2", "it is photosynthesis", "voice", True, 2800, 4),
        ("Vikram", "en", "q3", "1/4", "voice", False, 2100, 2),
        ("Ananya", "hi", "q3", "एक", "voice", True, 1850, 1),
    ]
    records = []
    for name, lang, qid, spoken, mode, ok, ms, mins_ago in samples:
        q = quiz_service.get_question(lang, qid) or {}
        m_code, m_label, _ = _resolve_misconception(q, spoken, ok)
        ts = (now - timedelta(minutes=mins_ago)).isoformat()
        records.append(
            {
                "id": uuid4().hex[:10],
                "timestamp": ts,
                "student_name": name,
                "lang": lang,
                "question_id": qid,
                "question_text": q.get("text", qid),
                "topic": q.get("topic", "General"),
                "spoken_text": spoken,
                "input_mode": mode,
                "correct": ok,
                "response_time_ms": ms,
                "misconception_code": m_code,
                "misconception_label": m_label,
            }
        )
    return records


_ATTEMPTS: list[dict] = _seed_attempts()


def record_attempt(payload: AttemptCreate) -> dict:
    q = quiz_service.get_question(payload.lang, payload.question_id) or {}
    m_code = payload.misconception_code.strip()
    m_label = payload.misconception_label.strip()
    if not payload.correct and not m_label:
        m_code, m_label, _ = _resolve_misconception(q, payload.spoken_text, False)
    rec = {
        "id": uuid4().hex[:10],
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "student_name": payload.student_name.strip() or "Guest Student",
        "lang": payload.lang,
        "question_id": payload.question_id,
        "question_text": q.get("text", payload.question_id),
        "topic": q.get("topic", "General"),
        "spoken_text": payload.spoken_text.strip(),
        "input_mode": payload.input_mode,
        "correct": payload.correct,
        "response_time_ms": payload.response_time_ms,
        "misconception_code": m_code,
        "misconception_label": m_label,
    }
    _ATTEMPTS.append(rec)
    return rec


def get_summary(lang_filter: str | None = None) -> dict:
    langs = {l["id"]: l for l in quiz_service.get_languages()}
    filtered = [
        a for a in _ATTEMPTS if not lang_filter or lang_filter == "all" or a["lang"] == lang_filter
    ]
    total = len(filtered)
    correct_count = sum(1 for a in filtered if a["correct"])
    voice_count = sum(1 for a in filtered if a["input_mode"] == "voice")
    students = {a["student_name"].lower() for a in filtered}
    timed = [a["response_time_ms"] for a in filtered if a["response_time_ms"] > 0]

    # Breakdown by language (always across all languages for comparison chart)
    lang_buckets: dict[str, list[dict]] = defaultdict(list)
    for a in _ATTEMPTS:
        lang_buckets[a["lang"]].append(a)

    by_language = []
    for lid, lmeta in langs.items():
        items = lang_buckets.get(lid, [])
        n = len(items)
        c = sum(1 for x in items if x["correct"])
        by_language.append(
            {
                "lang": lid,
                "name": lmeta["name"],
                "english": lmeta["english"],
                "attempts": n,
                "correct": c,
                "accuracy_pct": round((c / n) * 100) if n else 0,
            }
        )

    # Breakdown by topic
    topic_buckets: dict[str, list[dict]] = defaultdict(list)
    for a in filtered:
        topic_buckets[a.get("topic", "General")].append(a)
    by_topic = []
    for topic, items in sorted(topic_buckets.items()):
        n = len(items)
        c = sum(1 for x in items if x["correct"])
        by_topic.append(
            {
                "topic": topic,
                "attempts": n,
                "correct": c,
                "accuracy_pct": round((c / n) * 100) if n else 0,
            }
        )

    # Question-level insights
    q_buckets: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for a in filtered:
        q_buckets[(a["lang"], a["question_id"])].append(a)

    question_insights = []
    for (lid, qid), items in q_buckets.items():
        n = len(items)
        c = sum(1 for x in items if x["correct"])
        sample_spoken = []
        for x in reversed(items):
            if x["spoken_text"] and x["spoken_text"] not in sample_spoken:
                sample_spoken.append(x["spoken_text"])
            if len(sample_spoken) >= 3:
                break
        question_insights.append(
            {
                "lang": lid,
                "lang_english": langs.get(lid, {}).get("english", lid),
                "question_id": qid,
                "question_text": items[-1]["question_text"],
                "topic": items[-1].get("topic", "General"),
                "attempts": n,
                "correct": c,
                "accuracy_pct": round((c / n) * 100) if n else 0,
                "sample_spoken": sample_spoken,
            }
        )
    question_insights.sort(key=lambda x: (-x["attempts"], x["accuracy_pct"]))

    # Student leaderboard & classroom badges (computed over filtered attempts)
    student_buckets: dict[str, list[dict]] = defaultdict(list)
    for a in filtered:
        student_buckets[a["student_name"].strip() or "Guest Student"].append(a)

    all_doubts = doubt_service.list_doubts(lang=lang_filter)
    doubts_by_student: dict[str, int] = defaultdict(int)
    for d in all_doubts:
        doubts_by_student[d["student_name"].strip().lower()] += 1

    leaderboard = []
    for s_name, items in student_buckets.items():
        n = len(items)
        c = sum(1 for x in items if x["correct"])
        v = sum(1 for x in items if x["input_mode"] == "voice")
        acc = round((c / n) * 100) if n else 0
        vpct = round((v / n) * 100) if n else 0
        s_timed = [x["response_time_ms"] for x in items if x["response_time_ms"] > 0]
        avg_ms = round(sum(s_timed) / len(s_timed)) if s_timed else 0
        langs_tried = len({x["lang"] for x in items})
        pts = c * 10 + v * 2 + (5 if acc >= 80 else 0)
        badges = []
        if vpct >= 75 and v >= 1:
            badges.append("🎙️ Voice Star")
        if acc == 100 and n >= 1:
            badges.append("🎯 Sharp Shooter")
        if avg_ms > 0 and avg_ms <= 2300:
            badges.append("⚡ Quick Thinker")
        if langs_tried >= 2:
            badges.append("🌐 Polyglot")
        if doubts_by_student.get(s_name.lower(), 0) >= 1:
            badges.append("🙋 Curious Mind")
        leaderboard.append(
            {
                "student_name": s_name,
                "attempts": n,
                "correct": c,
                "accuracy_pct": acc,
                "voice_pct": vpct,
                "avg_response_ms": avg_ms,
                "languages_count": langs_tried,
                "points": pts,
                "badges": badges,
            }
        )
    leaderboard.sort(key=lambda r: (-r["points"], -r["accuracy_pct"], r["avg_response_ms"]))

    # Aggregate misconception patterns across wrong answers (far more useful than raw scores!)
    misc_buckets: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for a in filtered:
        if not a["correct"] and a.get("misconception_label"):
            key = (a.get("misconception_code") or a["misconception_label"], a["misconception_label"])
            misc_buckets[key].append(a)

    misconception_insights = []
    for (m_code, m_label), items in misc_buckets.items():
        latest = items[-1]
        q_obj = quiz_service.get_question(latest["lang"], latest["question_id"]) or {}
        _, _, m_feedback = _resolve_misconception(q_obj, latest["spoken_text"], False)
        unique_students = []
        for x in items:
            if x["student_name"] not in unique_students:
                unique_students.append(x["student_name"])
        sample_spoken = []
        for x in reversed(items):
            if x["spoken_text"] and x["spoken_text"] not in sample_spoken:
                sample_spoken.append(x["spoken_text"])
            if len(sample_spoken) >= 3:
                break
        misconception_insights.append(
            {
                "misconception_code": m_code,
                "misconception_label": m_label,
                "count": len(items),
                "student_count": len(unique_students),
                "students": unique_students,
                "lang": latest["lang"],
                "lang_english": langs.get(latest["lang"], {}).get("english", latest["lang"]),
                "topic": latest.get("topic", "General"),
                "question_id": latest["question_id"],
                "question_text": latest.get("question_text", ""),
                "sample_spoken": sample_spoken,
                "recommended_fix": m_feedback or q_obj.get("explanation_native") or q_obj.get("explanation", ""),
            }
        )
    misconception_insights.sort(key=lambda x: (-x["student_count"], -x["count"], x["misconception_label"]))

    # Actionable teacher attention alerts
    attention_alerts = []
    for m_ins in misconception_insights[:3]:
        noun = "student" if m_ins["student_count"] == 1 else "students"
        attention_alerts.append(
            {
                "kind": "misconception",
                "title": f"{m_ins['student_count']} {noun}: {m_ins['misconception_label']}",
                "detail": f"{m_ins['lang_english']} • {m_ins['topic']} — Tip: {m_ins['recommended_fix']}",
            }
        )
    for q_ins in question_insights:
        if q_ins["attempts"] >= 1 and q_ins["accuracy_pct"] < 60:
            attention_alerts.append(
                {
                    "kind": "tricky_question",
                    "title": f"{q_ins['lang_english']} • {q_ins['topic']}",
                    "detail": f"\"{q_ins['question_text']}\" has {q_ins['accuracy_pct']}% accuracy ({q_ins['correct']}/{q_ins['attempts']}).",
                }
            )
    for stu in leaderboard:
        if stu["attempts"] >= 1 and stu["accuracy_pct"] < 50:
            attention_alerts.append(
                {
                    "kind": "student_support",
                    "title": f"Support needed: {stu['student_name']}",
                    "detail": f"Currently at {stu['accuracy_pct']}% accuracy across {stu['attempts']} attempt(s).",
                }
            )

    doubt_stats = doubt_service.get_stats()

    return {
        "total_attempts": total,
        "correct_attempts": correct_count,
        "accuracy_pct": round((correct_count / total) * 100) if total else 0,
        "voice_pct": round((voice_count / total) * 100) if total else 0,
        "active_students": len(students),
        "avg_response_ms": round(sum(timed) / len(timed)) if timed else 0,
        "open_doubts_count": doubt_stats["open_doubts"],
        "total_doubts_count": doubt_stats["total_doubts"],
        "by_language": by_language,
        "by_topic": by_topic,
        "question_insights": question_insights[:10],
        "misconception_insights": misconception_insights[:10],
        "leaderboard": leaderboard[:15],
        "attention_alerts": attention_alerts[:6],
        "recent_attempts": list(reversed(filtered[-40:])),
    }


def export_csv(lang_filter: str | None = None) -> str:
    filtered = [
        a for a in _ATTEMPTS if not lang_filter or lang_filter == "all" or a["lang"] == lang_filter
    ]
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "timestamp",
            "student_name",
            "language",
            "topic",
            "question_id",
            "question_text",
            "spoken_text",
            "input_mode",
            "correct",
            "response_time_ms",
        ]
    )
    for a in filtered:
        writer.writerow(
            [
                a["timestamp"],
                a["student_name"],
                a["lang"],
                a.get("topic", "General"),
                a["question_id"],
                a.get("question_text", ""),
                a["spoken_text"],
                a["input_mode"],
                "Yes" if a["correct"] else "No",
                a.get("response_time_ms", 0),
            ]
        )
    return buf.getvalue()


def get_attempts_for_student(student_name: str) -> list[dict]:
    target = student_name.strip().lower()
    if not target:
        return []
    return [a for a in _ATTEMPTS if a["student_name"].strip().lower() == target]


def reset_demo() -> dict:
    global _ATTEMPTS
    _ATTEMPTS = _seed_attempts()
    return get_summary()
