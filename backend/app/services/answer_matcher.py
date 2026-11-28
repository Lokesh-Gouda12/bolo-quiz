"""Decides if a spoken answer is correct. Speech-to-text output is messy and often
mixes languages ("jawab aath hai"), so we match whole words against a list of accepted
forms (digit, English word, native word) instead of requiring an exact string."""
import unicodedata

# Map native Indian script digits (Devanagari, Kannada, Tamil) to ASCII 0-9
_NATIVE_DIGITS = str.maketrans(
    "०१२३४५६७८९" "೦೧೨೩೪೫೬೭೮೯" "௦௧௨௩௪௫௬௭௮௯",
    "0123456789" "0123456789" "0123456789",
)


def normalize(text: str) -> list[str]:
    """Lowercase, map native script digits to ASCII, drop punctuation/symbols, return words."""
    text = unicodedata.normalize("NFC", text).translate(_NATIVE_DIGITS).lower()
    cleaned = "".join(
        " " if unicodedata.category(ch)[0] in ("P", "S") and ch != "/" else ch
        for ch in text
    )
    return cleaned.split()


def match_answer(answer: str, accepted: list[str]) -> tuple[bool, str | None]:
    """Return (is_correct, matched_form) using whole-word / phrase matching."""
    words = normalize(answer)
    if not words:
        return False, None
    for form in accepted:
        target = normalize(form)
        n = len(target)
        if n and any(words[i : i + n] == target for i in range(len(words) - n + 1)):
            return True, form
    return False, None


def match_misconception(answer: str, misconceptions: list[dict]) -> dict | None:
    """Return the matched misconception rule if a wrong answer hits a known misunderstanding."""
    words = normalize(answer)
    if not words or not misconceptions:
        return None
    for rule in misconceptions:
        for form in rule.get("forms", []):
            target = normalize(form)
            n = len(target)
            if n and any(words[i : i + n] == target for i in range(len(words) - n + 1)):
                return {
                    "code": rule.get("code", ""),
                    "label": rule.get("label", ""),
                    "feedback": rule.get("feedback", ""),
                    "feedback_native": rule.get("feedback_native", ""),
                    "matched_form": form,
                }
    return None


def is_correct(answer: str, accepted: list[str]) -> bool:
    ok, _ = match_answer(answer, accepted)
    return ok
