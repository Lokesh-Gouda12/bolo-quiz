from app.services.answer_matcher import is_correct

ACC = ["8", "aath", "eight", "आठ"]


def test_digit_word_and_native():
    assert is_correct("8", ACC)
    assert is_correct("Eight!", ACC)
    assert is_correct("आठ", ACC)


def test_code_mixed_sentence():
    assert is_correct("jawab aath hai", ACC)


def test_whole_word_only():
    assert not is_correct("18", ACC)
    assert not is_correct("eighty", ACC)


def test_empty_and_wrong():
    assert not is_correct("", ACC)
    assert not is_correct("nine", ACC)


def test_fraction_not_confused():
    assert is_correct("1", ["1", "one"])
    assert not is_correct("1/4", ["1", "one"])
