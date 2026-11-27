from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_languages():
    langs = client.get("/api/languages").json()
    assert {l["id"] for l in langs} == {"hi", "kn", "ta", "en"}


def test_quiz_hides_answers():
    qs = client.get("/api/quiz/hi").json()
    assert len(qs) == 3 and "accepted" not in qs[0]


def test_unknown_language():
    assert client.get("/api/quiz/xx").status_code == 404


def test_check_answer():
    r = client.post("/api/quiz/check", json={"lang": "hi", "question_id": "q1", "answer": "jawab aath hai"})
    assert r.json()["correct"] is True
    r = client.post("/api/quiz/check", json={"lang": "hi", "question_id": "q1", "answer": "nau"})
    assert r.json()["correct"] is False
