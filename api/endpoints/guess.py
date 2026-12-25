"""POST /api/guess  body: {"questionId": str, "answer": str}

Returns one of:
  {status: "accepted", answer, tier, points, note, rarest, correctedFrom}
  {status: "suggestion", answer}   close to a real answer; she confirms by sending it back
  {status: "rejected", rarest}     rarest is null unless the answer was empty (time ran out)
"""

from lib.matching import match, normalize
from lib.questions import POINTS, QUESTIONS
from lib.responses import json_response, parse_json_body

MAX_LENGTH = 80


def guess(event):
    try:
        body = parse_json_body(event)
    except ValueError:
        return json_response(400, {"error": "body must be JSON"})

    question_id = body.get("questionId") if isinstance(body, dict) else None
    typed = body.get("answer") if isinstance(body, dict) else None
    if not isinstance(question_id, str) or not isinstance(typed, str) or len(typed) > MAX_LENGTH:
        return json_response(400, {"error": 'body must be {"questionId": str, "answer": str}'})

    question = QUESTIONS.get(question_id)
    if not question:
        return json_response(404, {"error": "unknown question"})

    rarest = next(a["text"] for a in question["answers"] if a["tier"] == "one")
    if not normalize(typed):
        return json_response(200, {"status": "rejected", "rarest": rarest})

    status, answer = match(question, typed)
    if status == "rejected":
        return json_response(200, {"status": status, "rarest": None})
    if status == "suggestion":
        return json_response(200, {"status": status, "answer": answer["text"]})
    return json_response(
        200,
        {
            "status": "accepted",
            "answer": answer["text"],
            "tier": answer["tier"],
            "points": POINTS[answer["tier"]],
            "note": answer.get("note"),
            "rarest": rarest,
            "correctedFrom": typed.strip() if status == "corrected" else None,
        },
    )
