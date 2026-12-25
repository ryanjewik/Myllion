"""Catches mistakes made while editing data/questions.json."""

from collections import Counter

import pytest

from lib.matching import match, normalize
from lib.questions import POINTS, QUESTIONS

each_question = pytest.mark.parametrize("question", QUESTIONS.values(), ids=QUESTIONS.keys())


def test_seven_questions():
    assert len(QUESTIONS) == 7


@each_question
def test_tiers(question):
    tiers = Counter(a["tier"] for a in question["answers"])
    assert set(tiers) == set(POINTS)
    assert tiers["one"] == 1


@each_question
def test_no_spelling_belongs_to_two_answers(question):
    owners = {}
    for answer in question["answers"]:
        for text in {
            normalize(t, question.get("ignore", ())) for t in [answer["text"], *answer.get("aliases", [])]
        }:
            assert owners.setdefault(text, answer["text"]) == answer["text"], f"{text!r} is listed twice"


@each_question
def test_every_answer_is_accepted_as_written(question):
    for answer in question["answers"]:
        for text in [answer["text"], *answer.get("aliases", [])]:
            assert match(question, text) == ("accepted", answer), text


def test_onomatopoeias_have_four_letters():
    assert [a["text"] for a in QUESTIONS["onomatopoeia"]["answers"] if len(a["text"]) != 4] == []
