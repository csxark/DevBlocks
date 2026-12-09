import { CORE_VERSION } from "@devblocks/core";
import { normalizeTrustedRendererId } from "../built-in/index.ts";
import { SEMVER_REGEX, SUPPORTED_MANIFEST_SCHEMA_VERSION } from "../schemas/index.ts";
import type {
  ArtifactStatus,
  CompatibilityReport,
  CompatibilitySpec,
  DeprecationNotice,
  LockfileEntry,
} from "../types/index.ts";

export const REGISTRY_PACKAGE_VERSION = "0.1.0";
export const RENDERER_COMPAT_VERSION = "0.1.0";

export interface CompatibilityEnvironment {
  coreVersion: string;
  rendererVersion: string;
  registryVersion: string;
  schemaVersion: string;
}

export const DEFAULT_COMPATIBILITY_ENV: CompatibilityEnvironment = {
  coreVersion: CORE_VERSION,
  rendererVersion: RENDERER_COMPAT_VERSION,
  registryVersion: REGISTRY_PACKAGE_VERSION,
  schemaVersion: SUPPORTED_MANIFEST_SCHEMA_VERSION,
};

export interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
}

export function isValidSemver(version: string): boolean {
  return SEMVER_REGEX.test(version);
}

export function parseSemver(version: string): ParsedSemver | null {
  const m = SEMVER_REGEX.exec(version);
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

/** Returns -1 if a < b, 0 if equal, 1 if a > b. Throws if either string is not semver x.y.z. */
export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) throw new Error(`Invalid semantic version comparison: "${a}" vs "${b}".`);
  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;
  return 0;
}

export function evaluateCompatibility(
  spec: CompatibilitySpec,
  renderers: string[],
  env: CompatibilityEnvironment = DEFAULT_COMPATIBILITY_ENV,
): CompatibilityReport {
  const reasons: string[] = [];
  let unsupportedSchema = false;
  let breakingChange = false;

  const schemaParsed = parseSemver(spec.schemaVersion);
  const envSchemaParsed = parseSemver(env.schemaVersion);
  if (!schemaParsed || !envSchemaParsed) {
    unsupportedSchema = true;
    reasons.push(`Invalid schemaVersion "${spec.schemaVersion}".`);
  } else if (
    schemaParsed.major !== envSchemaParsed.major ||
    schemaParsed.minor > envSchemaParsed.minor
  ) {
    unsupportedSchema = true;
    reasons.push(
      `Unsupported manifest schemaVersion ${spec.schemaVersion}; supported is ${env.schemaVersion}.`,
    );
  }

  const minCore = parseSemver(spec.minCoreVersion);
  const curCore = parseSemver(env.coreVersion);
  if (!minCore || !curCore) {
    reasons.push(`Invalid core version constraint "${spec.minCoreVersion}".`);
  } else {
    if (compareSemver(env.coreVersion, spec.minCoreVersion) < 0) {
      reasons.push(
        `Requires @devblocks/core >= ${spec.minCoreVersion} (current: ${env.coreVersion}).`,
      );
    }
    if (minCore.major !== curCore.major) {
      breakingChange = true;
      reasons.push(
        `Major version mismatch with @devblocks/core (manifest expects ${minCore.major}.x, current is ${env.coreVersion}).`,
      );
    }
  }

  if (spec.maxCoreVersion) {
    const maxCore = parseSemver(spec.maxCoreVersion);
    if (!maxCore) {
      reasons.push(`Invalid maxCoreVersion "${spec.maxCoreVersion}".`);
    } else if (compareSemver(env.coreVersion, spec.maxCoreVersion) > 0) {
      breakingChange = true;
      reasons.push(
        `Supports @devblocks/core up to ${spec.maxCoreVersion} (current: ${env.coreVersion}).`,
      );
    }
  }

  const reqRenderer = parseSemver(spec.rendererVersion);
  const curRenderer = parseSemver(env.rendererVersion);
  if (!reqRenderer || !curRenderer) {
    reasons.push(`Invalid rendererVersion "${spec.rendererVersion}".`);
  } else if (reqRenderer.major !== curRenderer.major) {
    breakingChange = true;
    reasons.push(
      `Incompatible renderer major version ${spec.rendererVersion} (current: ${env.rendererVersion}).`,
    );
  } else if (compareSemver(env.rendererVersion, spec.rendererVersion) < 0) {
    reasons.push(`Requires renderer >= ${spec.rendererVersion} (current: ${env.rendererVersion}).`);
  }

  const reqRegistry = parseSemver(spec.registryVersion);
  const curRegistry = parseSemver(env.registryVersion);
  if (!reqRegistry || !curRegistry) {
    reasons.push(`Invalid registryVersion "${spec.registryVersion}".`);
  } else if (reqRegistry.major !== curRegistry.major) {
    breakingChange = true;
    reasons.push(
      `Incompatible registry major version ${spec.registryVersion} (current: ${env.registryVersion}).`,
    );
  } else if (compareSemver(env.registryVersion, spec.registryVersion) < 0) {
    reasons.push(
      `Requires @devblocks/registry >= ${spec.registryVersion} (current: ${env.registryVersion}).`,
    );
  }

  for (const r of renderers) {
    if (!normalizeTrustedRendererId(r)) {
      reasons.push(`Untrusted or unknown renderer reference "${r}".`);
    }
  }

  return {
    compatible: reasons.length === 0,
    unsupportedSchema,
    breakingChange,
    reasons,
  };
}

export function isUpdateBreaking(installedVersion: string, candidateVersion: string): boolean {
  const cur = parseSemver(installedVersion);
  const next = parseSemver(candidateVersion);
  if (!cur || !next) return true;
  return next.major > cur.major;
}

export function hasUpdateAvailable(installedVersion: string, candidateVersion: string): boolean {
  if (!isValidSemver(installedVersion) || !isValidSemver(candidateVersion)) return false;
  return compareSemver(candidateVersion, installedVersion) > 0;
}

export function resolveArtifactStatus(opts: {
  available?: boolean | undefined;
  compatibility: CompatibilityReport;
  deprecated?: DeprecationNotice | undefined;
  installed?: LockfileEntry | undefined;
  registryVersion?: string | undefined;
}): ArtifactStatus {
  if (opts.available === false) return "unavailable";
  if (!opts.compatibility.compatible) return "incompatible";
  if (opts.deprecated?.deprecated) return "deprecated";
  if (
    opts.installed &&
    opts.registryVersion &&
    hasUpdateAvailable(opts.installed.version, opts.registryVersion)
  ) {
    return "update-available";
  }
  if (opts.installed) return "installed";
  return "available";
}
