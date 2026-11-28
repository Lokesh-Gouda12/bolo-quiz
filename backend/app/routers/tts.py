from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse

from app.services import quiz_service, tts_service

router = APIRouter(tags=["tts"])


@router.get("/tts")
async def text_to_speech(
    lang: str = Query(..., min_length=2, max_length=10),
    text: str = Query(..., min_length=1, max_length=500),
    slow: bool = Query(default=False),
):
    if not quiz_service.get_language(lang):
        raise HTTPException(404, "Language not supported")
    try:
        audio_file = await tts_service.synthesize_speech(lang, text, slow=slow)
    except Exception as exc:
        raise HTTPException(503, f"TTS unavailable: {exc}") from exc
    return FileResponse(
        audio_file,
        media_type="audio/mpeg",
        headers={"Cache-Control": "public, max-age=86400"},
    )
