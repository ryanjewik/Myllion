"""Reading the questions out of DynamoDB."""

import json
from pathlib import Path

import pytest

from lib import db, questions

FILE = json.loads((Path(__file__).parents[2] / "data" / "questions.json").read_text(encoding="utf-8"))


def test_the_table_gives_back_what_the_file_has():
    loaded = [{k: v for k, v in q.items() if k != "index"} for q in questions.load().values()]
    assert loaded == FILE  # same content, in playing order


def test_an_empty_table_is_an_error(monkeypatch):
    monkeypatch.setattr(db.table, "scan", lambda: {"Items": []}, raising=False)
    with pytest.raises(RuntimeError, match="empty"):
        questions.load()
