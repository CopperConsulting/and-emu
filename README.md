# Android Emulator Games — Podman Automated Build
## Track for Copper Consulting Agency — Dec 2, 2026

Podman-based, automated Android emulator on **your own computer** (not Muse's
cloud browser), for playing ad-supported reward games. This is a scaffold:
files are written and structured, **not tested on your hardware**. Nothing
here has been run on any of your three computers.

## Get it from GitHub (on any of your computers)

This scaffold is prepared as a GitHub repo so it can be pulled on your
desktop and laptops as needed. **Nothing has been pushed yet** — pushing
happens only when you say so (`./scripts/publish.sh <repo-url>`).

```bash
# On each machine (Linux host / Linux VM — see "Host requirements" below):
git clone https://github.com/<owner>/<repo>.git
cd <repo>
cp .env.example .env
# Edit .env on THAT machine: GAME_PACKAGE, VNC_PASSWORD, TYPESAFE_API_KEY.
# .env is gitignored — it never leaves that machine.
podman compose up -d        # starts the emulator (automation runs on demand)
# or, for systemd/quadlet instead of compose: see quadlet/ in this repo.
```

Config lives in `compose.yaml` (ports, device, image, env names) and in
`.env` (values). Secrets live ONLY in the local `.env`. The compose file
contains placeholder names only — grep it for `TYPESAFE_API_KEY` and you
will find `${TYPESAFE_API_KEY:-}`, never a real key.

## JustPlay + Ball Bounce — the first real game track

Full intricate guide: [docs/JUSTPLAY.md](sandbox://workspace/android-emulator-games/docs/JUSTPLAY.md).
Read that file in order before touching the emulator.

- **JustPlay** (`com.justplay.app`, JustPlay GmbH): loyalty hub, 30+
  games, coins convert to cash every 3 hours, PayPal / gift cards /
  donation. Usually no minimum payout; terms allow a 3-hour gameplay
  requirement and a face scan on first cash-out. Realistic pay
  $1–$2/day, 8+ hours for $2–$3.
- **Ball Bounce** (`com.gimica.ballbounce`, Gimica GmbH): brick-breaker
  featured in JustPlay. Aim, shoot a volley, destroy numbered blocks,
  collect white bonus balls to grow the volley. Controls are
  tap-hold-swipe to aim, release to shoot — a drag, not a tap.
- **Two emails, keep separate:**
  - JustPlay login: **betteryourweb@gmail.com**
  - PayPal payout: **bayouasset@gmail.com** — entered by the owner in the
    JustPlay app at cash-out only. Never the login, never typed by
    automation. No password for either is anywhere in this repo.
- **Earning path matters:** Ball Bounce must be launched **from inside
  JustPlay** — launching it directly from the home screen plays the
  game but may earn no JustPlay coins. Launch JustPlay, tap Ball
  Bounce, then automate.
- **Automation:** `automation/src/games/ball-bounce.ts`, run with
  `--game ball-bounce --minutes 15` for the first run. JEV asks the
  exact questions in `docs/JUSTPLAY.md` §5.2; shots are swipes from
  the launcher to the aim point (confidence ≥ 0.70 or stop); ads are
  closed only via a confident Box hit on the X.
- **First cash-out needs the owner's face scan** (if asked) — it cannot be
  automated, and an emulator with no camera may fail it. Do the first
  cash-out on a real device if it does.

## The honest verdict first — read this before building

1. **Most reward-game apps detect emulators and will not pay.** They check
   Play Integrity (`MEETS_DEVICE_INTEGRITY` — a genuine, certified physical
   device). An emulator does not pass it. Many reward apps refuse to launch
   on an emulator at all; the rest typically let the balance rise and then
   void it at cash-out, or ban the account/device. Detection signals include:
   emulator hardware fingerprints, no touchscreen telemetry, perfectly
   regular tap intervals, identical tap coordinates, Developer Options / USB
   debugging on, accessibility-service input, rooted/modified system, and
   impossible session lengths.
2. **Automating gameplay violates the ToS of essentially every reward app.**
   Standard outcome: account flagged, accrued balance voided before payout,
   device / advertising ID blocked. Do not automate a game you have real
   money or a real account in.
3. **The pay is tiny even when it works.** A $20 minimum cash-out reached in
   ~40 hours of play is roughly $0.50/hour. Automation does not raise that
   ceiling — it multiplies a near-zero number.
4. **What this scaffold IS good for:** learning Android automation, testing
   your own games / apps, and playing games that ship an official idle or
   auto-battle mode (automation that is allowed lives inside those games).
   Use it as a test rig, not as income. Do not count on it for $100/day.
5. **Safety:** only install games from Google Play. Never install modified
   APKs from outside Play — they are a common malware vector (credential
   stealers, overlay attacks). Never give an auto-clicker / macro app
   accessibility permission on a phone you bank on. Never share a seed
   phrase, private key, or pay to "unlock" a payout.

## Which emulator under Podman?

| Option | What it is | Podman? | Best for | Weakness for reward games |
|---|---|---|---|---|
| **budtmo/docker-android** (RECOMMENDED) | Full Android emulator (AVD) in a container, noVNC web UI (:6080), ADB (:5555), optional Appium (:4723) | Yes, with `--privileged --device /dev/kvm` | Real emulator, Play Store in some images, screen you can watch, Appium built in | Needs KVM + Linux host; still an emulator — Play Integrity fails |
| **redroid** | Android in a container (AIC), GPU-accelerated, ADB (:5555), scrcpy | Yes, `--privileged`, needs binder/ashmem kernel modules | Light, many instances, good for automation testing | No Play Store by default, no Google certification, most games are ARM-only so need Houdini/NDK translation; worst Play Integrity story |
| **Waydroid** | Android in an LXC container on the host kernel, near-native | No — not a Podman container; Linux desktop only | Lightest, fastest on a Linux desktop | Not Podman, needs Wayland (or nested Weston on X11), same integrity problem |
| **Anbox Cloud** | Canonical's commercial Android-in-cloud | No (commercial service) | Enterprise device farm | Paid, not a DIY Podman build |

**Recommendation: budtmo/docker-android, Android 11 image
`budtmo/docker-android:emulator_11.0`, under Podman.** It is the only option
here that gives you a real emulator + a watchable screen + ADB + Appium in
one container, and it is the one with documented Podman-compatible run
commands. Redroid is the fallback if you want many lightweight instances for
testing your own apps.

## Host requirements — plainly

- **OS: Linux is required for the real thing.** Podman on Windows/macOS runs
  containers inside a Podman machine VM. That VM has no `/dev/kvm` to pass
  through, so the emulator falls back to software rendering (TCG) and is
  extremely slow, or fails to boot. On Windows/macOS, run a Linux VM
  (Ubuntu 22.04+) with nested virtualization enabled, and run Podman inside
  that VM. the owner has three computers — pick the one that can run Linux, or
  install Ubuntu in a VM on one of them.
- **CPU:** Intel VT-x (`vmx`) or AMD-V (`svm`), enabled in BIOS/UEFI.
  Check: `grep -E 'vmx|svm' /proc/cpuinfo` — if it prints nothing, stop.
- **KVM:** `/dev/kvm` must exist and be readable. Check: `ls -l /dev/kvm`
  and `kvm-ok`. Add yourself to the group: `sudo usermod -aG kvm $USER`
  (log out/in after).
- **RAM / disk:** at least 8 GB RAM free for the emulator, 4 CPU cores,
  50 GB free disk. The docker-android image is several GB.
- **Podman:** 4.x+. Rootless Podman can run this, but the emulator container
  needs `--privileged` and `--device /dev/kvm` — that is the one place
  rootless stops being "unprivileged". That is expected and documented for
  both redroid and docker-android; do not try to work around it by running
  the whole thing as root unless you understand the trade-off.
- **Ports on localhost only:** 6080 (noVNC — watch the screen in a browser),
  5555 (ADB), 4723 (Appium, optional), 5900 (native VNC, optional).
  Do not expose these to the internet.

## Layout

```
android-emulator-games/
├── README.md                  # this file
├── compose.yaml               # podman compose: emulator + automation
├── Containerfile              # automation image (Node 20 + adb + TypeScript)
├── docs/
│   ├── TYPESAFE.md            # full JEV API, pricing/limits, key handling
│   └── JUSTPLAY.md            # intricate JustPlay + Ball Bounce guide
├── .env.example               # copy to .env (GAME_PACKAGE, JUSTPLAY_PACKAGE,
│                              # JUSTPLAY_LOGIN_EMAIL, PAYPAL_EMAIL, TYPESAFE_API_KEY)
├── scripts/
│   ├── build.sh               # podman build (automation image)
│   ├── up.sh                  # start emulator, wait for boot, connect ADB
│   ├── down.sh                # stop everything
│   ├── status.sh              # emulator + ADB status
│   └── install-game.sh        # adb install / Play Store helper (usage notes)
└── automation/
    ├── package.json           # typescript only, no runtime deps
    ├── tsconfig.json          # strict: true
    └── src/
        ├── types.ts           # shared strict types for decisions/actions
        ├── adb.ts             # typed ADB wrapper (execFile, no shell)
        ├── jev.ts             # TypeSafe AI JEV client (POST /v1/systemone)
        ├── decide.ts          # screenshot -> JEV: screen kind, ad?, action box
        ├── game.ts            # session loop: JEV decides, harness executes
        ├── ads.ts             # ad close via JEV Box only, human-like wait
        ├── earnings.ts        # earnings log (JSONL, never a promise)
        ├── check-typesafe.ts  # smoke test for the JEV key (no game)
        └── games/
        │   ├── example-game.ts # one example game profile — fill in real labels
        │   └── ball-bounce.ts  # Ball Bounce (JustPlay) profile + swipe shot
        └── index.ts           # CLI entry: --game <id> --minutes <n>
```

## How the automated track works

1. `scripts/build.sh` builds the automation image.
2. `scripts/up.sh` starts the emulator container, waits for
   `adb shell getprop sys.boot_completed` = 1, connects ADB on :5555.
3. Open http://localhost:6080 in a browser to watch the screen (noVNC).
4. Install a game from Play inside the emulator (or
   `scripts/install-game.sh` with an APK you already own — Play only).
5. Run the automation: `podman compose run automation npm run play --
   --game example --minutes 30` — each tick screenshots the game, asks
   JEV what is on screen, and only then taps, with human-like randomised
   timing. It watches for ads, closes them only when JEV finds the close
   control confidently, and logs each session to `data/earnings.jsonl`.
6. Stop with `scripts/down.sh`. Check `data/earnings.jsonl` for what
   actually happened — that log is the truth, not the in-app balance.

## The brain: TypeSafe AI — JEV (J-E-V)

Correction, Dec 2, 2026: "typesafes" is **not** TypeScript type-safety.
It is **TypeSafe AI, which hosts JEV (spelled J-E-V)**. the owner has a JEV
account with TypeSafe AI and a JEV API key. The key is never asked for in
chat and never goes in any file here — see "API key handling" below.

What JEV is (verified live Dec 2, 2026 from docs.typesafe.ai):
- A hosted "System One" model. It does **not** generate text. You send a
  `state` (text and/or images) plus typed `questions`; it returns one typed
  answer per question, in parallel, in a single call.
- One endpoint: `POST https://api.typesafe.ai/v1/systemone`, model alias
  `jev-latest`. Console + Playground: console.typesafe.ai.
- Primitives: **Choice** (pick one option), **Score** (score on a rubric),
  **Noul** (probability a statement is true, 0–1), **Box** (where is it in
  this image — returns top/bottom/left/right + confidence).
- Reported pricing: $0.042 per million input tokens, output free.
  Reported speed: ~70–500 ms per call. Verify both on docs.typesafe.ai
  before budgeting — TypeSafe's own numbers, still early access.
- Official SDKs: Python `typesafe-sdk`, JavaScript `@typesafe-ai/sdk`.
  This scaffold uses raw HTTP (`fetch`) instead, so there is no SDK
  version to drift — the request shape is in `automation/src/jev.ts`.

How JEV plays the games (see `docs/TYPESAFE.md` for the full design):
- **Box** finds the button: "Where is the Play button / Collect reward
  button / ad close X in this image?" — returns coordinates + confidence.
- **Choice** names the screen: home / gameplay / ad / reward /
  level-complete / login — one call, all questions in parallel.
- **Noul** checks: "Is an advertisement currently showing?"
- The harness only acts when JEV's confidence is >= 0.70. Below that it
  stops the session and logs it — it never guesses a tap.
- JEV cannot do extended reasoning or OCR, and it cannot generate text.
  Each question must ask one small, well-scoped thing; the combining
  happens in code. That is exactly what a game screen needs.

What "Dev" means: no product called "Dev" was found in TypeSafe's public
docs. "Dev" here means the owner's **developer account** on TypeSafe AI
(console.typesafe.ai) — the account that holds his JEV API key. If
TypeSafe later names a product "Dev", that sentence should be corrected
against their docs.

### API key handling — read this

- The key lives in **one** place: your local `.env` file.
  `cp .env.example .env`, then put your real JEV key in as
  `TYPESAFE_API_KEY=…` in that file only. `.env` is gitignored and is
  never committed, never pushed, never pasted into chat.
- `compose.yaml` only references the placeholder `${TYPESAFE_API_KEY:-}`
  and passes it into the automation container. A Podman secret at
  `/run/secrets/typesafe_api_key` is also accepted by the code as an
  alternative — `.env` is the default documented path.
- The key is never printed, never logged, never written to
  `data/earnings.jsonl`, never put in a CLI argument, and never committed.
  If a key ever lands in a file, a chat, or a pushed commit, rotate it
  at console.typesafe.ai/keys and replace it in your `.env`.
- Test the key without playing a game:
  `podman compose run --rm automation npm run check-typesafe`
  — one tiny Noul call, prints only the answer and token usage.

The automation harness itself is still TypeScript with `strict: true`,
`noUncheckedIndexedAccess`, and no `any` in the core. Every screen
coordinate, game action, and earnings record is a typed value
(`types.ts`) — so a mistyped field fails at build time (`npm run build`)
instead of silently tapping the wrong button at 2 AM. That strictness is
the harness; JEV is the brain.

## Next steps on your computer (copy-paste)

```bash
# 1. On a Linux machine / Linux VM, install Podman + ADB + Node tooling
sudo apt update && sudo apt install -y podman podman-compose adb
podman --version

# 2. Check virtualization
grep -E 'vmx|svm' /proc/cpuinfo | head -1
ls -l /dev/kvm

# 3. Get the scaffold (copy this folder to that machine), then:
cd android-emulator-games
cp .env.example .env        # fill in GAME_PACKAGE if you have one
./scripts/build.sh
./scripts/up.sh             # wait for "emulator booted"
./scripts/status.sh

# 3b. TypeSafe JEV key — local .env only, never in a file that is committed.
#     cp .env.example .env, then put your real key in .env as TYPESAFE_API_KEY=…
#     Test it (one tiny call, prints answer + tokens only):
podman compose run --rm automation npm run check-typesafe

# 4. Watch the screen
#    open http://localhost:6080 in a browser

# 5. Play one session, manually first — confirm the game even launches
#    on an emulator before automating anything. For JustPlay + Ball
#    Bounce, follow docs/JUSTPLAY.md §4 in order: install JustPlay
#    (com.justplay.app) and Ball Bounce (com.gimica.ballbounce) from
#    Play, sign into JustPlay with betteryourweb@gmail.com, launch Ball
#    Bounce FROM inside JustPlay, play ~15 min by hand, confirm coins
#    post. PayPal email bayouasset@gmail.com is entered by the owner in the
#    app at cash-out only.

# 6. Only then, run the automation for one short session:
podman compose run --rm automation npm run play -- --game ball-bounce --minutes 15
cat data/earnings.jsonl

# 7. Stop
./scripts/down.sh
```

If step 2 shows no `vmx`/`svm`, or no `/dev/kvm`, do not proceed — enable
virtualization in BIOS/UEFI first, or pick a different machine.

## Sources (Dec 2, 2026)

- redroid: https://hub.docker.com/r/erstt/redroid and
  https://docsearch.algolia.com/mcp/docs/repo/remote-android/redroid-doc
- budtmo/docker-android: https://dev.to/tumf/docker-android-a-docker-environment-for-controlling-android-emulators-from-a-web-browser-9lg
  and https://docsearch.algolia.com/mcp/docs/repo/budtmo/docker-android
- Emulator / Play Integrity detection:
  https://moonetix.com/academy/traffic-quality/emulator-device-farm-detection
- Reward-game automation reality check:
  https://www.androidhire.com/automate-fastcash-phone-games-android and
  https://pcgaminguniverse.com/how-to-automate-fastcash-phone-games-on-android-2026/
- Waydroid: https://github.com/Emerald-dev0/waydroid-linux
