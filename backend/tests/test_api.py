from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_languages():
    langs = client.get("/api/languages").json()
    assert {l["id"] for l in langs} == {"hi", "kn", "ta", "en"}
    assert all(l["question_count"] >= 8 for l in langs)


def test_quiz_hides_answers():
    qs = client.get("/api/quiz/hi").json()
    assert len(qs) == 3 and "accepted" not in qs[0]


def test_quiz_extended_and_topic_filter():
    all_qs = client.get("/api/quiz/hi?pack=all").json()
    assert len(all_qs) >= 8
    math_qs = client.get("/api/quiz/hi?topic=Math").json()
    assert len(math_qs) >= 3 and all(q["topic"] == "Math" for q in math_qs)


def test_unknown_language():
    assert client.get("/api/quiz/xx").status_code == 404


def test_check_answer():
    r = client.post(
        "/api/quiz/check",
        json={"lang": "hi", "question_id": "q1", "answer": "jawab aath hai"},
    )
    data = r.json()
    assert data["correct"] is True
    assert data["matched_form"] == "aath"

    r = client.post(
        "/api/quiz/check",
        json={"lang": "hi", "question_id": "q1", "answer": "nau"},
    )
    data = r.json()
    assert data["correct"] is False
    assert data["correct_answer"] == "8"


def test_dashboard_and_custom_question():
    client.post("/api/dashboard/reset")
    summary = client.get("/api/dashboard/summary").json()
    assert summary["total_attempts"] == 10

    logged = client.post(
        "/api/dashboard/attempts",
        json={
            "student_name": "Priya",
            "lang": "kn",
            "question_id": "q1",
            "spoken_text": "uttara yentu",
            "input_mode": "voice",
            "correct": True,
            "response_time_ms": 1500,
        },
    )
    assert logged.status_code == 201
    updated = client.get("/api/dashboard/summary").json()
    assert updated["total_attempts"] == 11

    custom = client.post(
        "/api/quiz/custom",
        json={
            "lang": "en",
            "topic": "Geometry",
            "difficulty": "Easy",
            "text": "How many sides does a triangle have?",
            "hint": "Think of 3 corners",
            "accepted": ["3", "three"],
            "options": ["3", "4", "5"],
            "explanation": "A triangle has 3 sides.",
        },
    )
    assert custom.status_code == 201
    qid = custom.json()["id"]
    check_custom = client.post(
        "/api/quiz/check",
        json={"lang": "en", "question_id": qid, "answer": "it has three sides"},
    )
    assert check_custom.json()["correct"] is True
    client.post("/api/dashboard/reset")


def test_tts_serves_cached_kannada_audio():
    r = client.get(
        "/api/tts",
        params={"lang": "kn", "text": "ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಉತ್ತರವನ್ನು ಜೋರಾಗಿ ಹೇಳಿ."},
    )
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("audio/mpeg")
    assert len(r.content) > 1000


def test_check_returns_normalized_words():
    r = client.post(
        "/api/quiz/check",
        json={"lang": "hi", "question_id": "q1", "answer": "jawab aath hai!"},
    )
    data = r.json()
    assert data["correct"] is True
    assert data["normalized_words"] == ["jawab", "aath", "hai"]


def test_doubts_workflow_and_faq():
    client.post("/api/dashboard/reset")
    initial = client.get("/api/doubts").json()
    assert len(initial) >= 4
    open_only = client.get("/api/doubts?status=open").json()
    assert len(open_only) >= 2

    created = client.post(
        "/api/doubts",
        json={
            "student_name": "Kavya",
            "lang": "hi",
            "topic": "Science",
            "question_id": "q2",
            "student_answer": "Digestion",
            "doubt_text": "Dhoop ke bina kya paudhe khana bana sakte hain?",
            "input_mode": "voice",
        },
    )
    assert created.status_code == 201
    doubt_id = created.json()["id"]
    assert created.json()["status"] == "open"
    assert created.json()["question_text"] != ""

    suggestion = client.get(f"/api/doubts/{doubt_id}/suggest-reply").json()
    assert "Kavya" in suggestion["suggested_reply"]

    upvoted = client.post(f"/api/doubts/{doubt_id}/upvote").json()
    assert upvoted["upvotes"] == 1

    replied = client.post(
        f"/api/doubts/{doubt_id}/reply",
        json={
            "teacher_name": "Meena Ma'am",
            "reply_text": "Nahi Kavya, dhoop (sunlight) zaroori hai kyunki usi se urja milti hai.",
            "pin_to_faq": True,
        },
    )
    assert replied.status_code == 200
    assert replied.json()["status"] == "answered"
    assert replied.json()["pinned_faq"] is True

    faqs = client.get("/api/doubts?faq_only=true").json()
    assert any(d["id"] == doubt_id for d in faqs)

    toggled = client.post(f"/api/doubts/{doubt_id}/pin").json()
    assert toggled["pinned_faq"] is False
    client.post("/api/dashboard/reset")


def test_dashboard_leaderboard_alerts_and_csv_export():
    client.post("/api/dashboard/reset")
    summary = client.get("/api/dashboard/summary").json()
    assert "leaderboard" in summary and len(summary["leaderboard"]) > 0
    assert "attention_alerts" in summary
    assert summary["open_doubts_count"] >= 2

    csv_resp = client.get("/api/dashboard/export")
    assert csv_resp.status_code == 200
    assert csv_resp.headers["content-type"].startswith("text/csv")
    assert "student_name,language,topic" in csv_resp.text


def test_student_and_teacher_registration_and_students_directory():
    client.post("/api/dashboard/reset")

    stu_resp = client.post(
        "/api/auth/register/student",
        json={
            "full_name": "Lakshmi Prasad",
            "student_class": "Class 10",
            "usn_roll": "1BG23CS099",
            "email": "lakshmi.prasad@school.edu.in",
            "section": "A",
            "preferred_lang": "kn",
            "phone": "+91 98450 12345",
        },
    )
    assert stu_resp.status_code == 201
    stu = stu_resp.json()
    assert stu["role"] == "student"
    assert stu["usn_roll"] == "1BG23CS099"
    assert stu["student_class"] == "Class 10"

    # Duplicate email or USN should return 409
    dup = client.post(
        "/api/auth/register/student",
        json={
            "full_name": "Other Student",
            "student_class": "Class 10",
            "usn_roll": "1BG23CS099",
            "email": "other@school.edu.in",
        },
    )
    assert dup.status_code == 409

    tch_resp = client.post(
        "/api/auth/register/teacher",
        json={
            "full_name": "Dr. Ramesh Kulkarni",
            "subject": "Physics",
            "email": "ramesh.phy@school.edu.in",
            "department": "Science",
        },
    )
    assert tch_resp.status_code == 201
    assert tch_resp.json()["role"] == "teacher"
    assert tch_resp.json()["subject"] == "Physics"

    login_resp = client.post("/api/auth/login", json={"email": "ramesh.phy@school.edu.in"})
    assert login_resp.status_code == 200
    assert login_resp.json()["full_name"] == "Dr. Ramesh Kulkarni"

    # Teacher views Students Details directory & filters by search/class
    all_students = client.get("/api/students").json()
    assert len(all_students) >= 11
    filtered = client.get("/api/students", params={"search": "1BG23CS099"}).json()
    assert len(filtered) == 1 and filtered[0]["full_name"] == "Lakshmi Prasad"

    detail = client.get(f"/api/students/{stu['id']}").json()
    assert detail["student"]["email"] == "lakshmi.prasad@school.edu.in"
    assert "attempts" in detail and "doubts" in detail

    csv_stu = client.get("/api/students/export")
    assert csv_stu.status_code == 200
    assert "usn_roll,student_class" in csv_stu.text

    # Class-scoped ranking
    c8_rank = client.get("/api/ranking", params={"student_class": "Class 8"}).json()
    assert c8_rank["student_class"] == "Class 8"
    assert len(c8_rank["rankings"]) >= 1
    assert all(r["student_class"] == "Class 8" for r in c8_rank["rankings"])
    assert "Class 8" in c8_rank["available_classes"]

    # Student study details
    study = client.get("/api/study-details", params={"student_name": "Aarav"}).json()
    assert study["student"]["full_name"] == "Aarav"
    assert study["summary"]["total_attempts"] >= 1
    assert len(study["topics_studied"]) >= 1
    assert len(study["studied_questions"]) >= 1
    client.post("/api/dashboard/reset")
