import { Command, CommanderError, Option } from "commander";
import * as commands from "./commands.ts";
import type { GlobalOptions, Io } from "./output.ts";

export const CLI_VERSION = "0.1.0";

const collect = (v: string) =>
  v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** Builds the commander program. Every action resolves to an exit code instead of calling process.exit. */
export function createProgram(io: Io, setCode: (n: number) => void): Command {
  const program = new Command("devblocks")
    .description(
      "Build DevBlocks developer-profile SVGs and keep your README in sync. Works offline, no account.",
    )
    .version(CLI_VERSION, "-v, --version")
    .option("--cwd <dir>", "project folder", process.cwd())
    .option(
      "-y, --yes",
      "answer yes to every confirmation (needed for README changes in CI)",
      false,
    )
    .option("--dry-run", "show what would change without writing files", false)
    .option("--overwrite", "replace existing files or entries", false)
    .option("--json", "print machine-readable JSON on stdout", false)
    .option("-q, --quiet", "print errors only", false)
    .option("--verbose", "print extra detail", false)
    .showHelpAfterError("(run with --help for usage)")
    .exitOverride()
    .configureOutput({
      writeOut: (s) => io.out(s.trimEnd()),
      writeErr: (s) => io.err(s.trimEnd()),
    });

  const run =
    (fn: (ctx: commands.Ctx) => Promise<number>) =>
    async (...args: unknown[]) => {
      const cmd = args[args.length - 1] as Command;
      const ctx = commands.makeCtx(io, cmd.optsWithGlobals() as GlobalOptions);
      try {
        setCode(await fn(ctx));
      } catch (e) {
        ctx.r.error(e instanceof Error ? e.message : String(e));
        if (ctx.opts.verbose && e instanceof Error && e.stack) io.err(e.stack);
        setCode(1);
      }
    };

  program
    .command("init")
    .description("create devblocks.config.json, devblocks.profile.json and the output folder")
    .option("--defaults", "use defaults without asking questions", false)
    .addOption(new Option("--theme <id>", "theme id"))
    .option("--components <list>", "comma-separated starter components", collect)
    .option("--name <name>", "your display name")
    .option("--username <username>", "your GitHub username")
    .option("--heading <text>", "heading for the managed README section")
    .action(
      run((ctx) => {
        const o = program.commands.find((c) => c.name() === "init")!.opts() as commands.InitOptions;
        return commands.init(ctx, o);
      }),
    );

  program
    .command("add")
    .description("add built-in components or validated community artifacts to the project")
    .argument(
      "<components...>",
      "component ids, e.g. profile-hero or community:community.neon-profile",
    )
    .action(
      run((ctx) => commands.add(ctx, program.commands.find((c) => c.name() === "add")!.args)),
    );

  program
    .command("update")
    .description("check or install explicitly approved updates for installed community artifacts")
    .argument("[artifactId]", "optional community artifact id to update")
    .option("--refresh", "refresh registry indexes before checking for updates", false)
    .option("--allow-breaking", "allow major version updates", false)
    .action(
      run((ctx) => {
        const cmd = program.commands.find((c) => c.name() === "update")!;
        const opts = cmd.opts() as { refresh: boolean; allowBreaking: boolean };
        return commands.updateCommunityArtifact(ctx, cmd.args[0], opts);
      }),
    );

  program
    .command("remove")
    .alias("rm")
    .description(
      "remove components or community artifacts from the project (generated SVGs are kept)",
    )
    .argument("<components...>", "component or artifact ids")
    .action(
      run((ctx) => commands.remove(ctx, program.commands.find((c) => c.name() === "remove")!.args)),
    );

  program
    .command("list")
    .alias("ls")
    .description("list the built-in or community components")
    .option("--installed", "only components configured in this project", false)
    .option("--community", "list available community presets and compositions", false)
    .action(
      run((ctx) =>
        commands.list(
          ctx,
          program.commands.find((c) => c.name() === "list")!.opts() as {
            installed: boolean;
            community: boolean;
          },
        ),
      ),
    );

  program
    .command("search")
    .description("search configured community registries and local examples")
    .argument("<query>", "search query")
    .option("--category <category>", "filter by category", "all")
    .option("--theme <theme>", "filter by supported theme", "all")
    .option("--type <type>", "filter by artifact type (component-preset|composition|all)", "all")
    .action(
      run((ctx) => {
        const cmd = program.commands.find((c) => c.name() === "search")!;
        const opts = cmd.opts() as {
          category: string;
          theme: string;
          type: "all" | "component-preset" | "composition";
        };
        return commands.searchCommunity(ctx, cmd.args[0] ?? "", opts);
      }),
    );

  program
    .command("inspect")
    .description("display metadata, preview info, compatibility and hash for a community artifact")
    .argument("<artifactId>", "community artifact id, e.g. community.neon-profile")
    .action(
      run((ctx) => {
        const cmd = program.commands.find((c) => c.name() === "inspect")!;
        return commands.inspectArtifact(ctx, cmd.args[0] ?? "");
      }),
    );

  const registryCmd = program
    .command("registry")
    .description("manage community registry sources and validate local manifests");
  registryCmd
    .command("list")
    .description("list configured community registries and the local offline example registry")
    .action(run((ctx) => commands.registryList(ctx)));
  registryCmd
    .command("add")
    .description("add an HTTPS static JSON community registry source")
    .argument("<name>", "local alias for this registry")
    .argument("<url>", "HTTPS URL to registry.json")
    .action(
      run((ctx) => {
        const cmd = registryCmd.commands.find((c) => c.name() === "add")!;
        return commands.registryAdd(ctx, cmd.args[0] ?? "", cmd.args[1] ?? "");
      }),
    );
  registryCmd
    .command("remove")
    .description("remove a configured community registry source")
    .argument("<name>", "registry alias")
    .action(
      run((ctx) => {
        const cmd = registryCmd.commands.find((c) => c.name() === "remove")!;
        return commands.registryRemove(ctx, cmd.args[0] ?? "");
      }),
    );
  registryCmd
    .command("update")
    .description("refresh cached registry indexes from configured HTTPS sources")
    .argument("[name]", "optional registry alias to refresh")
    .action(
      run((ctx) => {
        const cmd = registryCmd.commands.find((c) => c.name() === "update")!;
        return commands.registryUpdate(ctx, cmd.args[0]);
      }),
    );
  registryCmd
    .command("validate")
    .description("validate a local registry directory or single component manifest directory")
    .argument("<dir>", "path to registry or component directory")
    .action(
      run((ctx) => {
        const cmd = registryCmd.commands.find((c) => c.name() === "validate")!;
        return commands.registryValidateDir(ctx, cmd.args[0] ?? ".");
      }),
    );

  program
    .command("validate")
    .description("check configuration, profile, themes, properties and paths")
    .action(run((ctx) => commands.validate(ctx)));

  program
    .command("build")
    .description("render every enabled component to SVG with the shared Satori engine")
    .action(run((ctx) => commands.build(ctx)));

  program
    .command("sync")
    .description(
      "update the DevBlocks section of README.md between <!-- devblocks:start --> and <!-- devblocks:end -->",
    )
    .option("--check", "exit with code 1 when the README section is out of date", false)
    .option("--heading <text>", "heading for the managed section (overrides config)")
    .action(
      run((ctx) =>
        commands.sync(
          ctx,
          program.commands.find((c) => c.name() === "sync")!.opts() as {
            check: boolean;
            heading?: string;
          },
        ),
      ),
    );

  const profile = program
    .command("profile")
    .description("manage optional public GitHub profile data");
  profile
    .command("fetch")
    .description("explicitly fetch and save a public GitHub profile snapshot")
    .option("--provider <provider>", "data provider", "github")
    .option("--username <username>", "GitHub username (defaults to the project profile)")
    .option("--limit <count>", "maximum repositories to save", (v) => Number(v), 100)
    .option("--refresh", "bypass fresh cached data", false)
    .action(
      run((ctx) => {
        const cmd = program.commands
          .find((c) => c.name() === "profile")!
          .commands.find((c) => c.name() === "fetch")!;
        const opts = cmd.opts() as {
          provider: string;
          username?: string;
          limit: number;
          refresh: boolean;
        };
        if (opts.provider !== "github") {
          ctx.r.error(`Unsupported provider "${opts.provider}". Available: github.`);
          return Promise.resolve(2);
        }
        return commands.fetchGithubProfile(ctx, opts);
      }),
    );
  profile
    .command("inspect")
    .description("validate and inspect the stored GitHub snapshot")
    .action(run((ctx) => commands.inspectGithubProfile(ctx)));

  return program;
}

/** Runs the CLI with argv (without node and script) and returns the exit code. */
export async function runCli(argv: string[], io: Io): Promise<number> {
  let code = 0;
  const program = createProgram(io, (n) => {
    code = n;
  });
  try {
    await program.parseAsync(argv, { from: "user" });
  } catch (e) {
    if (e instanceof CommanderError)
      return e.exitCode === 0 ||
        e.code === "commander.helpDisplayed" ||
        e.code === "commander.version"
        ? 0
        : 2;
    throw e;
  }
  return code;
}
