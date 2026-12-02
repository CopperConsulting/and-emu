/**
 * Earnings log. Append-only JSONL. This log is the only earnings record
 * the harness trusts. The in-app balance is never taken as truth — reward
 * apps routinely show a balance that is voided at cash-out.
 * Never write an API key, a password, or a seed phrase to this log.
 */
import { appendFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { EarningsRecord } from "./types.js";

export async function logEarning(record: EarningsRecord): Promise<void> {
  const dir = process.env["DATA_DIR"] ?? join(process.cwd(), "data");
  await mkdir(dir, { recursive: true });
  const path = join(dir, "earnings.jsonl");
  await appendFile(path, JSON.stringify(record) + "\n", "utf8");
}

export function nowIso(): string {
  return new Date().toISOString();
}
