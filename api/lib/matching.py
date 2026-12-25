"""Decides whether what she typed is one of the answers, and fixes typos."""

import re
import unicodedata
from collections import defaultdict


def normalize(text, ignore=()):
    """ "The Phở!" -> "pho": no case, accents, punctuation or leading article, and no ignored words."""
    text = unicodedata.normalize("NFD", text.lower()).replace("đ", "d").replace("&", " and ")
    text = "".join(ch for ch in text if not unicodedata.combining(ch) and ch not in "'’.")
    words = re.sub(r"[\W_]+", " ", text).split()
    if len(words) > 1 and words[0] in ("a", "an", "the", "some"):
        words = words[1:]
    return " ".join([w for w in words if w not in ignore] or words)


def distance(a, b):
    """How many letters to add, drop, change or swap with a neighbor to turn a into b."""
    before, previous = [], list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        row = [i]
        for j, y in enumerate(b, 1):
            cost = min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (x != y))
            if i > 1 and j > 1 and x == b[j - 2] and a[i - 2] == y:
                cost = min(cost, before[j - 2] + 1)
            row.append(cost)
        before, previous = previous, row
    return previous[-1]


def undouble(text):
    """ "voldemortt" -> "voldemort" """
    return re.sub(r"(.)\1+", r"\1", text)


def typos_allowed(length):
    """Short words get no help, or "ham" would turn into "jam"."""
    return 0 if length < 4 else 1 if length < 8 else 2 if length < 13 else 3


def build_index(question):
    """Work out every accepted spelling once.

    With "partialNames", one word of a name is enough ("Ehlinger"). If several people share the
    word ("Johnson"), the first one in the file is offered as a suggestion.
    """
    ignore = question.get("ignore", ())
    spellings, shared = {}, defaultdict(list)
    for answer in question["answers"]:
        for text in [answer["text"], *answer.get("aliases", [])]:
            spellings.setdefault(normalize(text, ignore), answer)
        if question.get("partialNames"):
            for word in set(normalize(answer["text"], ignore).split()):
                if len(word) > 2 and word != "the":
                    shared[word].append(answer)
    for word, answers in shared.items():
        if len(answers) == 1:
            spellings.setdefault(word, answers[0])
    return {"spellings": spellings, "shared": {w: a[0] for w, a in shared.items() if len(a) > 1}}


def match(question, typed):
    """Return (status, answer), where status is "accepted", "corrected", "suggestion" or "rejected"."""
    spellings, shared = question["index"]["spellings"], question["index"]["shared"]
    want = normalize(typed, question.get("ignore", ()))
    if not want:
        return "rejected", None

    # Exact, or only off by a plural
    for text in (want, f"{want}s", want.removesuffix("s")):
        if text in spellings and (text == want or not spellings[text].get("exact")):
            return "accepted", spellings[text]
    if want in shared:
        return "suggestion", shared[want]

    # The nearest answer, as long as no other answer is just as near
    near = {}
    for text, answer in spellings.items():
        if answer.get("exact"):
            continue
        allowed = typos_allowed(min(len(text), len(want)))
        if allowed and abs(len(text) - len(want)) <= allowed:
            typos = distance(want, text)
            if typos <= allowed and typos < near.get(answer["text"], (99,))[0]:
                near[answer["text"]] = (typos, text, answer)
    if not near:
        return "rejected", None
    ranked = sorted(near.values(), key=lambda n: n[0])
    typos, text, answer = ranked[0]
    if len(ranked) > 1 and ranked[1][0] == typos:
        return "rejected", None

    # Fix it for her when it's clearly a slip. Otherwise ask, as it could be a different word.
    swapped = sorted(want) == sorted(text)
    doubled = undouble(want) == undouble(text)
    clear = swapped or doubled or (min(len(want), len(text)) >= 7 and typos <= 2 and want[0] == text[0])
    if not clear and answer["tier"] == "one" and want[0] != text[0]:
        return "rejected", None  # don't give away the rarest answer to someone who typed "Bryan"
    return ("corrected" if clear else "suggestion"), answer
