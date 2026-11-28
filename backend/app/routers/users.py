from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from app.schemas import (
    LoginRequest,
    StudentRegisterRequest,
    TeacherRegisterRequest,
    UserProfileRecord,
)
from app.services import user_service

router = APIRouter(tags=["users"])


@router.post("/auth/register/student", response_model=UserProfileRecord, status_code=201)
def register_student(body: StudentRegisterRequest):
    try:
        return user_service.register_student(body)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc


@router.post("/auth/register/teacher", response_model=UserProfileRecord, status_code=201)
def register_teacher(body: TeacherRegisterRequest):
    try:
        return user_service.register_teacher(body)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc


@router.post("/auth/login", response_model=UserProfileRecord)
def login(body: LoginRequest):
    user = user_service.login_by_email(body)
    if not user:
        raise HTTPException(404, "No registered account found for that email.")
    return user


@router.get("/users/teachers", response_model=list[UserProfileRecord])
def list_teachers():
    return user_service.list_teachers()


@router.get("/students")
def list_students(
    search: str | None = Query(default=None),
    student_class: str | None = Query(default=None),
):
    return user_service.list_students(search=search, student_class=student_class)


@router.get("/students/export")
def export_students_csv(
    search: str | None = Query(default=None),
    student_class: str | None = Query(default=None),
):
    csv_body = user_service.export_students_csv(search=search, student_class=student_class)
    return Response(
        content=csv_body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="bolo-quiz-students.csv"'},
    )


@router.get("/students/{student_id}")
def get_student_detail(student_id: str):
    detail = user_service.get_student_detail(student_id)
    if not detail:
        raise HTTPException(404, "Student not found")
    return detail


@router.get("/ranking")
def get_class_ranking(student_class: str | None = Query(default=None)):
    return user_service.get_class_ranking(student_class=student_class)


@router.get("/study-details")
def get_study_details(student_name: str = Query(..., min_length=1, max_length=80)):
    return user_service.get_study_details(student_name=student_name)
