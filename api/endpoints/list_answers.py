"""GET /api/answers -> {questionId: [{text, tier, aliases}, ...]}, rarest first. For the results screen."""

from lib.questions import POINTS, QUESTIONS
from lib.responses import json_response


def list_answers(event):
    return json_response(
        200,
        {
            question_id: [
                {"text": a["text"], "tier": a["tier"], "aliases": a.get("aliases", [])}
                for a in sorted(question["answers"], key=lambda a: -POINTS[a["tier"]])
            ]
            for question_id, question in QUESTIONS.items()
        },
    )
