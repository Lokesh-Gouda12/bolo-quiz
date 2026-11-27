from pydantic import BaseModel, Field


class Language(BaseModel):
    id: str
    name: str          # name in its own script, e.g. "हिन्दी"
    english: str
    speech_code: str   # BCP-47 code for browser speech, e.g. "hi-IN"


class Question(BaseModel):
    id: str
    text: str
    hint: str
    options: list[str]


class CheckRequest(BaseModel):
    lang: str
    question_id: str
    answer: str = Field(max_length=300)


class CheckResponse(BaseModel):
    correct: bool
    explanation: str
