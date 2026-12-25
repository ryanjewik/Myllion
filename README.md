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
| `infra/` | Terraform for everything on AWS |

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

On AWS they live in DynamoDB, filled from this file. After an edit, run `terraform apply` in `infra/`: it updates the
table and restarts the Lambda, which reads the table once when it starts. A new kind of field also has to be added in
`infra/dynamodb.tf`.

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

## Putting it on AWS

Browser -> CloudFront -> S3 (`web/dist/`), and `/api/*` -> Lambda function URL. The Lambda reads the
questions from DynamoDB and never writes. The bucket and the function URL refuse anyone but CloudFront.

You need Terraform and an AWS CLI that is signed in. Run these from `infra/`:

```bash
terraform init
terraform apply
npm --prefix ../web ci
npm --prefix ../web run build
aws s3 cp ../web/dist/assets "s3://$(terraform output -raw bucket_name)/assets" --recursive --cache-control "public, max-age=31536000, immutable"
aws s3 cp ../web/dist/index.html "s3://$(terraform output -raw bucket_name)/index.html" --cache-control "no-cache"
terraform output -raw site_url
```

After a change to `web/`, build and upload again. After a change to `api/`, `data/` or `infra/`, apply again.

- `terraform.tfstate` is how Terraform knows what it created. It is not in git, so don't lose it.
- A POST needs the body's SHA-256 in `x-amz-content-sha256`, because CloudFront signs requests to the Lambda.
  `web/src/api.ts` sends it.
- The Lambda keeps no logs. To see why something failed, give its role CloudWatch Logs permissions in
  `infra/lambda.tf`.
