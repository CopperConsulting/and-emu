/**
 * Game session loop. JEV decides, the harness executes — never the reverse.
 *
 * Loop, per tick:
 *  1. Screenshot -> JEV (Choice: screen kind, Noul: is it an ad, Box: where
 *     is the action / collect button). One call, questions in parallel.
 *  2. If JEV confidence is below policy.minConfidence, stop the session and
 *     log "stopped_low_confidence" — do not guess a tap.
 *  3. If it is an ad, hand to ads.ts (close only via a confident Box hit).
 *  4. Otherwise tap the action box JEV returned (converted to pixels),
 *     with randomised human-like timing between taps.
 *  5. Stop at maxDecisionsPerSession or maxSessionMinutes, whichever first.
 *
 * Human-like timing is deliberate: perfectly regular intervals are one of
 * the signals reward apps use to flag automation. It does not make
 * automation undetectable — see README.md — it only avoids the most
 * obvious tell.
 */
import { launchApp, screenSize, tap } from "./adb.js";
import type { AdbConfig } from "./adb.js";
import { tryCloseAd } from "./ads.js";
import { decideScreen } from "./decide.js";
import { logEarning, nowIso } from "./earnings.js";
import { resolveApiKey } from "./jev.js";
import { boxToPixels, DEFAULT_POLICY, type DecisionPolicy, type GameProfile } from "./types.js";

function jitter(baseMs: number, spreadMs: number): number {
  return baseMs + Math.random() * spreadMs;
}

export async function runSession(
  adb: AdbConfig,
  profile: GameProfile,
  policy: DecisionPolicy = DEFAULT_POLICY,
): Promise<void> {
  const apiKey = await resolveApiKey();
  const size = await screenSize(adb);
  if (size === null) throw new Error("Could not read emulator screen size (adb wm size).");

  await logEarning({
    timestamp: nowIso(),
    gameId: profile.id,
    event: "session_start",
    detail: `Launching ${profile.packageName}; JEV decisions capped at ${policy.maxDecisionsPerSession}.`,
    inputTokens: 0,
    balanceShown: null,
  });

  await launchApp(adb, profile.packageName);
  await new Promise((r) => setTimeout(r, 8_000));

  const deadline = Date.now() + profile.maxSessionMinutes * 60_000;
  let decisions = 0;

  while (Date.now() < deadline && decisions < policy.maxDecisionsPerSession) {
    const d = await decideScreen(
      adb,
      apiKey,
      profile.primaryActionLabel,
      profile.adCloseLabel,
      profile.collectLabel,
      policy,
    );
    decisions += 1;

    await logEarning({
      timestamp: nowIso(),
      gameId: profile.id,
      event: "decision",
      detail: `screen=${d.screen} (conf ${d.screenConfidence.toFixed(2)}), ad=${d.isAd}, actionConf=${d.actionConfidence.toFixed(2)}`,
      inputTokens: d.inputTokens,
      balanceShown: null,
    });

    if (d.screenConfidence < policy.minConfidence) {
      await logEarning({
        timestamp: nowIso(),
        gameId: profile.id,
        event: "stopped_low_confidence",
        detail: `Stopped: JEV screen confidence ${d.screenConfidence.toFixed(2)} below ${policy.minConfidence}.`,
        inputTokens: 0,
        balanceShown: null,
      });
      break;
    }

    if (d.isAd) {
      await logEarning({
        timestamp: nowIso(),
        gameId: profile.id,
        event: "ad_seen",
        detail: "Ad showing; attempting close via JEV Box only.",
        inputTokens: 0,
        balanceShown: null,
      });
      const closed = await tryCloseAd(adb, apiKey, profile.adCloseLabel, policy, size.width, size.height);
      if (closed.closed) {
        await logEarning({
          timestamp: nowIso(),
          gameId: profile.id,
          event: "ad_closed",
          detail: `Ad closed (Box conf ${closed.confidence.toFixed(2)}).`,
          inputTokens: closed.inputTokens,
          balanceShown: null,
        });
      }
      await new Promise((r) => setTimeout(r, jitter(2_000, 2_000)));
      continue;
    }

    if (d.screen === "reward") {
      await logEarning({
        timestamp: nowIso(),
        gameId: profile.id,
        event: "reward_screen",
        detail: "Reward/collect screen showing.",
        inputTokens: 0,
        balanceShown: null,
      });
    }

    if (d.actionBox !== null) {
      const pt = boxToPixels(d.actionBox, size.width, size.height);
      await tap(adb, pt.x, pt.y);
    }
    await new Promise((r) => setTimeout(r, jitter(1_500, 2_500)));
  }

  await logEarning({
    timestamp: nowIso(),
    gameId: profile.id,
    event: "session_end",
    detail: `Session ended after ${decisions} JEV decisions. Check the in-app balance yourself; this log does not confirm a payout.`,
    inputTokens: 0,
    balanceShown: null,
  });
}
