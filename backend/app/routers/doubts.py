from fastapi import APIRouter, HTTPException, Query

from app.schemas import DoubtCreate, DoubtRecord, DoubtReplyCreate
from app.services import doubt_service, quiz_service

router = APIRouter(prefix="/doubts", tags=["doubts"])


@router.get("", response_model=list[DoubtRecord])
def list_doubts(
    lang: str | None = Query(default=None),
    status: str | None = Query(default=None, pattern="^(all|open|answered)$"),
    student_name: str | None = Query(default=None),
    question_id: str | None = Query(default=None),
    faq_only: bool = Query(default=False),
):
    if lang and lang != "all" and not quiz_service.get_language(lang):
        raise HTTPException(404, "Language not supported")
    return doubt_service.list_doubts(
        lang=lang,
        status=status,
        student_name=student_name,
        question_id=question_id,
        faq_only=faq_only,
    )


@router.post("", response_model=DoubtRecord, status_code=201)
def create_doubt(body: DoubtCreate):
    created = doubt_service.create_doubt(body)
    if created is None:
        raise HTTPException(404, "Language not supported")
    return created


@router.post("/{doubt_id}/reply", response_model=DoubtRecord)
def reply_to_doubt(doubt_id: str, body: DoubtReplyCreate):
    updated = doubt_service.reply_doubt(doubt_id, body)
    if updated is None:
        raise HTTPException(404, "Doubt not found")
    return updated


@router.post("/{doubt_id}/upvote", response_model=DoubtRecord)
def upvote_doubt(doubt_id: str):
    updated = doubt_service.upvote_doubt(doubt_id)
    if updated is None:
        raise HTTPException(404, "Doubt not found")
    return updated


@router.post("/{doubt_id}/pin", response_model=DoubtRecord)
def toggle_pin_doubt(doubt_id: str):
    updated = doubt_service.toggle_pin_doubt(doubt_id)
    if updated is None:
        raise HTTPException(404, "Doubt not found")
    return updated


@router.get("/{doubt_id}/suggest-reply")
def suggest_reply(doubt_id: str):
    suggestion = doubt_service.suggest_reply(doubt_id)
    if suggestion is None:
        raise HTTPException(404, "Doubt not found")
    return {"doubt_id": doubt_id, "suggested_reply": suggestion}
