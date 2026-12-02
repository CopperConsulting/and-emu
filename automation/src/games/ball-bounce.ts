/**
 * Ball Bounce — a JustPlay featured game (Dec 2, 2026).
 *
 * What it is (verified from Google Play, Dec 2, 2026):
 * - Ball Bounce by JustPlay, package `com.gimica.ballbounce`, developer
 *   Gimica GmbH. 4.5 stars, ~136K reviews, updated Oct 14, 2026.
 * - Brick-breaker: aim, shoot a volley of balls, destroy numbered blocks.
 *   Hit the white bonus balls hidden between blocks and they join your
 *   next volley, so your arsenal only grows. "How to earn: (1) Install
 *   the game - (2) Play - (3) Collect coins to earn!"
 * - Controls (Play listing): "Tap-Hold-Swipe to aim, release to shoot".
 *   That is a DRAG, not a tap — see shootBallBounce() below. Reviews
 *   also report ads roughly every 45 seconds.
 *
 * Two emails — keep separate (the owner, Dec 2, 2026):
 * - JustPlay login: betteryourweb@gmail.com
 * - PayPal payout: bayouasset@gmail.com (entered by the owner in JustPlay
 *   at cash-out only; never typed by automation, never the login).
 * No password for either email is anywhere in this repo.
 *
 * CRITICAL — how earning works in JustPlay:
 * - Ball Bounce is played FOR JustPlay coins, but the coins are only
 *   credited when the game is launched FROM inside the JustPlay app
 *   (package `com.justplay.app`), not from the home screen / launcher.
 *   JustPlay tracks play time through its own app. Launching
 *   com.gimica.ballbounce directly with `adb monkey` will play the
 *   game, but JustPlay may not credit any coins for that session.
 * - So the earning path is: launch JustPlay -> tap the Ball Bounce tile
 *   -> play Ball Bounce -> return to JustPlay to collect coins. The
 *   generic session loop in game.ts launches one package directly; for
 *   Ball Bounce, start the session on JustPlay and tap through to the
 *   game first (manually, in the noVNC screen), or extend the harness
 *   with a JustPlay-navigation step before handing control to this
 *   profile. Do not claim a direct launch earns JustPlay coins.
 *
 * JEV decision flow for Ball Bounce (one screenshot, one JEV call):
 * - Choice: screen kind — home / gameplay / ad / reward / level_complete.
 * - Box: "Where is the ball launcher at the bottom of the screen?"
 *   and "Where is the aim target — the numbered block / white bonus
 *   ball to hit?" JEV returns normalised boxes + confidence.
 * - Noul: "Is an advertisement currently showing?"
 * - The harness only shoots when Box confidence >= 0.70. Below that it
 *   stops and logs `stopped_low_confidence` — never guesses a shot.
 * - A shot is a swipe from the launcher toward the aim point
 *   (shootBallBounce), ~300 ms, with randomised 1.5–4 s between shots.
 *   Ads are closed only via a confident Box hit on the close X, after
 *   a 3–5 s human-like wait (ads.ts). Never tap an ad CTA.
 *
 * Emulator warning (see README.md / docs/JUSTPLAY.md): JustPlay, like
 * most reward apps, can detect emulators via Play Integrity and may
 * void the balance at cash-out, and automating play violates its ToS.
 * This profile is a test rig. Do not count on it for income.
 */
import { swipe, type AdbConfig } from "../adb.js";
import type { GameProfile, Point } from "../types.js";

/** JustPlay itself — the app that tracks play and pays out. */
export const JUSTPLAY_PACKAGE = "com.justplay.app";

/** Ball Bounce, the game JustPlay features. */
export const BALL_BOUNCE_PACKAGE = "com.gimica.ballbounce";

export const BALL_BOUNCE: GameProfile = {
  id: "ball-bounce",
  packageName: BALL_BOUNCE_PACKAGE,
  primaryActionLabel: "ball launcher at the bottom of the screen, where the balls shoot from",
  adCloseLabel: "close button, X in a corner",
  collectLabel: "Collect coins button",
  // No fallback taps: a wrong tap in a brick-breaker wastes a shot and
  // looks like a bot. Leave empty until a human has confirmed safe points.
  fallbackTaps: [],
  maxSessionMinutes: 30,
};

/**
 * One Ball Bounce shot: drag from the launcher toward the aim point and
 * release. `launcher` is the ball's launch position (bottom centre of
 * the board); `aim` is the JEV Box centre for the target block / bonus
 * ball. Duration ~300 ms; the harness adds randomised waits between shots.
 */
export async function shootBallBounce(
  adb: AdbConfig,
  launcher: Point,
  aim: Point,
  durationMs = 300,
): Promise<void> {
  await swipe(adb, launcher.x, launcher.y, aim.x, aim.y, durationMs);
}
