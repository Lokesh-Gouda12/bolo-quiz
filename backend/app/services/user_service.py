"""In-memory student & teacher registration, sign-in, and student directory service."""
import csv
import io
import re
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.schemas import LoginRequest, StudentRegisterRequest, TeacherRegisterRequest
from app.services import dashboard_service, doubt_service, quiz_service

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _seed_users() -> list[dict]:
    now = datetime.now(timezone.utc)
    students = [
        ("Aarav", "Class 8", "BQ26-001", "aarav.sharma@school.edu.in", "A", "hi", "+91 98100 11001", 90),
        ("Diya", "Class 8", "BQ26-002", "diya.verma@school.edu.in", "A", "hi", "+91 98100 11002", 85),
        ("Rohan", "Class 8", "BQ26-003", "rohan.patel@school.edu.in", "B", "hi", "+91 98100 11003", 80),
        ("Karthik", "Class 7", "BQ26-004", "karthik.rao@school.edu.in", "A", "kn", "+91 98100 11004", 75),
        ("Sneha", "Class 7", "BQ26-005", "sneha.gowda@school.edu.in", "A", "kn", "+91 98100 11005", 70),
        ("Meera", "Class 9", "BQ26-006", "meera.iyer@school.edu.in", "B", "ta", "+91 98100 11006", 65),
        ("Arjun", "Class 9", "BQ26-007", "arjun.kumar@school.edu.in", "B", "ta", "+91 98100 11007", 60),
        ("Kavya", "Class 8", "BQ26-008", "kavya.nair@school.edu.in", "A", "en", "+91 98100 11008", 55),
        ("Vikram", "Class 9", "BQ26-009", "vikram.singh@school.edu.in", "A", "en", "+91 98100 11009", 50),
        ("Ananya", "Class 7", "BQ26-010", "ananya.joshi@school.edu.in", "B", "hi", "+91 98100 11010", 45),
    ]
    teachers = [
        ("Meena Ma'am", "Mathematics", "meena.math@school.edu.in", "STEM Department", "+91 99000 22001", 120),
        ("Suresh Sir", "Science", "suresh.sci@school.edu.in", "STEM Department", "+91 99000 22002", 110),
    ]
    records: list[dict] = []
    for name, s_class, usn, email, sec, lang, phone, mins_ago in students:
        records.append(
            {
                "id": f"stu-{uuid4().hex[:8]}",
                "role": "student",
                "full_name": name,
                "email": email,
                "created_at": (now - timedelta(minutes=mins_ago)).isoformat(),
                "student_class": s_class,
                "usn_roll": usn,
                "section": sec,
                "preferred_lang": lang,
                "subject": "",
                "department": "",
                "phone": phone,
            }
        )
    for name, subject, email, dept, phone, mins_ago in teachers:
        records.append(
            {
                "id": f"tch-{uuid4().hex[:8]}",
                "role": "teacher",
                "full_name": name,
                "email": email,
                "created_at": (now - timedelta(minutes=mins_ago)).isoformat(),
                "student_class": "",
                "usn_roll": "",
                "section": "",
                "preferred_lang": "",
                "subject": subject,
                "department": dept,
                "phone": phone,
            }
        )
    return records


_USERS: list[dict] = _seed_users()


def _validate_email(email: str) -> str:
    cleaned = email.strip().lower()
    if not _EMAIL_RE.match(cleaned):
        raise ValueError("Please enter a valid email address.")
    return cleaned


def _find_by_email(email: str) -> dict | None:
    target = email.strip().lower()
    return next((u for u in _USERS if u["email"].lower() == target), None)


def register_student(payload: StudentRegisterRequest) -> dict:
    email = _validate_email(payload.email)
    if _find_by_email(email):
        raise ValueError("An account with this email is already registered.")
    usn_clean = payload.usn_roll.strip()
    if any(
        u["role"] == "student" and u["usn_roll"].strip().lower() == usn_clean.lower()
        for u in _USERS
    ):
        raise ValueError(f"USN / Roll Number '{usn_clean}' is already registered.")
    lang = payload.preferred_lang.strip().lower() or "hi"
    if not quiz_service.get_language(lang):
        lang = "hi"

    rec = {
        "id": f"stu-{uuid4().hex[:8]}",
        "role": "student",
        "full_name": payload.full_name.strip(),
        "email": email,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "student_class": payload.student_class.strip(),
        "usn_roll": usn_clean,
        "section": payload.section.strip(),
        "preferred_lang": lang,
        "subject": "",
        "department": "",
        "phone": payload.phone.strip(),
    }
    _USERS.append(rec)
    return rec


def register_teacher(payload: TeacherRegisterRequest) -> dict:
    email = _validate_email(payload.email)
    if _find_by_email(email):
        raise ValueError("An account with this email is already registered.")

    rec = {
        "id": f"tch-{uuid4().hex[:8]}",
        "role": "teacher",
        "full_name": payload.full_name.strip(),
        "email": email,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "student_class": "",
        "usn_roll": "",
        "section": "",
        "preferred_lang": "",
        "subject": payload.subject.strip(),
        "department": payload.department.strip(),
        "phone": payload.phone.strip(),
    }
    _USERS.append(rec)
    return rec


def login_by_email(payload: LoginRequest) -> dict | None:
    return _find_by_email(payload.email)


def list_teachers() -> list[dict]:
    return [u for u in _USERS if u["role"] == "teacher"]


def _enrich_student(stu: dict) -> dict:
    attempts = dashboard_service.get_attempts_for_student(stu["full_name"])
    doubts = doubt_service.list_doubts(student_name=stu["full_name"])
    n = len(attempts)
    c = sum(1 for a in attempts if a["correct"])
    v = sum(1 for a in attempts if a["input_mode"] == "voice")
    acc = round((c / n) * 100) if n else 0
    vpct = round((v / n) * 100) if n else 0
    timed = [a["response_time_ms"] for a in attempts if a.get("response_time_ms", 0) > 0]
    avg_ms = round(sum(timed) / len(timed)) if timed else 0
    pts = c * 10 + v * 2 + (5 if acc >= 80 and n >= 1 else 0)
    lang_meta = quiz_service.get_language(stu.get("preferred_lang", "")) or {}
    return {
        **stu,
        "preferred_lang_english": lang_meta.get("english", stu.get("preferred_lang", "").upper()),
        "attempts": n,
        "correct": c,
        "accuracy_pct": acc,
        "voice_pct": vpct,
        "avg_response_ms": avg_ms,
        "points": pts,
        "doubts_count": len(doubts),
        "open_doubts_count": sum(1 for d in doubts if d["status"] == "open"),
    }


def list_students(search: str | None = None, student_class: str | None = None) -> list[dict]:
    students = [u for u in _USERS if u["role"] == "student"]
    if student_class and student_class.lower() != "all":
        students = [
            s for s in students if s["student_class"].strip().lower() == student_class.strip().lower()
        ]
    if search and search.strip():
        q = search.strip().lower()
        students = [
            s
            for s in students
            if q in s["full_name"].lower()
            or q in s["usn_roll"].lower()
            or q in s["email"].lower()
            or q in s["student_class"].lower()
        ]
    enriched = [_enrich_student(s) for s in students]
    enriched.sort(key=lambda s: s["created_at"], reverse=True)
    return enriched


def get_student_detail(student_id: str) -> dict | None:
    stu = next((u for u in _USERS if u["id"] == student_id and u["role"] == "student"), None)
    if not stu:
        return None
    enriched = _enrich_student(stu)
    attempts = list(reversed(dashboard_service.get_attempts_for_student(stu["full_name"])))
    doubts = doubt_service.list_doubts(student_name=stu["full_name"])
    return {
        "student": enriched,
        "attempts": attempts,
        "doubts": doubts,
    }


def _compute_badges(
    attempts_count: int,
    accuracy_pct: int,
    voice_count: int,
    voice_pct: int,
    avg_ms: int,
    languages_count: int,
    doubts_count: int,
) -> list[str]:
    badges = []
    if voice_pct >= 75 and voice_count >= 1:
        badges.append("🎙️ Voice Star")
    if accuracy_pct == 100 and attempts_count >= 1:
        badges.append("🎯 Sharp Shooter")
    if avg_ms > 0 and avg_ms <= 2300:
        badges.append("⚡ Quick Thinker")
    if languages_count >= 2:
        badges.append("🌐 Polyglot")
    if doubts_count >= 1:
        badges.append("🙋 Curious Mind")
    return badges


def get_class_ranking(student_class: str | None = None) -> dict:
    all_students = [u for u in _USERS if u["role"] == "student"]
    available_classes = sorted(
        {s["student_class"].strip() for s in all_students if s.get("student_class")}
    )

    if student_class and student_class.lower() != "all":
        target = student_class.strip().lower()
        filtered = [
            s for s in all_students if s["student_class"].strip().lower() == target
        ]
    else:
        filtered = all_students

    entries = []
    for stu in filtered:
        enriched = _enrich_student(stu)
        attempts = dashboard_service.get_attempts_for_student(stu["full_name"])
        voice_count = sum(1 for a in attempts if a["input_mode"] == "voice")
        langs_count = len({a["lang"] for a in attempts})
        badges = _compute_badges(
            enriched["attempts"],
            enriched["accuracy_pct"],
            voice_count,
            enriched["voice_pct"],
            enriched["avg_response_ms"],
            langs_count,
            enriched["doubts_count"],
        )
        entries.append(
            {
                "id": enriched["id"],
                "student_name": enriched["full_name"],
                "usn_roll": enriched["usn_roll"],
                "student_class": enriched["student_class"],
                "section": enriched["section"],
                "preferred_lang_english": enriched["preferred_lang_english"],
                "attempts": enriched["attempts"],
                "correct": enriched["correct"],
                "accuracy_pct": enriched["accuracy_pct"],
                "voice_pct": enriched["voice_pct"],
                "avg_response_ms": enriched["avg_response_ms"],
                "points": enriched["points"],
                "badges": badges,
            }
        )

    entries.sort(
        key=lambda r: (
            -r["points"],
            -r["accuracy_pct"],
            r["avg_response_ms"] if r["avg_response_ms"] > 0 else 999999,
            r["student_name"].lower(),
        )
    )
    for idx, item in enumerate(entries, start=1):
        item["rank"] = idx

    return {
        "student_class": student_class or "all",
        "available_classes": available_classes,
        "rankings": entries,
    }


def get_study_details(student_name: str) -> dict:
    name_clean = student_name.strip() or "Guest Student"
    stu = next(
        (
            u
            for u in _USERS
            if u["role"] == "student" and u["full_name"].strip().lower() == name_clean.lower()
        ),
        None,
    )
    attempts = dashboard_service.get_attempts_for_student(name_clean)
    doubts = doubt_service.list_doubts(student_name=name_clean)

    total = len(attempts)
    correct_count = sum(1 for a in attempts if a["correct"])
    accuracy_pct = round((correct_count / total) * 100) if total else 0
    voice_attempts = sum(1 for a in attempts if a["input_mode"] == "voice")
    tap_attempts = sum(1 for a in attempts if a["input_mode"] == "tap")
    type_attempts = sum(1 for a in attempts if a["input_mode"] == "type")
    voice_pct = round((voice_attempts / total) * 100) if total else 0
    timed = [a["response_time_ms"] for a in attempts if a.get("response_time_ms", 0) > 0]
    total_study_ms = sum(a.get("response_time_ms", 0) for a in attempts)
    avg_response_ms = round(sum(timed) / len(timed)) if timed else 0
    points = correct_count * 10 + voice_attempts * 2 + (5 if accuracy_pct >= 80 and total >= 1 else 0)
    langs_count = len({a["lang"] for a in attempts})
    badges = _compute_badges(
        total,
        accuracy_pct,
        voice_attempts,
        voice_pct,
        avg_response_ms,
        langs_count,
        len(doubts),
    )

    # Class rank if registered
    class_rank = None
    class_total = 0
    if stu and stu.get("student_class"):
        ranking_data = get_class_ranking(stu["student_class"])
        class_total = len(ranking_data["rankings"])
        match = next(
            (
                r
                for r in ranking_data["rankings"]
                if r["student_name"].strip().lower() == name_clean.lower()
            ),
            None,
        )
        if match:
            class_rank = match["rank"]

    # Breakdown by topic (What they studied)
    topic_map: dict[str, list[dict]] = {}
    for a in attempts:
        topic_map.setdefault(a.get("topic", "General"), []).append(a)
    topics_studied = []
    for topic, items in sorted(topic_map.items()):
        n = len(items)
        c = sum(1 for x in items if x["correct"])
        acc = round((c / n) * 100) if n else 0
        mastery = "Mastered" if acc >= 80 else ("Practicing" if acc >= 50 else "Needs Focus")
        topics_studied.append(
            {
                "topic": topic,
                "attempts": n,
                "correct": c,
                "accuracy_pct": acc,
                "mastery_label": mastery,
                "questions_practiced": len({(x["lang"], x["question_id"]) for x in items}),
                "last_studied_at": items[-1]["timestamp"],
            }
        )

    # Breakdown by language
    lang_map: dict[str, list[dict]] = {}
    for a in attempts:
        lang_map.setdefault(a["lang"], []).append(a)
    languages_studied = []
    for lid, items in lang_map.items():
        lmeta = quiz_service.get_language(lid) or {}
        n = len(items)
        c = sum(1 for x in items if x["correct"])
        v = sum(1 for x in items if x["input_mode"] == "voice")
        languages_studied.append(
            {
                "lang": lid,
                "name": lmeta.get("name", lid.upper()),
                "english": lmeta.get("english", lid),
                "attempts": n,
                "correct": c,
                "accuracy_pct": round((c / n) * 100) if n else 0,
                "voice_pct": round((v / n) * 100) if n else 0,
            }
        )

    # Unique questions studied with revision status & explanation
    q_map: dict[tuple[str, str], list[dict]] = {}
    for a in attempts:
        q_map.setdefault((a["lang"], a["question_id"]), []).append(a)
    studied_questions = []
    for (lid, qid), items in q_map.items():
        q_obj = quiz_service.get_question(lid, qid) or {}
        lmeta = quiz_service.get_language(lid) or {}
        latest = items[-1]
        c = sum(1 for x in items if x["correct"])
        studied_questions.append(
            {
                "lang": lid,
                "lang_english": lmeta.get("english", lid),
                "question_id": qid,
                "question_text": q_obj.get("text", latest.get("question_text", qid)),
                "topic": q_obj.get("topic", latest.get("topic", "General")),
                "explanation": q_obj.get("explanation_native") or q_obj.get("explanation", ""),
                "attempts": len(items),
                "correct_count": c,
                "status": "Mastered" if latest["correct"] else "Needs Revision",
                "last_spoken_text": latest["spoken_text"],
                "last_mode": latest["input_mode"],
                "last_studied_at": latest["timestamp"],
            }
        )
    studied_questions.sort(key=lambda x: x["last_studied_at"], reverse=True)

    # Personalized study recommendations
    recommendations = []
    weak_topics = [t["topic"] for t in topics_studied if t["accuracy_pct"] < 70]
    if total == 0:
        recommendations.append("Start your first Quick Warmup quiz to begin building your study record!")
    else:
        if weak_topics:
            recommendations.append(f"Revise {', '.join(weak_topics)} — review the missed explanations below and retry.")
        if voice_pct < 60:
            recommendations.append("Try answering more questions aloud using the microphone to boost speaking fluency.")
        if langs_count == 1:
            recommendations.append("Challenge yourself by trying a quiz in another Indian language too!")
        if not recommendations:
            recommendations.append("Awesome consistency! Try the Full Challenge pack across All Topics to keep your top rank.")

    return {
        "student": {
            "full_name": stu["full_name"] if stu else name_clean,
            "student_class": stu["student_class"] if stu else "",
            "usn_roll": stu["usn_roll"] if stu else "",
            "section": stu["section"] if stu else "",
            "email": stu["email"] if stu else "",
            "preferred_lang": stu["preferred_lang"] if stu else "",
        },
        "summary": {
            "total_attempts": total,
            "correct_attempts": correct_count,
            "accuracy_pct": accuracy_pct,
            "points": points,
            "class_rank": class_rank,
            "class_total_students": class_total,
            "total_study_time_sec": round(total_study_ms / 1000, 1),
            "avg_response_ms": avg_response_ms,
            "voice_attempts": voice_attempts,
            "tap_attempts": tap_attempts,
            "type_attempts": type_attempts,
            "voice_pct": voice_pct,
            "badges": badges,
            "doubts_count": len(doubts),
        },
        "topics_studied": topics_studied,
        "languages_studied": languages_studied,
        "studied_questions": studied_questions,
        "doubts": doubts,
        "recommendations": recommendations,
    }


def export_students_csv(search: str | None = None, student_class: str | None = None) -> str:
    rows = list_students(search=search, student_class=student_class)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "full_name",
            "usn_roll",
            "student_class",
            "section",
            "email",
            "phone",
            "preferred_lang",
            "attempts",
            "correct",
            "accuracy_pct",
            "voice_pct",
            "points",
            "doubts_count",
            "registered_at",
        ]
    )
    for s in rows:
        writer.writerow(
            [
                s["full_name"],
                s["usn_roll"],
                s["student_class"],
                s["section"],
                s["email"],
                s["phone"],
                s["preferred_lang_english"],
                s["attempts"],
                s["correct"],
                s["accuracy_pct"],
                s["voice_pct"],
                s["points"],
                s["doubts_count"],
                s["created_at"],
            ]
        )
    return buf.getvalue()


def reset_users() -> None:
    global _USERS
    _USERS = _seed_users()
