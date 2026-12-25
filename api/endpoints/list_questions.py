"""GET /api/questions -> [{id, prompt}, ...] in playing order. Never the answers."""

from lib.questions import QUESTIONS
from lib.responses import json_response


def list_questions(event):
    return json_response(200, [{"id": q["id"], "prompt": q["prompt"]} for q in QUESTIONS.values()])
