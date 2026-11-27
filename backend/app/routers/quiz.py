from fastapi import APIRouter, HTTPException

from app.schemas import CheckRequest, CheckResponse, Language, Question
from app.services import answer_matcher, quiz_service

router = APIRouter(tags=["quiz"])


@router.get("/languages", response_model=list[Language])
def languages():
    return quiz_service.get_languages()


@router.get("/quiz/{lang_id}", response_model=list[Question])
def quiz(lang_id: str):
    lang = quiz_service.get_language(lang_id)
    if not lang:
        raise HTTPException(404, "Language not supported")
    # accepted answers are deliberately NOT sent to the browser
    return [{k: q[k] for k in ("id", "text", "hint", "options")} for q in lang["questions"]]


@router.post("/quiz/check", response_model=CheckResponse)
def check(body: CheckRequest):
    q = quiz_service.get_question(body.lang, body.question_id)
    if not q:
        raise HTTPException(404, "Question not found")
    ok = answer_matcher.is_correct(body.answer, q["accepted"])
    return {"correct": ok, "explanation": q["explanation"]}
