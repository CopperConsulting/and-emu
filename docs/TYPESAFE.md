# TypeSafe AI — JEV integration
## For the Podman Android emulator game track — Dec 2, 2026

## What JEV is

- **Company:** TypeSafe AI, San Francisco, founded 2024. **Product:** JEV
  (spelled J-E-V), its "System One" model. Not to be confused with
  Typesafe Inc., the Scala company renamed Lightbend in 2016 — no connection.
- **Docs (source of truth):** https://docs.typesafe.ai — introduction,
  quickstart, API reference. Console + Playground: https://console.typesafe.ai
- **What it does:** answers typed questions about a piece of state, with
  probabilities/confidence, instead of generating text. You send `state` +
  `questions`; it returns one typed answer per question, in parallel.
- **What it does not do:** generate text, chat, do extended reasoning, or
  OCR. Each question must ask one small, well-scoped thing.

## Endpoint (verified live Dec 2, 2026, docs.typesafe.ai/api-reference)

```
POST https://api.typesafe.ai/v1/systemone
Authorization: Bearer <TYPESAFE_API_KEY>
Content-Type: application/json
TypeSafe-Danger-Zone-Images: true        # required when sending images / Box questions

{
  "model": "jev-latest",
  "state": "…text… or a string referencing an image asset placeholder…",
  "questions": {
    "billing": { "type": "noul", "instructions": "Is this message about billing?" }
  },
  "assets": {
    "<uuid>": { "type": "image", "format": "png", "data_base64": "…" }
  }
}
```

Response:

```json
{
  "model": "jev-latest",
  "answers": { "billing": { "type": "noul", "noul": 0.98 } },
  "usage": { "input_tokens": 120, "output_tokens": 12 }
}
```

Also: `GET /v1/models` lists available model names.

## Primitives (question types)

| Type | Asks | Returns |
|---|---|---|
| `Choice` | Choose an option from a list | `choice`, `probabilities`, `confidence` |
| `Score` | Score the state on a rubric | `score`, `probabilities`, `confidence` |
| `Noul` | Is this statement true? | `noul` (0–1 probability) |
| `Box` | Where is it in this image? | `box` (`top`, `bottom`, `left`, `right`), `confidence` |

Any mix can go in one request; questions are evaluated in parallel and in
isolation against the same state. Adding questions barely changes response time.

## Pricing / limits (as reported — verify on docs.typesafe.ai)

- $0.042 per million input tokens ($42 per billion); output free.
- ~70–500 ms per call (TypeSafe's own numbers, self-tested).
- 64k tokens of context per request; limits reported as 100K tokens/sec and
  80 requests/sec, adjusted dynamically. Text input only, plus images via assets.
- New accounts no longer get free credits (per a Sep 30, 2026 review of the
  docs). Billing is on the owner's TypeSafe account; every call in this scaffold
  logs its `input_tokens` to `data/earnings.jsonl` so spend is visible.

## SDKs

- Python: `typesafe-sdk` (PyPI) — `from typesafe_sdk import TypeSafeClient`
- JavaScript: `@typesafe-ai/sdk` (npm)
- Vercel AI SDK provider: `@ai-sdk/typesafe-ai` — note its env var is
  `TYPESAFE_AI_API_KEY`, while the official SDK uses `TYPESAFE_API_KEY`.
  This scaffold accepts both (`TYPESAFE_API_KEY` first) and uses raw HTTP,
  so no SDK version can drift.
- Official agent skill: `typesafe-ai/skills` on GitHub
  (`npx skills add typesafe-ai/skills --skill typesafe-ai`).

## How JEV is used in this track

One screenshot → one JEV call → four questions in parallel (`decide.ts`):

1. **Choice** `screen`: home / gameplay / ad / reward / level_complete /
   login / unknown.
2. **Noul** `is_ad`: "Is an advertisement currently showing on screen?"
3. **Box** `primary_action`: "Where is the Play button … in this image?"
4. **Box** `collect_action`: "Where is the Collect reward button …?"

Ad closing (`ads.ts`) is a separate call: **Box** for the close control
("close button, X in a corner") + **Noul** "Is an ad showing?" — and the
harness only taps it when Box confidence ≥ 0.70, after a 3–5 s human-like
wait. It never taps an ad's call-to-action and never fakes an impression.

Confidence gating is the whole safety design: below 0.70 the session
stops and logs `stopped_low_confidence`. JEV's confidence is calibrated,
so a low number means "I don't know" — and the correct response to "I
don't know" in a money game is to stop, not to guess.

Cost control: `maxDecisionsPerSession: 120` in `types.ts`, one decision
every ~2 s, 30-minute default session. At screenshot-token sizes that is
a small number of input tokens per session — but the exact token count
per image call is not published by TypeSafe, so watch the first
`check-typesafe` + one short session's `input_tokens` in the log before
running long sessions.

## API key handling

- the owner has a JEV account with TypeSafe AI and a JEV API key. The key is
  **never** asked for in chat and **never** put in any file in this repo.
- Supply it in the local `.env` file on each machine:
  ```bash
  cp .env.example .env
  # edit .env: TYPESAFE_API_KEY=<your real key>
  ```
  `.env` is gitignored. `compose.yaml` only carries the placeholder
  `${TYPESAFE_API_KEY:-}`. Alternative: a Podman secret
  (`podman secret create typesafe_api_key <file>`) — the code reads
  `/run/secrets/typesafe_api_key` first, then `TYPESAFE_API_KEY` /
  `TYPESAFE_AI_API_KEY` from the environment.
- Smoke test (no game, one tiny Noul call, prints answer + tokens only):
  ```bash
  podman compose run --rm automation npm run check-typesafe
  ```
  or `./scripts/check-typesafe.sh`.
- If a key is ever exposed, rotate it at console.typesafe.ai/keys and
  recreate the secret. Give each deployment its own key so one can be
  revoked alone.

## What is still unclear (said plainly)

- **"Dev":** no product called "Dev" appears in TypeSafe's public docs.
  Treated here as the owner's developer account on console.typesafe.ai. If
  TypeSafe names a product "Dev", correct this doc against their docs.
- **Image token cost:** TypeSafe publishes the per-token price but not a
  per-screenshot token count for Box/image calls. The scaffold logs every
  call's `input_tokens`, so measure one session before budgeting.
- **Rate limits / free tier:** reported limits are still changing in early
  access; the console is the source of truth for the owner's account.
- **Model version:** `jev-latest` resolves to the current release
  (jev-1.13.0 in Oct–Nov 2026 reviews). Pin a version only if the console
  offers one; do not invent a version string.
