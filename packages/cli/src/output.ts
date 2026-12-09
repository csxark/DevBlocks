import pc from "picocolors";

export interface Prompter {
  text(question: string, fallback: string): Promise<string>;
  confirm(question: string, fallback: boolean): Promise<boolean>;
}

/** Where the CLI writes and whether it may ask questions. Tests pass a fake. */
export interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
  /** True only when stdin and stdout are terminals and CI is not set. */
  interactive: boolean;
  color: boolean;
  prompt?: Prompter;
}

export interface GlobalOptions {
  cwd: string;
  yes: boolean;
  dryRun: boolean;
  json: boolean;
  quiet: boolean;
  verbose: boolean;
  overwrite: boolean;
}

/** Consistent, colour-aware status lines. Quiet keeps errors only; JSON mode sends human text to stderr. */
export class Reporter {
  readonly c: ReturnType<typeof pc.createColors>;
  constructor(
    private io: Io,
    private opts: Pick<GlobalOptions, "quiet" | "json" | "verbose">,
  ) {
    this.c = pc.createColors(io.color && !opts.json);
  }
  private human(line: string) {
    if (this.opts.quiet) return;
    if (this.opts.json) this.io.err(line);
    else this.io.out(line);
  }
  info(m: string) {
    this.human(m);
  }
  step(m: string) {
    this.human(`${this.c.cyan("›")} ${m}`);
  }
  success(m: string) {
    this.human(`${this.c.green("✔")} ${m}`);
  }
  warn(m: string) {
    if (!this.opts.quiet) this.io.err(`${this.c.yellow("⚠")} ${m}`);
  }
  error(m: string) {
    this.io.err(`${this.c.red("✖")} ${m}`);
  }
  debug(m: string) {
    if (this.opts.verbose && !this.opts.quiet) this.io.err(this.c.dim(m));
  }
  json(data: unknown) {
    if (this.opts.json) this.io.out(JSON.stringify(data, null, 2));
  }
}
