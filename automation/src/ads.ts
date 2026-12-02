/**
 * Ad handling. Ads are where reward games make their money — and where
 * automation most often gets flagged. Rules in this file:
 *  - Never tap an ad's call-to-action, never "watch" an ad faster than a
 *    human could, never fake an ad impression.
 *  - Only close an ad when JEV (Box) finds the close control with
 *    confidence >= policy.minConfidence, and only after a human-like wait.
 *  - If no close control is found with confidence, wait and re-decide.
 *    Do not guess a corner coordinate.
 */
import { screenshotPng, tap } from "./adb.js";
import type { AdbConfig } from "./adb.js";
import { askJev } from "./jev.js";
import { boxToPixels, type DecisionPolicy } from "./types.js";

export interface AdCloseResult {
  readonly closed: boolean;
  readonly confidence: number;
  readonly inputTokens: number;
}

export async function tryCloseAd(
  adb: AdbConfig,
  apiKey: string,
  adCloseLabel: string,
  policy: DecisionPolicy,
  screenWidth: number,
  screenHeight: number,
): Promise<AdCloseResult> {
  const png = await screenshotPng(adb);
  const assetId = "ad-screenshot";
  const res = await askJev(
    apiKey,
    {
      model: "jev-latest",
      state: `Screenshot of an Android game showing an advertisement. Asset: ${assetId}`,
      questions: {
        close: {
          type: "box",
          instructions: `Where is the ${adCloseLabel} in this image?`,
        },
        is_ad: {
          type: "noul",
          instructions: "Is an advertisement currently showing on screen?",
        },
      },
      assets: {
        [assetId]: { type: "image", format: "png", data_base64: png.toString("base64") },
      },
    },
    { withImages: true },
  );

  const closeAns = res.answers["close"];
  if (closeAns?.type !== "box" || closeAns.confidence < policy.minConfidence) {
    return { closed: false, confidence: closeAns?.type === "box" ? closeAns.confidence : 0, inputTokens: res.usage.input_tokens };
  }
  // Human-like pause before closing — never instant.
  await new Promise((r) => setTimeout(r, 3_000 + Math.random() * 2_000));
  const pt = boxToPixels(closeAns.box, screenWidth, screenHeight);
  await tap(adb, pt.x, pt.y);
  return { closed: true, confidence: closeAns.confidence, inputTokens: res.usage.input_tokens };
}
