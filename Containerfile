# Automation image — Node 20 + Android platform-tools (adb) + TypeScript.
# This image does NOT contain the emulator. The emulator runs in its own
# container (budtmo/docker-android, see compose.yaml) and this image talks
# to it over ADB on port 5555. Keeping them separate means you can rebuild
# the automation without re-downloading the multi-GB emulator image.
FROM docker.io/library/node:20-bookworm-slim

# adb only — no full Android SDK needed on the automation side.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      android-sdk-platform-tools \
      ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY automation/package.json automation/tsconfig.json ./
RUN npm install --no-audit --no-fund
COPY automation/src ./src
RUN npm run build

# Default: show help. Real runs pass --game / --minutes (see README).
ENTRYPOINT ["node", "dist/index.js"]
CMD ["--help"]
