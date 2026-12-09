import { Link } from "react-router";
import { ArrowLeft, CheckCircle2, FileJson, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useDocumentMeta } from "@/application/DocumentHead";
import { CodeBlock } from "@/components/editor/CodeBlock";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  SAMPLE_PRESETS,
  serializeManifestCanonical,
  validateManifestJson,
} from "@devblocks/registry";

const STARTER_JSON = serializeManifestCanonical(SAMPLE_PRESETS[0]!);

export function CommunitySubmitPage() {
  useDocumentMeta({
    title: "Submit Community Artifact — DevBlocks",
    description: "Create, validate, and contribute declarative DevBlocks presets and compositions.",
    ogType: "website",
    twitterCard: "summary",
  });
  const [jsonInput, setJsonInput] = useState(STARTER_JSON);
  const validation = validateManifestJson(jsonInput);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link
        to="/community"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Community Registry
      </Link>

      <p className="mt-4 font-mono text-xs uppercase tracking-widest text-primary">
        Contribution Guide
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">
        Contribute a declarative component preset or composition
      </h1>
      <p className="mt-3 text-muted-foreground">
        Community artifacts in Phase 4A are static, schema-validated JSON manifests — no remote
        JavaScript, JSX, raw HTML, or SVG is accepted or executed. Submissions are validated locally
        via the DevBlocks CLI and reviewed via pull request once the official registry repository is
        configured.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">1. Create your manifest</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Start from a <code className="font-mono">component-preset</code> or{" "}
            <code className="font-mono">composition</code> JSON template referencing only the eight
            trusted built-in renderers.
          </p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">2. Validate locally</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Run the CLI validator in your component folder before opening a pull request:
          </p>
          <pre className="mt-2 rounded border bg-code-bg px-3 py-2 font-mono text-xs">
            devblocks registry validate ./my-component
          </pre>
        </div>
      </div>

      <section className="mt-10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <FileJson className="size-5 text-primary" /> Local Manifest Validator
          </h2>
          <Button size="sm" variant="outline" onClick={() => setJsonInput(STARTER_JSON)}>
            Load sample preset
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Runs <code className="font-mono">validateManifestJson()</code> locally in your browser —
          nothing is uploaded.
        </p>
        <Textarea
          aria-label="Manifest JSON input"
          value={jsonInput}
          onChange={(e) => setJsonInput(e.target.value)}
          className="min-h-64 font-mono text-xs"
        />

        {validation.valid && validation.manifest ? (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
            <div className="flex items-center gap-2 font-medium text-emerald-400">
              <CheckCircle2 className="size-4" /> Manifest valid ({validation.manifest.id} v
              {validation.manifest.version})
            </div>
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              SHA-256: {validation.sha256}
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
            <div className="flex items-center gap-2 font-medium text-destructive">
              <ShieldAlert className="size-4" /> Validation failed ({validation.issues.length} issue
              {validation.issues.length === 1 ? "" : "s"})
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              {validation.issues.map((i, idx) => (
                <li key={`${i.path}-${idx}`}>
                  <code className="font-mono">{i.path}</code> [{i.code}]: {i.message}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="mt-10 space-y-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <ShieldCheck className="size-5 text-primary" /> Security &amp; Documentation
        </h2>
        <p className="text-sm text-muted-foreground">
          Full specifications and security rules live in the repository under{" "}
          <code className="font-mono">CONTRIBUTING.md</code>,{" "}
          <code className="font-mono">docs/COMMUNITY_REGISTRY.md</code>,{" "}
          <code className="font-mono">docs/REGISTRY_SPECIFICATION.md</code>, and{" "}
          <code className="font-mono">docs/REGISTRY_SECURITY.md</code>.
        </p>
        <CodeBlock
          filename="validate.sh"
          code={`# Validate a single preset or composition folder\ndevblocks registry validate ./examples/community-registry/starter-preset\n\n# Validate a complete static registry directory\ndevblocks registry validate ./examples/community-registry`}
        />
      </section>
    </div>
  );
}
