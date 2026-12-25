import base64
import json

import pytest

from handler import handler


def call(method, path, body=None, **event):
    event = {"requestContext": {"http": {"method": method}}, "rawPath": path, "body": body} | event
    response = handler(event, None)
    return response["statusCode"], json.loads(response["body"])


def guess(question_id, answer):
    status, body = call("POST", "/api/guess", json.dumps({"questionId": question_id, "answer": answer}))
    assert status == 200
    return body


def test_questions_never_include_answers():
    status, questions = call("GET", "/api/questions")
    assert status == 200
    assert all(q.keys() == {"id", "prompt"} for q in questions)


def test_answers_are_rarest_first():
    status, answers = call("GET", "/api/answers")
    assert status == 200
    assert len(answers) == 7
    assert answers["onomatopoeia"][0] == {"text": "Rawr", "tier": "one", "aliases": ["Raar"]}
    assert answers["onomatopoeia"][-1]["tier"] == "common"


@pytest.mark.parametrize(
    ("question", "typed", "answer", "tier"),
    [
        ("med-schools", "mcgovern", "McGovern Medical School", "one"),
        ("med-schools", "UT Health San Antonio", "Long School of Medicine", "uncommon"),
        ("med-schools", "texas tech el paso", "Paul L. Foster School of Medicine", "deep"),
        ("ut-football", "arch", "Arch Manning", "one"),
        ("ut-football", "ehlinger", "Sam Ehlinger", "clever"),
        ("sixth-street", "peckerheads on 6th", "Peckerheads", "one"),
        ("sixth-street", "blind pig", "The Blind Pig Pub", "common"),
        ("date-spots", "mt bonnell", "Mount Bonnell", "one"),
        ("evil-men", "ryane", "Ryane", "one"),
        ("evil-men", "ANDY", "Andy", "deep"),
        ("evil-men", "putin", "Vladimir Putin", "uncommon"),
        ("banh-mi", "korean spicy sauce", "Korean spicy sauce", "one"),
        ("banh-mi", "ciabatta", "Ciabatta", "deep"),
        ("banh-mi", "tofu", "Fried tofu", "deep"),
        ("banh-mi", "pate", "Pâté", "clever"),
        ("onomatopoeia", "rawr!", "Rawr", "one"),
        ("onomatopoeia", "mwah", "Mwah", "deep"),
    ],
)
def test_accepts(question, typed, answer, tier):
    result = guess(question, typed)
    assert (result["status"], result["answer"], result["tier"]) == ("accepted", answer, tier)
    assert result["correctedFrom"] is None


@pytest.mark.parametrize(
    ("question", "typed", "answer"),
    [
        ("med-schools", "mcgoven", "McGovern Medical School"),
        ("med-schools", "southwesten", "UT Southwestern"),
        ("ut-football", "bijan robinsn", "Bijan Robinson"),
        ("ut-football", "elhinger", "Sam Ehlinger"),
        ("sixth-street", "pekerheads", "Peckerheads"),
        ("sixth-street", "shakespears", "Shakespeare's Pub"),
        ("date-spots", "mount bonel", "Mount Bonnell"),
        ("evil-men", "voldermort", "Voldemort"),
        ("banh-mi", "ciabata", "Ciabatta"),
        ("banh-mi", "cilanto", "Cilantro"),
        ("onomatopoeia", "moew", "Meow"),
    ],
)
def test_fixes_typos(question, typed, answer):
    result = guess(question, typed)
    assert (result["status"], result["answer"], result["correctedFrom"]) == ("accepted", answer, typed)


def test_asks_when_unsure():
    # Four letters: could be a typo or a different word
    assert guess("onomatopoeia", "mwqh") == {"status": "suggestion", "answer": "Mwah"}
    # Could be a real word: chomp, Brandon
    assert guess("onomatopoeia", "chomp") == {"status": "suggestion", "answer": "Chop"}
    # Several players share the name
    assert guess("ut-football", "Johnson") == {"status": "suggestion", "answer": "Roschon Johnson"}


@pytest.mark.parametrize(
    ("question", "typed"),
    [
        ("onomatopoeia", "bing"),  # one letter from ding, ring, ping and more
        ("onomatopoeia", "quack"),
        ("evil-men", "ryan"),  # not Ryane, and asking would give it away
        ("evil-men", "ryann"),
        ("med-schools", "harvard"),
        ("sixth-street", "bar"),
        ("banh-mi", "jam"),
        ("ut-football", "tom brady"),
    ],
)
def test_rejects(question, typed):
    assert guess(question, typed) == {"status": "rejected", "rarest": None}


def test_time_up_reveals_the_rarest():
    assert guess("onomatopoeia", "  ") == {"status": "rejected", "rarest": "Rawr"}


def test_base64_body():
    body = base64.b64encode(b'{"questionId": "onomatopoeia", "answer": "rawr"}').decode()
    assert call("POST", "/api/guess", body, isBase64Encoded=True)[1]["points"] == 100


@pytest.mark.parametrize(
    "body",
    [
        None,
        "{",
        "[]",
        '{"questionId": 1, "answer": "x"}',
        json.dumps({"questionId": "evil-men", "answer": "x" * 81}),
    ],
)
def test_bad_body(body):
    assert call("POST", "/api/guess", body)[0] == 400


def test_unknown_question_and_path():
    assert call("POST", "/api/guess", '{"questionId": "nope", "answer": "x"}')[0] == 404
    assert call("GET", "/api/guess")[0] == 404
