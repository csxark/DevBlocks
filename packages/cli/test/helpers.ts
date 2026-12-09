import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Io, Prompter } from "../src/output";
import { runCli } from "../src/program";

export async function tempProject(): Promise<{ dir: string; cleanup: () => Promise<void> }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "devblocks-cli-"));
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

export interface RunResult {
  code: number;
  out: string;
  err: string;
}

/** Runs the real commander program against a folder, capturing output. Non-interactive (CI) unless a prompter is given. */
export async function cli(dir: string, args: string[], prompt?: Prompter): Promise<RunResult> {
  const out: string[] = [],
    err: string[] = [];
  const io: Io = {
    out: (s) => out.push(s),
    err: (s) => err.push(s),
    interactive: !!prompt,
    color: false,
    ...(prompt ? { prompt } : {}),
  };
  const code = await runCli(["--cwd", dir, ...args], io);
  return { code, out: out.join("\n"), err: err.join("\n") };
}

export const answers = (texts: string[], confirms: boolean[] = []): Prompter => ({
  text: async (_q, fallback) => texts.shift() ?? fallback,
  confirm: async (_q, fallback) => confirms.shift() ?? fallback,
});
