from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from app.schemas import AttemptCreate, AttemptRecord
from app.services import dashboard_service, doubt_service, quiz_service, user_service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def dashboard_summary(lang: str | None = Query(default=None)):
    if lang and lang != "all" and not quiz_service.get_language(lang):
        raise HTTPException(404, "Language not supported")
    return dashboard_service.get_summary(lang_filter=lang)


@router.get("/export")
def export_dashboard_csv(lang: str | None = Query(default=None)):
    if lang and lang != "all" and not quiz_service.get_language(lang):
        raise HTTPException(404, "Language not supported")
    csv_body = dashboard_service.export_csv(lang_filter=lang)
    return Response(
        content=csv_body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="bolo-quiz-report.csv"'},
    )


@router.post("/attempts", response_model=AttemptRecord, status_code=201)
def log_attempt(body: AttemptCreate):
    if not quiz_service.get_language(body.lang):
        raise HTTPException(404, "Language not supported")
    return dashboard_service.record_attempt(body)


@router.post("/reset")
def reset_dashboard():
    quiz_service.clear_custom_questions()
    doubt_service.reset_doubts()
    user_service.reset_users()
    return dashboard_service.reset_demo()
