"""Neural Indian-voice Text-to-Speech with local MP3 disk caching."""
import hashlib
from pathlib import Path

AUDIO_DIR = Path(__file__).resolve().parent.parent / "data" / "audio"

VOICE_BY_LANG = {
    "kn": "kn-IN-SapnaNeural",
    "hi": "hi-IN-SwaraNeural",
    "ta": "ta-IN-PallaviNeural",
    "en": "en-IN-NeerjaNeural",
}


def get_voice(lang_id: str) -> str:
    return VOICE_BY_LANG.get(lang_id, "en-IN-NeerjaNeural")


def cache_path(lang_id: str, text: str, slow: bool = False) -> Path:
    voice = get_voice(lang_id)
    rate_tag = "slow" if slow else "std"
    digest = hashlib.sha256(f"{voice}:{rate_tag}:{text}".encode("utf-8")).hexdigest()[:20]
    suffix = "_slow" if slow else ""
    return AUDIO_DIR / f"{lang_id}_{digest}{suffix}.mp3"


async def synthesize_speech(lang_id: str, text: str, slow: bool = False) -> Path:
    """Return path to cached MP3 for (lang_id, text), generating via Edge Neural TTS if needed."""
    cleaned = text.strip()
    if not cleaned:
        raise ValueError("Empty text")
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    target = cache_path(lang_id, cleaned, slow=slow)
    if target.exists() and target.stat().st_size > 0:
        return target

    import edge_tts

    voice = get_voice(lang_id)
    tmp = target.with_suffix(".tmp")
    communicate = edge_tts.Communicate(
        cleaned, voice=voice, rate="-24%" if slow else "-4%"
    )
    await communicate.save(str(tmp))
    tmp.replace(target)
    return target
