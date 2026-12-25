"""Lambda entry point (handler = "handler.handler"). Reached via CloudFront at /api/*.

Matches method + path to an endpoint; each endpoint returns an HTTP response dict.
"""

import logging

from endpoints.guess import guess
from endpoints.list_answers import list_answers
from endpoints.list_questions import list_questions
from lib.responses import json_response

logger = logging.getLogger()
logger.setLevel(logging.INFO)

ROUTES = {
    ("GET", "/api/questions"): list_questions,
    ("POST", "/api/guess"): guess,
    ("GET", "/api/answers"): list_answers,
}


def handler(event, context):
    endpoint = ROUTES.get((event["requestContext"]["http"]["method"], event["rawPath"]))
    if not endpoint:
        return json_response(404, {"error": "not found"})
    try:
        return endpoint(event)
    except Exception:
        logger.exception("unhandled error")  # shows up in CloudWatch Logs
        return json_response(500, {"error": "internal error"})
