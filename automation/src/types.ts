/**
 * Shared strict types for the game-automation harness.
 *
 * Two layers, kept separate on purpose:
 *  - The HARNESS (this file, adb.ts, screen.ts) moves the emulator: tap,
 *    swipe, screenshot. It never decides *what* to do.
 *  - The BRAIN (jev.ts, decide.ts) is TypeSafe AI's JEV. It answers typed
 *    questions about a screenshot and returns typed values + confidence.
 *    The harness only acts on a JEV answer when its confidence clears the
 *    threshold in `DecisionPolicy`. Nothing here generates text.
 *
 * No `any` is allowed in this file. A mistyped field must fail `npm run build`,
 * not silently tap the wrong button at 2 AM.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  /** Normalised 0-1 coordinates, as returned by JEV's Box primitive. */
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

export function boxCenter(box: Box): Point {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

export function boxToPixels(box: Box, width: number, height: number): Point {
  const c = boxCenter(box);
  return { x: Math.round(c.x * width), y: Math.round(c.y * height) };
}

export type ScreenKind =
  | "home"
  | "gameplay"
  | "ad"
  | "reward"
  | "level_complete"
  | "login"
  | "unknown";

export interface ScreenDecision {
  readonly screen: ScreenKind;
  readonly screenConfidence: number;
  readonly isAd: boolean;
  readonly adConfidence: number;
  /** Where the primary action is, if JEV found it (e.g. Play / Collect / Close). */
  readonly actionBox: Box | null;
  readonly actionConfidence: number;
  /** Raw JEV usage, for cost logging. Never includes the API key. */
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export interface DecisionPolicy {
  /** Minimum confidence before the harness acts on a JEV answer. */
  readonly minConfidence: number;
  /** Max JEV calls per session — caps API spend. */
  readonly maxDecisionsPerSession: number;
  /** Milliseconds between JEV calls. JEV answers in ~70-500 ms; do not hammer it. */
  readonly decideIntervalMs: number;
}

export const DEFAULT_POLICY: DecisionPolicy = {
  minConfidence: 0.7,
  maxDecisionsPerSession: 120,
  decideIntervalMs: 2_000,
};

export interface GameAction {
  readonly kind: "tap" | "swipe" | "wait" | "stop";
  readonly point?: Point;
  readonly swipeTo?: Point;
  readonly waitMs?: number;
  readonly reason: string;
}

export interface GameProfile {
  readonly id: string;
  readonly packageName: string;
  /** Short label JEV uses to find the primary button, e.g. "Play button". */
  readonly primaryActionLabel: string;
  /** Label for the ad-close control, e.g. "close button, X in a corner". */
  readonly adCloseLabel: string;
  /** Label for the reward/collect control, e.g. "Collect reward button". */
  readonly collectLabel: string;
  /** Tap points to try if JEV confidence is below threshold (fallback only). */
  readonly fallbackTaps: readonly Point[];
  /** Session cap in minutes. The harness stops at this cap, always. */
  readonly maxSessionMinutes: number;
}

export interface EarningsRecord {
  readonly timestamp: string;
  readonly gameId: string;
  readonly event:
    | "session_start"
    | "session_end"
    | "decision"
    | "ad_seen"
    | "ad_closed"
    | "reward_screen"
    | "screened_out"
    | "stopped_low_confidence";
  readonly detail: string;
  /** JEV input tokens used by this event, 0 when no JEV call was made. */
  readonly inputTokens: number;
  /** In-app balance as shown on screen, if read. Null = not read, never guessed. */
  readonly balanceShown: number | null;
}
