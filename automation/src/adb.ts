/**
 * Typed ADB wrapper. Uses execFile with an argument array — never a shell
 * string — so no game name or coordinate can inject a command.
 * The ADB server is the emulator container on ADB_HOST:ADB_PORT (see
 * compose.yaml). This file never touches the TypeSafe API key.
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface AdbConfig {
  readonly host: string;
  readonly port: number;
  /** Serial as adb sees it, e.g. "127.0.0.1:5555". */
  readonly serial: string;
}

export function adbConfigFromEnv(): AdbConfig {
  const host = process.env["ADB_HOST"] ?? "127.0.0.1";
  const port = Number(process.env["ADB_PORT"] ?? "5555");
  return { host, port, serial: `${host}:${port}` };
}

async function runAdb(cfg: AdbConfig, args: readonly string[]): Promise<string> {
  const { stdout } = await execFileAsync("adb", ["-s", cfg.serial, ...args], {
    timeout: 30_000,
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

export async function tap(cfg: AdbConfig, x: number, y: number): Promise<void> {
  await runAdb(cfg, ["shell", "input", "tap", String(x), String(y)]);
}

export async function swipe(
  cfg: AdbConfig,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  durationMs = 300,
): Promise<void> {
  await runAdb(cfg, [
    "shell",
    "input",
    "swipe",
    String(x1),
    String(y1),
    String(x2),
    String(y2),
    String(durationMs),
  ]);
}

export async function launchApp(cfg: AdbConfig, packageName: string): Promise<void> {
  await runAdb(cfg, [
    "shell",
    "monkey",
    "-p",
    packageName,
    "-c",
    "android.intent.category.LAUNCHER",
    "1",
  ]);
}

export async function bootCompleted(cfg: AdbConfig): Promise<boolean> {
  try {
    const out = await runAdb(cfg, ["shell", "getprop", "sys.boot_completed"]);
    return out.trim() === "1";
  } catch {
    return false;
  }
}

/** Screenshot as a PNG buffer, via screencap. Caller decides what to do with it. */
export async function screenshotPng(cfg: AdbConfig): Promise<Buffer> {
  const { stdout } = await execFileAsync(
    "adb",
    ["-s", cfg.serial, "exec-out", "screencap", "-p"],
    { timeout: 30_000, maxBuffer: 32 * 1024 * 1024, encoding: "buffer" },
  );
  return stdout as Buffer;
}

/** Screen size in pixels, from wm size. Returns null when it cannot be read. */
export async function screenSize(cfg: AdbConfig): Promise<{ width: number; height: number } | null> {
  try {
    const out = await runAdb(cfg, ["shell", "wm", "size"]);
    const m = /(\d+)x(\d+)/.exec(out);
    if (m?.[1] !== undefined && m[2] !== undefined) {
      return { width: Number(m[1]), height: Number(m[2]) };
    }
    return null;
  } catch {
    return null;
  }
}
