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


def _has_native_script(text: str, lang_id: str) -> bool:
    """Return True if text contains characters from the target regional script."""
    ranges = {
        "hi": ("\u0900", "\u097F"),
        "kn": ("\u0C80", "\u0CFF"),
        "ta": ("\u0B80", "\u0BFF"),
    }
    if lang_id not in ranges:
        return True
    lo, hi = ranges[lang_id]
    return any(lo <= ch <= hi for ch in text)


def get_voice(lang_id: str, text: str = "") -> str:
    # If a regional tab has pure English/ASCII text, speak it with the Indian English
    # female neural voice rather than forcing Kannada/Tamil phonetics onto English words.
    if text and lang_id in ("hi", "kn", "ta") and not _has_native_script(text, lang_id):
        return VOICE_BY_LANG["en"]
    return VOICE_BY_LANG.get(lang_id, "en-IN-NeerjaNeural")


def cache_path(lang_id: str, text: str, slow: bool = False) -> Path:
    voice = get_voice(lang_id, text)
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

    voice = get_voice(lang_id, cleaned)
    tmp = target.with_suffix(".tmp")
    communicate = edge_tts.Communicate(
        cleaned, voice=voice, rate="-20%" if slow else "+0%", pitch="+0Hz"
    )
    await communicate.save(str(tmp))
    tmp.replace(target)
    return target
