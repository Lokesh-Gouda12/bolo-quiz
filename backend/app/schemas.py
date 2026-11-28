from typing import Literal
from pydantic import BaseModel, Field


class Language(BaseModel):
    id: str
    name: str          # name in its own script, e.g. "हिन्दी"
    english: str
    speech_code: str   # BCP-47 code for browser speech, e.g. "hi-IN"
    greeting: str = ""
    greeting_phonetic: str = ""
    question_count: int = 0


class Question(BaseModel):
    id: str
    text: str
    hint: str
    options: list[str]
    topic: str = "General"
    difficulty: str = "Easy"
    sample_phrases: list[str] = []
    speak_native: str = ""
    speak_phonetic: str = ""


class CheckRequest(BaseModel):
    lang: str
    question_id: str
    answer: str = Field(max_length=300)


class CheckResponse(BaseModel):
    correct: bool
    explanation: str
    explanation_native: str = ""
    correct_answer: str = ""
    matched_form: str | None = None
    normalized_words: list[str] = []
    misconception_code: str | None = None
    misconception_label: str | None = None
    misconception_feedback: str = ""
    misconception_feedback_native: str = ""


class AttemptCreate(BaseModel):
    student_name: str = Field(default="Guest Student", min_length=1, max_length=60)
    lang: str
    question_id: str
    spoken_text: str = Field(max_length=300)
    input_mode: Literal["voice", "tap", "type"] = "voice"
    correct: bool
    response_time_ms: int = Field(default=0, ge=0, le=600000)
    misconception_code: str = Field(default="", max_length=80)
    misconception_label: str = Field(default="", max_length=200)


class AttemptRecord(AttemptCreate):
    id: str
    timestamp: str
    question_text: str = ""
    topic: str = "General"


class CustomQuestionCreate(BaseModel):
    lang: str
    topic: str = Field(default="Classroom", min_length=1, max_length=40)
    difficulty: Literal["Easy", "Medium", "Hard"] = "Easy"
    text: str = Field(min_length=4, max_length=240)
    hint: str = Field(default="Say your answer out loud", max_length=120)
    accepted: list[str] = Field(min_length=1)
    options: list[str] = Field(min_length=2, max_length=4)
    explanation: str = Field(min_length=2, max_length=300)
    misconceptions: list[dict] = Field(default_factory=list)


class DoubtCreate(BaseModel):
    student_name: str = Field(default="Guest Student", min_length=1, max_length=60)
    lang: str
    topic: str = Field(default="General", min_length=1, max_length=40)
    question_id: str | None = None
    question_text: str = Field(default="", max_length=300)
    student_answer: str = Field(default="", max_length=200)
    doubt_text: str = Field(min_length=3, max_length=600)
    input_mode: Literal["voice", "type"] = "type"


class DoubtReplyCreate(BaseModel):
    teacher_name: str = Field(default="Teacher", min_length=1, max_length=60)
    reply_text: str = Field(min_length=2, max_length=800)
    pin_to_faq: bool = False


class DoubtRecord(BaseModel):
    id: str
    created_at: str
    student_name: str
    lang: str
    lang_english: str
    topic: str
    question_id: str | None = None
    question_text: str = ""
    student_answer: str = ""
    doubt_text: str
    input_mode: Literal["voice", "type"] = "type"
    status: Literal["open", "answered"] = "open"
    teacher_name: str | None = None
    reply_text: str | None = None
    replied_at: str | None = None
    upvotes: int = 0
    pinned_faq: bool = False


class StudentRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    student_class: str = Field(min_length=1, max_length=30)
    usn_roll: str = Field(min_length=1, max_length=40)
    email: str = Field(min_length=5, max_length=120)
    section: str = Field(default="", max_length=20)
    preferred_lang: str = Field(default="hi", max_length=10)
    phone: str = Field(default="", max_length=25)


class TeacherRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    subject: str = Field(min_length=2, max_length=60)
    email: str = Field(min_length=5, max_length=120)
    department: str = Field(default="", max_length=60)
    phone: str = Field(default="", max_length=25)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=120)


class UserProfileRecord(BaseModel):
    id: str
    role: Literal["student", "teacher"]
    full_name: str
    email: str
    created_at: str
    student_class: str = ""
    usn_roll: str = ""
    section: str = ""
    preferred_lang: str = ""
    subject: str = ""
    department: str = ""
    phone: str = ""
