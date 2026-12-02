/**
 * Smoke test for the TypeSafe key — one tiny Noul call, no game involved.
 * Prints only the answer and token usage. Never prints the key.
 *   npm run build && npm run check-typesafe
 */
import { askJev, resolveApiKey } from "./jev.js";

async function main(): Promise<void> {
  const apiKey = await resolveApiKey();
  const res = await askJev(apiKey, {
    model: "jev-latest",
    state: "The sky is blue.",
    questions: {
      is_sky: {
        type: "noul",
        instructions: "Is this statement about the sky?",
      },
    },
  });
  console.log(JSON.stringify(res, null, 2));
  console.log("TypeSafe key works. Input tokens:", res.usage.input_tokens);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
