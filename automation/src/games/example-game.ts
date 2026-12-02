/**
 * Example game profile — a TEMPLATE, not a working game.
 * Fill in a real package name and the real button labels for a game you
 * own, after confirming in the noVNC screen (http://localhost:6080) that
 * the game even launches on an emulator. Most reward games will not.
 * Do not automate a game whose ToS forbids automation — see README.md.
 */
import type { GameProfile } from "../types.js";

export const EXAMPLE_GAME: GameProfile = {
  id: "example",
  packageName: "com.example.game",
  primaryActionLabel: "Play button",
  adCloseLabel: "close button, X in a corner",
  collectLabel: "Collect reward button",
  // Fallback taps are only used when JEV confidence is low AND a human
  // has confirmed these coordinates are safe for this game. Leave empty
  // until you have done that check yourself.
  fallbackTaps: [],
  maxSessionMinutes: 30,
};
