# Myllion.io

A rare-answer trivia game for two: seven questions, 25 seconds each, and the rarer your answer, the farther
you travel. Inspired by krillion.io. All art and sound is drawn and played by code, so there are no asset files.

The song at the end is "Texas Fight" (Walter Hunnicutt, 1923), transcribed from his handwritten score.

| Folder | What's in it |
|---|---|
| `web/` | Vite + React + TypeScript frontend |
| `web/src/austin.ts` | Place names and where they fall, tier names, colors and music |
| `web/src/scenery.ts` | Draws the sky, the river and every landmark |
| `api/` | Python 3.13 Lambda, nothing to install |
| `data/questions.json` | The questions and answers, one DynamoDB item each |
| `api/lib/matching.py` | Autocorrect: decides what counts as a match |

Not built yet: `infra/` (Terraform).

## Play it on your computer

```bash
cd web && npm install && npm run build
```

```bash
python api/local.py
```

Then open http://localhost:8000. While editing the frontend, leave `local.py` running and use `npm run dev` in `web/`
instead of building. In dev, add `#300` to the address to see the scenery at 300 points.

## Questions

Everything is in `data/questions.json`. Restart `local.py` after editing it.

On AWS they live in DynamoDB. The Lambda reads the table once when it starts and remembers it, so an edit to the
table shows up when the next fresh Lambda starts.

| tier | common | clever | uncommon | rare | deep | one |
|---|---|---|---|---|---|---|
| points | 10 | 15 | 30 | 60 | 85 | 100 |

```json
{ "text": "Mwah", "tier": "deep", "note": "Optional. Shown when she finds it." }
```

- Exactly one answer per question is `one`. `clever` is the answer that feels obscure but everyone thinks of.
- `aliases` lists other spellings to accept, such as "SBF" for "Sam Bankman-Fried".
- Case, accents, punctuation and plurals never matter.
- `ignore` lists words that don't count, so "Dell" matches "Dell Medical School".
- `"exact": true` on an answer turns off typo help for it, so "Ryan" isn't mistaken for "Ryane".
- `partialNames` lets one word of a name match. If two people share it, the first one in the file is suggested.

Clear typos are fixed and accepted. Anything less certain asks "Did you mean...?" first.

Run the tests after editing. They catch duplicate answers and missing tiers:

```bash
cd api && pip install -r requirements-dev.txt && pytest
```

## API contract

`web/src/types.ts` has the same shapes.

- `GET /api/questions` returns `[{ id, prompt }]`.
- `GET /api/answers` returns `{ [questionId]: [{ text, tier, aliases }] }`, rarest first, for the results screen.
- `POST /api/guess` with `{ questionId, answer }` returns one of:
  - `{ status: "accepted", answer, tier, points, note, rarest, correctedFrom }`
  - `{ status: "suggestion", answer }`, which she confirms by sending it again
  - `{ status: "rejected", rarest }`, where `rarest` is `null` unless `answer` was empty (time ran out)

## For the Terraform

Browser -> CloudFront -> S3 (`web/dist/`), and `/api/*` -> Lambda function URL. The Lambda reads the
questions from DynamoDB and never writes.

- Lambda: runtime `python3.13`, handler `handler.handler`, environment variable `TABLE_NAME`. IAM: `dynamodb:Scan` on the
  table, plus CloudWatch Logs.
- DynamoDB: partition key `id` (string), no sort key, on-demand billing. One item per entry in `data/questions.json`,
  with the same field names, including `sort_order`. Fill the table before opening the site: an empty one is an error.
- Zip `api/` without `tests/`, `local.py`, `pyproject.toml`, `requirements-dev.txt` and caches.
- The `/api/*` behavior must allow POST and not cache.
- With origin access control on the function URL, a POST needs the body's SHA-256 in `x-amz-content-sha256`.
  `web/src/api.ts` already sends it.
