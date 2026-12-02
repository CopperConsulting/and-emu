/**
 * TypeSafe AI — JEV client. Raw HTTP, no SDK dependency.
 *
 * What JEV IS (docs.typesafe.ai, Dec 2, 2026):
 *  - A hosted "System One" model. It does NOT generate text. You send a
 *    `state` (text and/or images) plus typed `questions`; it returns one
 *    typed answer per question, in parallel, in one call.
 *  - One endpoint: POST https://api.typesafe.ai/v1/systemone
 *  - Model alias: "jev-latest" (resolves to the current JEV release).
 *  - Primitives: Choice (pick one option), Score (score on a rubric),
 *    Noul (probability a statement is true, 0-1), Box (where is it in
 *    this image — returns top/bottom/left/right + confidence).
 *  - Pricing reported in the docs / reviews: $0.042 per million input
 *    tokens, output free. Verify on docs.typesafe.ai before budgeting.
 *  - Response time reported by TypeSafe: ~70-500 ms per call.
 *
 * What JEV is NOT: a chatbot, an OCR engine, or a reasoner. It cannot do
 * extended reasoning, so each question must ask ONE small, well-scoped
 * thing. Decompose in code; combine answers in code.
 *
 * Auth: Bearer <token> where the token comes ONLY from the environment
 * (TYPESAFE_API_KEY, the official SDK variable; TYPESAFE_AI_API_KEY is
 * also accepted as a fallback because Vercel's AI SDK provider uses it)
 * or from a Podman secret file at /run/secrets/typesafe_api_key.
 * The key is NEVER logged, NEVER written to a file by this code, and
 * NEVER appears in an earnings record.
 */
import { readFile } from "node:fs/promises";

export const TYPESAFE_API_URL = "https://api.typesafe.ai/v1/systemone";
export const TYPESAFE_MODEL = "jev-latest";

export type JevQuestion =
  | { type: "noul"; instructions: string; criteria?: { true: string; false: string } }
  | { type: "choice"; instructions: string; options: readonly string[] }
  | { type: "score"; instructions: string; rubric: readonly string[] }
  | { type: "box"; instructions: string };

export interface JevRequest {
  model: string;
  state: string;
  questions: Record<string, JevQuestion>;
  assets?: Record<string, { type: "image"; format: "png" | "jpg" | "jpeg"; data_base64: string }>;
}

export type JevAnswer =
  | { type: "noul"; noul: number }
  | { type: "choice"; choice: string; probabilities: Record<string, number>; confidence: number }
  | { type: "score"; score: number; probabilities: Record<string, number>; confidence: number }
  | {
      type: "box";
      box: { top: number; bottom: number; left: number; right: number };
      confidence: number;
    };

export interface JevResponse {
  model: string;
  answers: Record<string, JevAnswer>;
  usage: { input_tokens: number; output_tokens: number };
}

export class JevConfigError extends Error {}
export class JevApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Resolve the API key: Podman secret file first, then env. Never logs it. */
export async function resolveApiKey(): Promise<string> {
  const secretPath = process.env["TYPESAFE_API_KEY_FILE"] ?? "/run/secrets/typesafe_api_key";
  try {
    const fromFile = (await readFile(secretPath, "utf8")).trim();
    if (fromFile.length > 0) return fromFile;
  } catch {
    // No secret file — fall through to the environment variable.
  }
  const fromEnv =
    process.env["TYPESAFE_API_KEY"] ?? process.env["TYPESAFE_AI_API_KEY"] ?? "";
  if (fromEnv.trim().length === 0) {
    throw new JevConfigError(
      "No TypeSafe API key found. Supply it as a Podman secret " +
        "(podman secret create typesafe_api_key <file>) or set " +
        "TYPESAFE_API_KEY in the environment. See docs/TYPESAFE.md. " +
        "Never paste the key into chat or into a source file.",
    );
  }
  return fromEnv.trim();
}

export async function askJev(
  apiKey: string,
  req: JevRequest,
  opts: { withImages: boolean } = { withImages: false },
): Promise<JevResponse> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  // Images (Box questions / image state) require this header — docs, API reference.
  if (opts.withImages) headers["TypeSafe-Danger-Zone-Images"] = "true";

  const res = await fetch(TYPESAFE_API_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new JevApiError(
      `TypeSafe API returned HTTP ${res.status}: ${body.slice(0, 500)}`,
      res.status,
    );
  }
  const data: unknown = await res.json();
  if (typeof data !== "object" || data === null || !("answers" in data)) {
    throw new JevApiError("TypeSafe API returned an unexpected response shape.", res.status);
  }
  return data as JevResponse;
}
