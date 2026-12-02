/**
 * Screen decisions via JEV. One screenshot, one JEV call, four questions
 * in parallel (Choice + Noul + Box x2) — that is the documented JEV pattern:
 * ask small, well-scoped questions, combine the answers in code.
 *
 * The screenshot is sent as an image asset. JEV's Box primitive returns
 * normalised 0-1 coordinates for the thing asked about, with confidence.
 * The harness only acts when confidence >= policy.minConfidence.
 */
import { randomUUID } from "node:crypto";
import { screenshotPng } from "./adb.js";
import type { AdbConfig } from "./adb.js";
import { askJev } from "./jev.js";
import type { DecisionPolicy, ScreenDecision, ScreenKind } from "./types.js";

const SCREEN_OPTIONS = [
  "home",
  "gameplay",
  "ad",
  "reward",
  "level_complete",
  "login",
  "unknown",
] as const;

export async function decideScreen(
  adb: AdbConfig,
  apiKey: string,
  primaryActionLabel: string,
  adCloseLabel: string,
  collectLabel: string,
  policy: DecisionPolicy,
): Promise<ScreenDecision> {
  const png = await screenshotPng(adb);
  const assetId = randomUUID();

  const res = await askJev(
    apiKey,
    {
      model: "jev-latest",
      // The state is the screenshot itself, referenced by its asset placeholder.
      state: `Screenshot of an Android game. Asset: ${assetId}`,
      questions: {
        screen: {
          type: "choice",
          instructions: "What kind of screen is shown in this screenshot?",
          options: [...SCREEN_OPTIONS],
        },
        is_ad: {
          type: "noul",
          instructions: "Is an advertisement currently showing on screen?",
          criteria: {
            true: "A full-screen or banner ad, or a rewarded-video ad, is visible.",
            false: "No advertisement is visible; this is normal game content.",
          },
        },
        primary_action: {
          type: "box",
          instructions: `Where is the ${primaryActionLabel} in this image?`,
        },
        collect_action: {
          type: "box",
          instructions: `Where is the ${collectLabel} in this image? If there is none, return the most likely location with low confidence.`,
        },
        // adCloseLabel is used by ads.ts, not here; kept as a parameter so
        // callers pass one consistent label set per game profile.
        ad_close: {
          type: "box",
          instructions: `Where is the ${adCloseLabel} in this image? If there is none, return the most likely location with low confidence.`,
        },
      },
      assets: {
        [assetId]: { type: "image", format: "png", data_base64: png.toString("base64") },
      },
    },
    { withImages: true },
  );

  const screenAns = res.answers["screen"];
  const adAns = res.answers["is_ad"];
  const primaryAns = res.answers["primary_action"];
  const collectAns = res.answers["collect_action"];

  const screen: ScreenKind =
    screenAns?.type === "choice" && SCREEN_OPTIONS.includes(screenAns.choice as ScreenKind)
      ? (screenAns.choice as ScreenKind)
      : "unknown";
  const screenConfidence = screenAns?.type === "choice" ? screenAns.confidence : 0;
  const isAd = adAns?.type === "noul" ? adAns.noul >= 0.5 : false;
  const adConfidence = adAns?.type === "noul" ? Math.abs(adAns.noul - 0.5) * 2 : 0;

  // Prefer the collect box when a reward screen is showing, else the primary action.
  const actionAns = screen === "reward" ? collectAns : primaryAns;
  const actionBox =
    actionAns?.type === "box" && actionAns.confidence >= policy.minConfidence
      ? actionAns.box
      : null;
  const actionConfidence = actionAns?.type === "box" ? actionAns.confidence : 0;

  return {
    screen,
    screenConfidence,
    isAd,
    adConfidence,
    actionBox,
    actionConfidence,
    inputTokens: res.usage.input_tokens,
    outputTokens: res.usage.output_tokens,
  };
}
