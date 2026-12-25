"""The questions, read from DynamoDB once per Lambda container and kept in memory."""

from lib import db
from lib.matching import build_index

# Same numbers as web/src/types.ts, which draws the lines she flies past.
POINTS = {"common": 10, "clever": 15, "uncommon": 30, "rare": 60, "deep": 85, "one": 100}


def load():
    # One scan returns up to 1 MB. All seven questions are about 31 KB.
    items = db.table.scan()["Items"]
    if not items:
        # Fail instead of remembering an empty table, so the next request tries again.
        raise RuntimeError("the questions table is empty")
    return {q["id"]: q | {"index": build_index(q)} for q in sorted(items, key=lambda q: q["sort_order"])}


QUESTIONS = load()
