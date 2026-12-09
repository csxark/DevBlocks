import { createInterface } from "node:readline/promises";
import { runCli } from "./program.ts";
import type { Io, Prompter } from "./output.ts";

const interactive = !!process.stdin.isTTY && !!process.stdout.isTTY && !process.env["CI"];

const prompt: Prompter = {
  async text(q, fallback) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const a = await rl.question(`? ${q}${fallback ? ` (${fallback})` : ""}: `);
      return a.trim() || fallback;
    } finally {
      rl.close();
    }
  },
  async confirm(q, fallback) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const a = (await rl.question(`? ${q} ${fallback ? "(Y/n)" : "(y/N)"} `)).trim().toLowerCase();
      return a ? a.startsWith("y") : fallback;
    } finally {
      rl.close();
    }
  },
};

const io: Io = {
  out: (s) => process.stdout.write(s + "\n"),
  err: (s) => process.stderr.write(s + "\n"),
  interactive,
  color: !!process.stdout.isTTY && !process.env["NO_COLOR"],
  ...(interactive ? { prompt } : {}),
};

runCli(process.argv.slice(2), io).then(
  (code) => {
    process.exitCode = code;
  },
  (e) => {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exitCode = 1;
  },
);
