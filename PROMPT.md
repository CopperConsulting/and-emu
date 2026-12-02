# PROMPT — Build the AND-EMU Podman Android emulator + TypeSafe JEV game automation, with JustPlay + Ball Bounce

> **How to use this prompt:** give this entire document to an AI agent
> (or follow it yourself) on a Linux computer. It is self-contained: it
> assumes no prior context, no files, and no memory of any earlier
> conversation. Every package name, URL, port, command, and limit in
> here was verified on Dec 2, 2026 from Google Play / docs.typesafe.ai /
> JustPlay's published terms. Anything that could not be verified is
> flagged **UNVERIFIED** — do not invent a value for it.
>
> **Owner:** Derek Williams, Copper Consulting Agency, Baton Rouge, LA.
> **Date:** Dec 2, 2026. **Repo:** `CopperConsulting/and-emu` (private).
> **Goal:** a Podman-based Android emulator on the owner's own computer
> that plays the reward game Ball Bounce through the JustPlay app, with
> TypeSafe AI's JEV model deciding what to tap, so the owner can earn
> small PayPal payouts. This is a test rig, not income — see §9.

---

## 1. The two email addresses — keep their roles separate

| Role | Email address | Used for | Never used for |
|---|---|---|---|
| JustPlay login | `betteryourweb@gmail.com` | Signing in to JustPlay (and Google Play on the emulator, if asked) | Never as the PayPal payout address |
| PayPal payout | `bayouasset@gmail.com` | Entered in the JustPlay app, at cash-out only, as the PayPal account email | Never as the JustPlay login |

**Hard rules, no exceptions:**
- Do **not** put either email's **password** anywhere — not in this
  prompt's output, not in a file, not in a chat message, not in a
  commit. If a sign-in asks for a password, the owner types it himself
  in the emulator screen.
- Do **not** enter the PayPal email into any account on the owner's
  behalf. The owner types `bayouasset@gmail.com` himself, in the
  JustPlay app, at cash-out time (see §7, Step 5).
- Do **not** put the TypeSafe API key (see §5) in any file that is
  committed, in any chat message, or in any CLI argument. It lives in
  a local, gitignored `.env` file only.

---

## 2. What to build, in one paragraph

On a Linux host, install Podman, then build and run a full Android
emulator in a Podman container (`budtmo/docker-android:emulator_11.0`,
Android 11, privileged, `/dev/kvm`, noVNC on localhost:6080, ADB on
localhost:5555), managed by Podman Compose from a single `compose.yaml`
plus a local `.env`. Inside the emulator, install **JustPlay**
(`com.justplay.app`) and **Ball Bounce** (`com.gimica.ballbounce`)
from the Google Play Store. Sign into JustPlay with
`betteryourweb@gmail.com`. Launch Ball Bounce **from inside JustPlay**
(never from the home screen — JustPlay only credits play that starts
inside JustPlay). Automate Ball Bounce with a strict TypeScript
harness that screenshots the emulator, sends the screenshot to
TypeSafe AI's **JEV** model (one call, typed questions), and only taps
or swipes when JEV's confidence is **≥ 0.70**. Log every decision and
every JEV token to `data/earnings.jsonl`. All code, config, and docs
live in the GitHub repo `CopperConsulting/and-emu` so it can be pulled
on the owner's desktop and laptops.

---

## 3. Host requirements — verify these BEFORE building anything

1. **Operating system: Linux is required for the real thing.** Podman
   on Windows/macOS runs containers inside a Podman-machine VM. That
   VM has no `/dev/kvm` to pass through, so the emulator falls back to
   software rendering and is unusably slow or fails to boot. On
   Windows/macOS, run a Linux VM (Ubuntu 22.04+) with nested
   virtualization enabled, and run Podman inside that VM.
2. **CPU virtualization:** Intel VT-x (`vmx`) or AMD-V (`svm`), enabled
   in BIOS/UEFI. Verify:
   ```bash
   grep -E 'vmx|svm' /proc/cpuinfo | head -1
   ls -l /dev/kvm
   ```
   If either prints nothing, STOP. Enable virtualization in BIOS/UEFI
   first, or pick a different machine.
3. **Resources:** at least 8 GB RAM free for the emulator, 4 CPU cores,
   50 GB free disk. The docker-android image is several GB.
4. **Software:** Podman 4.x+, `podman-compose` (or `podman compose`),
   `adb`, `git`, Node.js 20+ (for the automation harness build only).
   Install on Ubuntu:
   ```bash
   sudo apt update && sudo apt install -y podman podman-compose adb git nodejs npm
   podman --version
   ```
5. **Ports (localhost only, never expose to the internet):**
   - `6080` — noVNC, watch the emulator screen in a browser
   - `5555` — ADB
   - `5554` — emulator console
   - `5900` — native VNC (optional)
   - `4723` — Appium (only in the `_appium` image variant, optional)

---

## 4. Repository — clone it first

```bash
git clone https://github.com/CopperConsulting/and-emu.git
cd and-emu
git log --oneline | head -5        # confirm you have the scaffold
ls -R | head -60                  # confirm the layout in §10 is present
```

If the repo is empty or the layout in §10 is missing, STOP and tell
the owner — do not rebuild the scaffold from scratch from this prompt;
this prompt assumes the scaffold files already exist in the repo.

---

## 5. TypeSafe AI — JEV (spelled J-E-V), the brain

### 5.1 What JEV is (verified Dec 2, 2026, docs.typesafe.ai)

- **Company:** TypeSafe AI, San Francisco, founded 2024.
  **Product:** JEV, its "System One" model. It is **not** TypeScript
  type-safety, and it is **not** the Scala company Typesafe Inc.
  (renamed Lightbend in 2016) — no connection.
- **Docs (source of truth):** https://docs.typesafe.ai — introduction,
  quickstart, API reference. Console + Playground:
  https://console.typesafe.ai
- **What it does:** answers **typed questions** about a piece of state
  (text and/or images) and returns one typed answer per question, in
  parallel, in a single call. It does **not** generate text, chat, do
  extended reasoning, or OCR. Each question must ask one small,
  well-scoped thing; the combining happens in your code.
- **Endpoint (one endpoint only):**
  ```
  POST https://api.typesafe.ai/v1/systemone
  Authorization: Bearer <TYPESAFE_API_KEY>
  Content-Type: application/json
  TypeSafe-Danger-Zone-Images: true        # required when sending images / Box questions
  ```
  Body: `{ "model": "jev-latest", "state": "…", "questions": { … }, "assets": { … } }`.
  Also: `GET /v1/models` lists available model names.
- **Question primitives:**

  | Type | Asks | Returns |
  |---|---|---|
  | `Choice` | Choose one option from a list | `choice`, `probabilities`, `confidence` |
  | `Score` | Score the state on a rubric | `score`, `probabilities`, `confidence` |
  | `Noul` | Is this statement true? | `noul` (0–1 probability) |
  | `Box` | Where is it in this image? | `box` (`top`, `bottom`, `left`, `right`), `confidence` |

- **Pricing / speed (TypeSafe's own reported numbers — verify on
  docs.typesafe.ai before budgeting):** $0.042 per million input
  tokens, output free; ~70–500 ms per call. The per-screenshot token
  count for image calls is **not published** — measure it from the
  first session's `input_tokens` in the log before running long
  sessions.
- **"Dev":** no product called "Dev" appears in TypeSafe's public
  docs. "Dev" here means the owner's **developer account** on
  console.typesafe.ai — the account that holds his JEV API key. If
  TypeSafe later names a product "Dev", correct this against their docs.

### 5.2 API key handling — exact rules

- The owner already has a JEV account and a JEV API key. **Never ask
  for the key in chat.** The owner puts it in the local `.env` file
  himself:
  ```bash
  cp .env.example .env
  # edit .env on THAT machine only: TYPESAFE_API_KEY=<his real key>
  ```
- `.env` is gitignored and is **never committed, never pushed, never
  pasted into chat, never put in a CLI argument, never printed, never
  logged, never written to `data/earnings.jsonl`**.
- `compose.yaml` only references the placeholder
  `${TYPESAFE_API_KEY:-}`. A Podman secret at
  `/run/secrets/typesafe_api_key` is also accepted by the code.
- If a key ever lands in a file, a chat, or a pushed commit, rotate it
  at console.typesafe.ai/keys and replace it in `.env`.
- Smoke-test the key without playing a game (one tiny Noul call,
  prints only the answer and token usage):
  ```bash
  podman compose run --rm automation npm run check-typesafe
  ```

### 5.3 How JEV plays Ball Bounce — exact questions

One screenshot → one JEV call → these questions in parallel
(implemented in `automation/src/decide.ts`, labels from
`automation/src/games/ball-bounce.ts`):

| # | Type | Exact instruction |
|---|---|---|
| 1 | Choice | "What kind of screen is shown in this screenshot?" Options: `home` / `gameplay` / `ad` / `reward` / `level_complete` / `login` / `unknown` |
| 2 | Noul | "Is an advertisement currently showing on screen?" true = a full-screen or banner ad, or a rewarded-video ad, is visible; false = no ad, normal game content |
| 3 | Box | "Where is the ball launcher at the bottom of the screen, where the balls shoot from, in this image?" |
| 4 | Box | "Where is the Collect coins button in this image? If there is none, return the most likely location with low confidence." |
| 5 | Box (in `ads.ts`, separate call) | "Where is the close button, X in a corner, in this image? If there is none, return the most likely location with low confidence." |
| 6 | Box (aiming — add when wiring the shooter) | "Where is the numbered block / white bonus ball to aim at in this image?" Aim at **white bonus balls first** — they join the next volley and grow it. |

**Decision policy (hard, in `automation/src/types.ts`
`DEFAULT_POLICY` — do not loosen it):**
- Act only when JEV confidence is **≥ 0.70**. Below that, stop the
  session and log `stopped_low_confidence`. Never guess a tap or a shot.
- **Max 120 JEV decisions per session**, one decision every ~2 s.
- **Max 30 minutes per session** by default (`--minutes 15` for the
  first automated run; CLI max 60).
- Ads: wait **3–5 s** (human-like), close **only** via a confident Box
  hit on the close X. Never tap an ad's call-to-action, never fake an
  impression.
- A Ball Bounce shot is a **swipe**, not a tap: drag from the launcher
  point toward the aim point, ~300 ms (`shootBallBounce` in
  `automation/src/games/ball-bounce.ts`), then a randomised 1.5–4 s
  wait before the next decision. Perfectly regular intervals are a
  bot tell — randomise the waits.
- Log every decision to `data/earnings.jsonl`: timestamp, gameId
  `ball-bounce`, event, detail, JEV `inputTokens`, balance shown
  (`null` unless read from the screen — **never guess a balance**).

---

## 6. What JustPlay and Ball Bounce are (researched Dec 2, 2026)

### 6.1 JustPlay

- **JustPlay: Earn Money or Donate**, JustPlay GmbH, Berlin, Germany.
  Google Play package: **`com.justplay.app`**
  https://play.google.com/store/apps/details?id=com.justplay.app
- 10M+ downloads, 4.4 stars, ~1.53M reviews. Updated Nov 18, 2026.
  Rated Mature 17+. Contains ads. Free, no subscription, no paywall.
- A loyalty / play-to-earn hub: play its featured games (30+), earn
  **loyalty coins** for play time and ad interaction; coins convert to
  a cash value at set **cash-out periods every 3 hours**; redeem for
  PayPal cash, gift cards, or a matched charity donation.
- No registration is required to start playing; the account is bound
  to the device/install. Identity is verified at cash-out.
- **Legit, but small:** independent reviewers confirm PayPal payouts
  received. Realistic earnings: roughly **$1–$2/day** with regular
  play; **8+ hours for $2–$3** in user reports; one reviewer earned
  $0.68 in ~30 minutes of testing. Play's own listing warns earnings
  shown in ads are illustrative only and actual earnings may be smaller.

### 6.2 Ball Bounce

- **Ball Bounce by JustPlay**, package **`com.gimica.ballbounce`**,
  developer Gimica GmbH, Grünwald, Germany.
  https://play.google.com/store/apps/details?id=com.gimica.ballbounce&listing=justplay
- 4.5 stars, ~136K reviews, updated Oct 14, 2026. Free, casual, ads.
- **Gameplay (Play listing):** "Aim and Destroy as many blocks as you
  can! try to get more balls to bounce back to you so you have a
  better shot at destroying more blocks! To get more balls you have to
  direct your aim to shoot at the white balls spreaded within the
  number blocks, when you shoot a ball you will earn it and it will
  automatically join your next shot! The more balls in your shot the
  more number blocks you can destroy! How to earn: (1) Install the
  game - (2) Play - (3) Collect coins to earn!"
- **Controls (Play listing):** "Tap-Hold-Swipe to aim, release to
  shoot". Break numbered bricks by hitting them repeatedly. Collect
  white balls to increase your next volley. Choose angles that keep
  balls bouncing longer. Endless progression, no timer.
- **Ads:** user reviews report ads roughly every 45 seconds, sometimes
  longer than gameplay, and occasional freezing right after a shot.
- It is a **separate Play Store app** from JustPlay — install both
  apps, and play Ball Bounce **through JustPlay** (§7).

### 6.3 Payout facts — from JustPlay's terms (June 8, 2026)

Read Nov 23, 2026 (Paidwork comparison) and Oct 26, 2026 (Smart
Savings Guides). The in-app screens are the final authority on the day.

1. Cash-out periods: every **3 hours**.
2. Minimum payout: terms say there is **usually no minimum threshold**,
   but JustPlay may set one (e.g. for promotions). Some older reviews
   report a $2 minimum for later cash-outs — treat the in-app screen
   as the truth on the day.
3. PayPal: at cash-out you choose PayPal and give the email address of
   your PayPal account — here `bayouasset@gmail.com`, typed by the
   owner in the app. Payouts are usually processed immediately; terms
   allow up to **5 business days** (Berlin time).
4. **First cash-out checks — both may apply:**
   - **Face scan:** you may be asked for an automated face scan,
     particularly on the first redemption, to verify you are a real
     person. Face-scan data is kept up to 4 months (photo up to
     1 month). **This cannot be automated and cannot be done by an AI:
     it is the owner's face, on the owner's device, in the app.** If
     the emulator has no camera, the face scan may fail — do the first
     cash-out on a real device if it does.
   - **3-hour activity requirement:** the terms allow JustPlay to
     require a minimum of **3 hours of gameplay or app use** before
     any redemption.
5. **Expiry:** coins and rewards expire **6 months** after being
   credited if not redeemed.
6. **No guarantee:** coin/reward calculations are at JustPlay's
   discretion; it guarantees no specific payout. Coin value is not
   shown clearly in the app.

---

## 7. Precise setup — step by step, on the owner's computer

Do **one session manually first** before any automation. Do not skip
the manual session.

### Step 1 — Build and boot the emulator

```bash
cd and-emu
cp .env.example .env
# Edit .env on THAT machine: TYPESAFE_API_KEY, VNC_PASSWORD.
# GAME_PACKAGE is already com.gimica.ballbounce;
# JUSTPLAY_PACKAGE is already com.justplay.app.
./scripts/build.sh
./scripts/up.sh             # wait for "emulator booted"
./scripts/status.sh
# Watch the screen: open http://localhost:6080 in a browser
podman compose run --rm automation npm run check-typesafe
```

### Step 2 — Install JustPlay from the Play Store (in the emulator)

1. In the noVNC screen (http://localhost:6080), open **Google Play
   Store**.
2. Sign into Play with the Google account for this device. Use
   `betteryourweb@gmail.com` if Play asks.
3. Search **"JustPlay"**. Confirm the listing exactly:
   **"JustPlay: Earn Money or Donate"**, developer **JustPlay GmbH**,
   package `com.justplay.app`. Do not install a copycat — check the
   developer name exactly.
4. Tap **Install**. Wait for it to finish. Do not open it yet.

### Step 3 — Install Ball Bounce from the Play Store (in the emulator)

1. In Play Store, search **"Ball Bounce"**.
2. Confirm the listing exactly: **"Ball Bounce by JustPlay"**,
   developer **Gimica GmbH**, package `com.gimica.ballbounce`.
   Check the developer name exactly — there are many ball-bounce clones.
3. Tap **Install**. Wait for it to finish.
4. **Do not launch Ball Bounce from the home screen to earn coins.**
   JustPlay only credits play that starts inside JustPlay (Step 4).

### Step 4 — Open JustPlay, sign in, play Ball Bounce by hand (~15 min)

1. Open **JustPlay** from the emulator home screen / app drawer.
2. Complete any first-run screens (age confirmation — JustPlay terms
   require 18+; permissions as asked).
3. If it offers Google sign-in, sign in with
   `betteryourweb@gmail.com`. The owner types the password himself in
   the emulator. If it does not offer sign-in, play proceeds bound to
   the device — that is normal for JustPlay.
4. On the JustPlay home screen, find the game list. Find **Ball
   Bounce**. Note the coin rate / task shown for it, if any — write it
   down; it is the only honest measure of what that game pays that day.
5. In JustPlay, tap **Ball Bounce**. It should open the Ball Bounce
   app. Play by hand: tap-hold-swipe to aim, release to shoot; aim at
   white bonus balls first (they join your volley), then at numbered
   blocks. Close ads with the X when it appears; do not tap the ad
   itself.
6. After a few minutes, return to JustPlay and check the coin balance
   moved. If it did not move, the game was not launched through
   JustPlay — repeat from step 5.
7. After ~15 minutes, return to JustPlay, note the coin balance and
   the time. That is the baseline: coins per 15 minutes, by hand.
8. **Stop here if any of these happen:** JustPlay refuses to launch,
   says the device is not supported, shows a Play Integrity / "device
   not certified" message, or the coin balance never moves. Those are
   emulator blocks — automating further will not fix them.

### Step 5 — Set the PayPal email in JustPlay (owner, at cash-out)

Do this **only when ready to cash out** (after a 3-hour cash-out
period has passed and 3 hours of play are logged, per §6.3).

1. In JustPlay, open the wallet / cash-out screen (coin balance →
   redeem / cash out).
2. Choose **PayPal**.
3. When it asks for your PayPal account email, type
   `bayouasset@gmail.com` yourself, in the app. Double-check the
   spelling before confirming — a wrong email sends the money to the
   wrong PayPal account.
4. If it asks for the **face scan**, do it yourself, on a device with
   a camera, looking at the camera. Do not automate it, fake it, or
   use a photo — that will get the account flagged.
5. Confirm the payout amount and submit. Note the date/time and amount
   by hand — the automation log does not confirm a payout; only PayPal
   does.
6. Check PayPal (`bayouasset@gmail.com`) — money "should be visible
   within just a moment", terms allow up to 5 business days.

### Step 6 — First automated run (15 minutes, watched live)

Only after the manual session in Step 4 confirmed coins post.

```bash
# Launch Ball Bounce FROM inside JustPlay first (manually, in noVNC),
# with the game open on screen, then:
podman compose run --rm automation npm run play -- --game ball-bounce --minutes 15
cat data/earnings.jsonl
```

Watch the noVNC screen the whole time. After the run, return to
JustPlay and check the coin balance moved. If it did not, stop —
automation is not the fix. Only extend session length after a watched
15-minute run posts coins.

### Step 7 — Stop

```bash
./scripts/down.sh
```

---

## 8. Automation implementation — exact spec

Code lives in `automation/` (strict TypeScript, `strict: true`,
`noUncheckedIndexedAccess`, no `any` in the core). Build it and prove
it compiles:

```bash
cd automation && npm install && npm run build
```

Expected: `tsc` exits 0, `dist/games/ball-bounce.js` exists.

### 8.1 Files and what each does

| File | Purpose |
|---|---|
| `automation/src/types.ts` | Shared strict types: `Point`, `Box`, `ScreenKind`, `ScreenDecision`, `DecisionPolicy` (`minConfidence: 0.70`, `maxDecisionsPerSession: 120`, `decideIntervalMs: 2000`), `GameProfile`, `EarningsRecord` |
| `automation/src/adb.ts` | Typed ADB wrapper (`execFile`, argument array, never a shell string): `tap`, `swipe`, `launchApp` (via `monkey`), `screenshotPng`, `screenSize`, `bootCompleted` |
| `automation/src/jev.ts` | TypeSafe JEV client: `POST https://api.typesafe.ai/v1/systemone`, model `jev-latest`, Bearer key from Podman secret or `TYPESAFE_API_KEY` env. Never logs the key |
| `automation/src/decide.ts` | One screenshot → one JEV call, questions in §5.3 in parallel; returns `ScreenDecision` |
| `automation/src/ads.ts` | Ad close via JEV Box only, after a 3–5 s human-like wait |
| `automation/src/game.ts` | Session loop: JEV decides, harness executes, never the reverse |
| `automation/src/earnings.ts` | Append-only `data/earnings.jsonl` log |
| `automation/src/check-typesafe.ts` | Smoke test for the JEV key (one tiny Noul call) |
| `automation/src/games/example-game.ts` | Template game profile — do not use for real play |
| `automation/src/games/ball-bounce.ts` | **Ball Bounce profile + `shootBallBounce()` swipe helper** |
| `automation/src/index.ts` | CLI: `node dist/index.js --game <id> --minutes <n>`; profiles `example` and `ball-bounce`; `--minutes` default 30, max 60 |

### 8.2 Ball Bounce profile (`automation/src/games/ball-bounce.ts`)

```ts
export const JUSTPLAY_PACKAGE = "com.justplay.app";
export const BALL_BOUNCE_PACKAGE = "com.gimica.ballbounce";

export const BALL_BOUNCE: GameProfile = {
  id: "ball-bounce",
  packageName: BALL_BOUNCE_PACKAGE,
  primaryActionLabel: "ball launcher at the bottom of the screen, where the balls shoot from",
  adCloseLabel: "close button, X in a corner",
  collectLabel: "Collect coins button",
  fallbackTaps: [],            // empty on purpose: a wrong tap wastes a shot
  maxSessionMinutes: 30,
};

// One shot: swipe launcher -> aim point, ~300 ms.
export async function shootBallBounce(adb, launcher: Point, aim: Point, durationMs = 300) {
  await swipe(adb, launcher.x, launcher.y, aim.x, aim.y, durationMs);
}
```

### 8.3 Session loop, per tick (`game.ts`)

1. Screenshot via ADB.
2. One JEV call with the questions in §5.3.
3. Screen confidence < 0.70 → stop, log `stopped_low_confidence`.
   Never guess.
4. Ad showing → `ads.ts`: wait 3–5 s, close only via a confident Box
   hit on the X. Never tap an ad CTA.
5. Screen = `reward` → tap the Collect box (confidence ≥ 0.70), log
   `reward_screen`.
6. Screen = `gameplay` → shoot: swipe launcher → aim point, ~300 ms,
   then a randomised 1.5–4 s wait.
7. Log every decision to `data/earnings.jsonl`.
8. Stop at 120 decisions or the minute cap, whichever comes first.

### 8.4 Launch path — the earning path (do not skip)

The generic loop launches one package directly. For Ball Bounce a
direct launch **plays the game but may earn no JustPlay coins**. The
earning launch is:

```
launch com.justplay.app
  -> JEV Box: find the "Ball Bounce" tile in the JustPlay game list
  -> tap tile (confidence >= 0.70)
  -> Ball Bounce opens (com.gimica.ballbounce)
  -> game loop (§8.3) runs on Ball Bounce
  -> on session end, return to JustPlay (back) to let coins post
```

Until a JustPlay-navigation step is built into the harness, do the
launch-through-JustPlay step **manually in the noVNC screen**, then
start the automation with the game already open (Step 6). Do not claim
a direct launch earns JustPlay coins.

### 8.5 Config (placeholders only — no secrets in repo)

`.env.example` (copy to `.env` on each machine; `.env` is gitignored):

```ini
GAME_PACKAGE=com.gimica.ballbounce
JUSTPLAY_PACKAGE=com.justplay.app
JUSTPLAY_LOGIN_EMAIL=betteryourweb@gmail.com
PAYPAL_EMAIL=bayouasset@gmail.com
SESSION_MINUTES=30
EMULATOR_DEVICE=Samsung Galaxy S10
VNC_PASSWORD=
TYPESAFE_API_KEY=
```

`compose.yaml` passes these through as `${PLACEHOLDER}` references
only (emulator service: image
`docker.io/budtmo/docker-android:emulator_11.0`, privileged,
`/dev/kvm`, ports 6080/5555/5554/5900 on 127.0.0.1; automation
service: build from `Containerfile`, `ADB_HOST: emulator`,
`ADB_PORT: 5555`, `GAME_PACKAGE`, `JUSTPLAY_PACKAGE`,
`TYPESAFE_API_KEY`, volume `./data:/app/data`, profile `automation`).

---

## 9. Honest limits — read before automating

1. **Emulator detection:** Play Integrity returns
   `MEETS_VIRTUAL_INTEGRITY` for emulators (Google's own docs, Nov
   2026). JustPlay can read that and may refuse to launch, refuse to
   credit coins, or void the balance at cash-out. There is no fix in
   this scaffold — it is a property of running on an emulator. Test
   manually first (§7 Step 4); if coins do not post by hand,
   automation will not make them post.
2. **Automation violates JustPlay's ToS** (standard for reward apps):
   account flagged, balance voided, device / advertising ID blocked.
   Do not automate an account you cannot afford to lose, and do not
   automate before the manual baseline in §7 Step 4.
3. **Face scan cannot be automated** (§6.3.4). The first cash-out may
   need it, and an emulator with no camera may fail it.
4. **Pay is tiny:** ~$1–$2/day with regular play; 8+ hours for $2–$3
   in user reports. Automation does not raise that ceiling. Do not
   count on this for $100/day.
5. **Ball Bounce ads:** ~every 45 seconds per reviews; the game can
   freeze after a shot. If the screen freezes, the harness stops on
   low confidence — that is correct behaviour, not a bug to work
   around by tapping harder.
6. **Safety:** only install games from Google Play. Never install
   modified APKs from outside Play. Never share a seed phrase, private
   key, or pay to "unlock" a payout.

---

## 10. Exact file layout to produce / verify

```
and-emu/
├── PROMPT.md                  # this file
├── README.md                  # overview + JustPlay/Ball Bounce section
├── compose.yaml               # podman compose: emulator + automation
├── Containerfile              # automation image (Node 20 + adb + TypeScript)
├── .env.example               # copy to .env (see §8.5)
├── .gitignore                 # .env, data/, automation/dist/, node_modules/
├── LICENSE                    # MIT
├── docs/
│   ├── TYPESAFE.md            # full JEV API, pricing/limits, key handling
│   └── JUSTPLAY.md            # intricate JustPlay + Ball Bounce guide
├── quadlet/                   # .container/.network/.volume for systemd hosts
├── scripts/
│   ├── build.sh  up.sh  down.sh  status.sh  install-game.sh
│   ├── check-typesafe.sh
│   └── publish.sh             # pushes to GitHub ONLY when the owner says so
└── automation/
    ├── package.json           # typescript only, no runtime deps
    ├── tsconfig.json          # strict: true
    └── src/
        ├── types.ts  adb.ts  jev.ts  decide.ts  game.ts  ads.ts
        ├── earnings.ts  check-typesafe.ts  index.ts
        └── games/
            ├── example-game.ts
            └── ball-bounce.ts
```

---

## 11. Verification checklist — check off each stage, in order

- [ ] **Host:** `grep -E 'vmx|svm' /proc/cpuinfo` prints a line;
      `/dev/kvm` exists. Podman 4.x+ installed.
- [ ] **Repo:** `git clone https://github.com/CopperConsulting/and-emu.git`
      succeeds; layout in §10 is present.
- [ ] **Config:** `cp .env.example .env`; `.env` has a real
      `TYPESAFE_API_KEY` (owner entered) and a `VNC_PASSWORD`;
      `git status` shows `.env` is **not** listed (gitignored).
- [ ] **Build:** `./scripts/build.sh` exits 0; `cd automation &&
      npm install && npm run build` exits 0; `dist/games/ball-bounce.js`
      exists.
- [ ] **Emulator:** `./scripts/up.sh` reports "emulator booted";
      http://localhost:6080 shows the Android home screen;
      `adb -s 127.0.0.1:5555 shell getprop sys.boot_completed` = `1`.
- [ ] **JEV:** `podman compose run --rm automation npm run
      check-typesafe` prints an answer and token usage, no key.
- [ ] **Install:** JustPlay (`com.justplay.app`, JustPlay GmbH) and
      Ball Bounce (`com.gimica.ballbounce`, Gimica GmbH) installed
      from Play inside the emulator. Verify package names:
      `adb -s 127.0.0.1:5555 shell pm list packages | grep -E 'justplay|ballbounce'`
- [ ] **Manual play:** Ball Bounce launched from inside JustPlay;
      ~15 min by hand; coin balance in JustPlay moved. (If it did not
      move, STOP — do not automate.)
- [ ] **First automation:** 15-minute watched run
      (`--game ball-bounce --minutes 15`); `data/earnings.jsonl`
      shows decisions; coin balance in JustPlay moved afterwards.
- [ ] **Cash-out (owner only):** after a 3-hour period and 3 hours of
      play, PayPal email `bayouasset@gmail.com` entered by the owner
      in the app; face scan done by the owner if asked; PayPal receipt
      confirmed at bayouasset@gmail.com.

## 12. What NOT to do

- Do not push to GitHub unless the owner explicitly says so — pushing
  triggers per-file approval prompts in his setup. The bulk push
  (git tree API) is blocked with a 403 for this integration even with
  read/write code access on all repos; the single-file API works but
  prompts per file. The only file that cannot be pushed by the app at
  all is `.github/workflows/ci.yml` (GitHub Apps cannot create workflow
  files without the Workflows permission) — it is CI-only, add it from
  a local git checkout if wanted.
- Do not invent package names, prices, payout minimums, or JEV
  endpoints. Only the verified values in this prompt.
- Do not automate the face scan, the PayPal email entry, or any
  password entry.
- Do not install APKs from outside Google Play.
- Do not claim a payout happened unless PayPal shows it.

---

## Sources (all checked Dec 2, 2026)

- JustPlay, Google Play: https://play.google.com/store/apps/details?id=com.justplay.app
- Ball Bounce by JustPlay, Google Play: https://play.google.com/store/apps/details?id=com.gimica.ballbounce&listing=justplay
- JustPlay review (Oct 19, 2026): https://rewardapps.smartsavingsguides.com/justplay-review-how-it-works
- JustPlay cash-out explainer (Oct 26, 2026): https://rewardapps.smartsavingsguides.com/justplay-cash-out-explained
- Paidwork vs JustPlay, JustPlay terms read Nov 23, 2026: https://support.paidwork.com/academy/compare/paidwork-vs-justplay
- PaidFromSurveys JustPlay review: https://paidfromsurveys.com/justplay-app-review
- TypeSafe AI docs: https://docs.typesafe.ai (API reference, quickstart)
- Play Integrity overview (emulator verdicts): https://developer.android.com/google/play/integrity/overview
- Emulator detection / MEETS_VIRTUAL_INTEGRITY: https://www.conbersa.ai/blog/real-device-vs-emulator-social-media-automation
- budtmo/docker-android: https://github.com/budtmo/docker-android
