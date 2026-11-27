"""Decides if a spoken answer is correct. Speech-to-text output is messy and often
mixes languages ("jawab aath hai"), so we match whole words against a list of accepted
forms (digit, English word, native word) instead of requiring an exact string."""
import unicodedata


def normalize(text: str) -> list[str]:
    """Lowercase, drop punctuation/symbols, return a list of words."""
    text = unicodedata.normalize("NFC", text).lower()
    cleaned = "".join(" " if unicodedata.category(ch)[0] in ("P", "S") and ch != "/" else ch for ch in text)
    return cleaned.split()


def is_correct(answer: str, accepted: list[str]) -> bool:
    words = normalize(answer)
    if not words:
        return False
    for form in accepted:
        target = normalize(form)
        n = len(target)
        if n and any(words[i:i + n] == target for i in range(len(words) - n + 1)):
            return True
    return False
