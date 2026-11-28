from fastapi import APIRouter, HTTPException, Query

from app.schemas import (
    CheckRequest,
    CheckResponse,
    CustomQuestionCreate,
    Language,
    Question,
)
from app.services import answer_matcher, quiz_service

router = APIRouter(tags=["quiz"])


@router.get("/languages", response_model=list[Language])
def languages():
    return quiz_service.get_languages()


@router.get("/quiz/{lang_id}", response_model=list[Question])
def quiz(
    lang_id: str,
    pack: str = Query(default="core", pattern="^(core|all)$"),
    topic: str | None = Query(default=None),
):
    # accepted answers are deliberately NOT sent to the browser
    questions = quiz_service.get_questions(lang_id, pack=pack, topic=topic)
    if questions is None:
        raise HTTPException(404, "Language not supported")
    return questions


@router.post("/quiz/check", response_model=CheckResponse)
def check(body: CheckRequest):
    q = quiz_service.get_question(body.lang, body.question_id)
    if not q:
        raise HTTPException(404, "Question not found")
    ok, matched = answer_matcher.match_answer(body.answer, q["accepted"])
    misconception = (
        None
        if ok
        else answer_matcher.match_misconception(body.answer, q.get("misconceptions", []))
    )
    return {
        "correct": ok,
        "explanation": q["explanation"],
        "explanation_native": q.get("explanation_native", ""),
        "correct_answer": q["options"][0]
        if not q.get("accepted")
        else _display_answer(q),
        "matched_form": matched,
        "normalized_words": answer_matcher.normalize(body.answer),
        "misconception_code": misconception["code"] if misconception else None,
        "misconception_label": misconception["label"] if misconception else None,
        "misconception_feedback": misconception["feedback"] if misconception else "",
        "misconception_feedback_native": (
            misconception["feedback_native"] if misconception else ""
        ),
    }


@router.post("/quiz/custom", response_model=Question, status_code=201)
def create_custom_question(body: CustomQuestionCreate):
    created = quiz_service.add_custom_question(body)
    if created is None:
        raise HTTPException(404, "Language not supported")
    return created


def _display_answer(q: dict) -> str:
    """Pick the cleanest human-readable answer option or accepted form."""
    for opt in q.get("options", []):
        if answer_matcher.is_correct(opt, q.get("accepted", [])):
            return opt
    return q["accepted"][0] if q.get("accepted") else ""
