/**
 * CLI entry.
 *   node dist/index.js --game example --minutes 30
 *   node dist/index.js --help
 * The TypeSafe API key is NOT a CLI argument. It comes from a Podman
 * secret (/run/secrets/typesafe_api_key) or the TYPESAFE_API_KEY
 * environment variable. See docs/TYPESAFE.md.
 */
import { adbConfigFromEnv, bootCompleted } from "./adb.js";
import { runSession } from "./game.js";
import { EXAMPLE_GAME } from "./games/example-game.js";
import { BALL_BOUNCE } from "./games/ball-bounce.js";
import { DEFAULT_POLICY, type GameProfile } from "./types.js";

function usage(): void {
  console.log("Usage: node dist/index.js --game <id> --minutes <n>");
  console.log("  --game    Game profile id. Currently: example, ball-bounce");
  console.log("  --minutes Session cap in minutes (default 30, max 60)");
  console.log("  --help    Show this help");
  console.log("");
  console.log("The TypeSafe API key must be supplied via Podman secret or");
  console.log("TYPESAFE_API_KEY env var — never as a CLI argument.");
}

function parseArgs(argv: readonly string[]): { gameId: string; minutes: number } {
  let gameId = "example";
  let minutes = 30;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      usage();
      process.exit(0);
    }
    if (arg === "--game" && argv[i + 1] !== undefined) gameId = argv[i + 1] as string;
    if (arg === "--minutes" && argv[i + 1] !== undefined) {
      minutes = Math.min(60, Math.max(1, Number(argv[i + 1])));
    }
  }
  return { gameId, minutes };
}

async function main(): Promise<void> {
  const { gameId, minutes } = parseArgs(process.argv.slice(2));
  const profiles: Record<string, GameProfile> = { example: EXAMPLE_GAME, "ball-bounce": BALL_BOUNCE };
  const profile = profiles[gameId];
  if (profile === undefined) {
    throw new Error(`Unknown game profile: ${gameId}. Available: ${Object.keys(profiles).join(", ")}`);
  }
  const adb = adbConfigFromEnv();
  if (!(await bootCompleted(adb))) {
    console.error("Emulator is not booted or not reachable via ADB. Run ./scripts/up.sh first.");
    process.exit(1);
  }
  await runSession(adb, { ...profile, maxSessionMinutes: minutes }, DEFAULT_POLICY);
  console.log("Session finished. See data/earnings.jsonl for the log.");
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
