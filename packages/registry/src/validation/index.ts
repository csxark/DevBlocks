import { themes, validateValue, type ComponentManifest, type PropValue } from "@devblocks/core";
import { normalizeTrustedRendererId, resolveTrustedRenderer } from "../built-in/index.ts";
import {
  evaluateCompatibility,
  DEFAULT_COMPATIBILITY_ENV,
  type CompatibilityEnvironment,
} from "../compatibility/index.ts";
import {
  MAX_MANIFEST_BYTES,
  MAX_REGISTRY_INDEX_BYTES,
  SHA256_REGEX,
  communityManifestSchema,
  registryIndexSchema,
} from "../schemas/index.ts";
import type {
  CommunityArtifactManifest,
  IndexValidationResult,
  ManifestValidationResult,
  RegistryIndex,
  ValidationIssueDetail,
} from "../types/index.ts";

export const MANIFEST_INTEGRITY_NOTE =
  "SHA-256 verifies content consistency against the referenced index, not publisher identity.";
export const INTEGRITY_NOTE = MANIFEST_INTEGRITY_NOTE;

// ───────────────────────── Pure-TS SHA-256 (FIPS 180-4) ─────────────────────────

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const H256_INIT = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
] as const;

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

/** Synchronous, environment-agnostic UTF-8 SHA-256 hex digest (no Node/browser globals required). */
export function sha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const h: number[] = [...H256_INIT];
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + K256[i]! + w[i]!) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0]! + a) >>> 0;
    h[1] = (h[1]! + b) >>> 0;
    h[2] = (h[2]! + c) >>> 0;
    h[3] = (h[3]! + d) >>> 0;
    h[4] = (h[4]! + e) >>> 0;
    h[5] = (h[5]! + f) >>> 0;
    h[6] = (h[6]! + g) >>> 0;
    h[7] = (h[7]! + hh) >>> 0;
  }

  return h.map((x) => x.toString(16).padStart(8, "0")).join("");
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

// ───────────────────────── URL & Network Safety ─────────────────────────

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "::"
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  // IPv6 unique local (fc00::/7) or link-local (fe80::/10)
  if (host.includes(":") && (/^(fc|fd)/i.test(host) || /^fe[89ab]/i.test(host))) {
    return true;
  }
  return false;
}

export function validateSafeHttpsUrl(
  rawUrl: string,
  label = "URL",
): { ok: true; url: URL } | { ok: false; error: string } {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return { ok: false, error: `${label} "${rawUrl}" is not a valid URL.` };
  }
  if (u.protocol !== "https:") {
    return { ok: false, error: `${label} "${rawUrl}" must use https://.` };
  }
  if (u.username || u.password) {
    return { ok: false, error: `${label} must not embed credentials.` };
  }
  if (u.port && u.port !== "443") {
    return { ok: false, error: `${label} must use standard HTTPS port 443.` };
  }
  if (u.hash) {
    return { ok: false, error: `${label} must not include a URL fragment.` };
  }
  if (isPrivateOrLoopbackHost(u.hostname)) {
    return {
      ok: false,
      error: `${label} host "${u.hostname}" is a localhost or private network address and is blocked.`,
    };
  }
  return { ok: true, url: u };
}

export function validateRegistryUrl(
  rawUrl: string,
): { ok: true; url: URL } | { ok: false; error: string } {
  const res = validateSafeHttpsUrl(rawUrl, "Registry URL");
  if (!res.ok) return res;
  if (res.url.search) {
    return {
      ok: false,
      error: "Registry URL must point to a static JSON resource without query parameters.",
    };
  }
  return res;
}

// ───────────────────────── Security Payload Scanner ─────────────────────────

const FORBIDDEN_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "script",
  "scripts",
  "jsx",
  "tsx",
  "html",
  "rawhtml",
  "svg",
  "rawsvg",
  "eval",
  "function",
  "fn",
  "code",
  "render",
  "template",
  "css",
  "styletag",
  "iframe",
  "postinstall",
  "preinstall",
  "install",
  "lifecycle",
  "dangerouslysetinnerhtml",
  "onload",
  "onclick",
  "onerror",
  "onmouseover",
]);

const DANGEROUS_PATTERNS: { regex: RegExp; label: string }[] = [
  { regex: /<\s*script\b/i, label: "embedded <script> tag" },
  { regex: /<\/\s*script\s*>/i, label: "closing </script> tag" },
  { regex: /<\s*iframe\b/i, label: "embedded <iframe> tag" },
  { regex: /<\s*svg\b/i, label: "raw <svg> tag" },
  { regex: /<\s*(object|embed|style|link|meta|form)\b/i, label: "raw HTML tag" },
  { regex: /\bjavascript\s*:/i, label: "javascript: URI" },
  { regex: /\bvbscript\s*:/i, label: "vbscript: URI" },
  {
    regex: /\bdata\s*:\s*(text\/html|image\/svg\+xml|application\/javascript)/i,
    label: "executable data: URI",
  },
  { regex: /\bon(load|error|click|mouseover|focus)\s*=/i, label: "inline event handler attribute" },
  { regex: /\bsrcdoc\s*=/i, label: "srcdoc attribute" },
  { regex: /\b(eval|new\s+Function)\s*\(/, label: "dynamic JS execution expression" },
  { regex: /\bimport\s*\(|\brequire\s*\(/, label: "dynamic module loader expression" },
  { regex: /\{\s*\(\s*\)\s*=>/, label: "inline JSX arrow expression" },
  { regex: /\b(dangerouslySetInnerHTML)\b/, label: "React raw HTML prop" },
];

export function scanSecurityPayloads(value: unknown, pathPrefix = "root"): ValidationIssueDetail[] {
  const issues: ValidationIssueDetail[] = [];

  const visit = (val: unknown, currentPath: string, depth: number) => {
    if (depth > 20) {
      issues.push({
        severity: "error",
        path: currentPath,
        code: "MAX_DEPTH",
        message: "Object nesting exceeds maximum allowed depth.",
      });
      return;
    }
    if (typeof val === "string") {
      for (const p of DANGEROUS_PATTERNS) {
        if (p.regex.test(val)) {
          issues.push({
            severity: "error",
            path: currentPath,
            code: "UNSAFE_PAYLOAD",
            message: `Disallowed ${p.label} detected in declarative string.`,
          });
        }
      }
      return;
    }
    if (Array.isArray(val)) {
      val.forEach((item, idx) => visit(item, `${currentPath}[${idx}]`, depth + 1));
      return;
    }
    if (val && typeof val === "object") {
      for (const key of Object.getOwnPropertyNames(val)) {
        if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
          issues.push({
            severity: "error",
            path: `${currentPath}.${key}`,
            code: "FORBIDDEN_EXECUTABLE_FIELD",
            message: `Forbidden executable or raw markup field "${key}".`,
          });
        }
        visit((val as Record<string, unknown>)[key], `${currentPath}.${key}`, depth + 1);
      }
    }
  };

  visit(value, pathPrefix, 0);
  return issues;
}

function hasRawPrototypeKey(jsonText: string): boolean {
  return /"(?:__proto__|constructor|prototype)"\s*:/.test(jsonText);
}

// ───────────────────────── Manifest Validation ─────────────────────────

const ALLOWED_DEPENDENCY_PACKAGES = new Set([
  "@devblocks/core",
  "@devblocks/registry",
  "@devblocks/renderer-svg",
  "@devblocks/react",
]);

function validateComponentPropsAgainstBuiltIn(
  builtIn: ComponentManifest,
  props: Record<string, PropValue>,
  pathPrefix: string,
  issues: ValidationIssueDetail[],
) {
  const propMap = new Map(builtIn.properties.map((p) => [p.key, p]));
  for (const [key, val] of Object.entries(props)) {
    const propDef = propMap.get(key);
    if (!propDef) {
      issues.push({
        severity: "error",
        path: `${pathPrefix}.${key}`,
        code: "UNKNOWN_PROPERTY",
        message: `Renderer "${builtIn.meta.slug}" has no property "${key}".`,
      });
      continue;
    }
    const propIssue = validateValue(propDef, val);
    if (propIssue && propIssue.severity === "error") {
      issues.push({
        severity: "error",
        path: `${pathPrefix}.${key}`,
        code: "INVALID_PROPERTY_VALUE",
        message: propIssue.message,
      });
    }
    if (propDef.type === "url" && typeof val === "string" && val.trim() !== "") {
      const urlCheck = validateSafeHttpsUrl(val, `Property "${key}"`);
      if (!urlCheck.ok) {
        issues.push({
          severity: "error",
          path: `${pathPrefix}.${key}`,
          code: "UNSAFE_ASSET_URL",
          message: urlCheck.error,
        });
      }
    }
  }
}

export function validateManifestObject(
  raw: unknown,
  opts?: {
    expectedSha256?: string | undefined;
    rawJsonText?: string | undefined;
    env?: CompatibilityEnvironment | undefined;
  },
): ManifestValidationResult {
  const issues: ValidationIssueDetail[] = [];

  if (opts?.rawJsonText !== undefined) {
    if (utf8ByteLength(opts.rawJsonText) > MAX_MANIFEST_BYTES) {
      issues.push({
        severity: "error",
        path: "(root)",
        code: "MAX_SIZE_EXCEEDED",
        message: `Manifest exceeds maximum size of ${MAX_MANIFEST_BYTES} bytes.`,
      });
      return { valid: false, issues };
    }
    if (hasRawPrototypeKey(opts.rawJsonText)) {
      issues.push({
        severity: "error",
        path: "(root)",
        code: "PROTOTYPE_POLLUTION",
        message: "Manifest contains forbidden prototype-related JSON keys.",
      });
      return { valid: false, issues };
    }
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    issues.push({
      severity: "error",
      path: "(root)",
      code: "INVALID_ROOT",
      message: "Manifest must be a JSON object.",
    });
    return { valid: false, issues };
  }

  issues.push(...scanSecurityPayloads(raw, "manifest"));
  if (issues.some((i) => i.severity === "error")) {
    return { valid: false, issues };
  }

  const parsed = communityManifestSchema.safeParse(raw);
  if (!parsed.success) {
    for (const zi of parsed.error.issues) {
      issues.push({
        severity: "error",
        path: zi.path.length ? zi.path.join(".") : "(root)",
        code: "SCHEMA_VALIDATION_ERROR",
        message: zi.message,
      });
    }
    return { valid: false, issues };
  }

  const manifest = parsed.data as CommunityArtifactManifest;

  if (!manifest.id.endsWith(`.${manifest.slug}`)) {
    issues.push({
      severity: "error",
      path: "id",
      code: "ID_SLUG_MISMATCH",
      message: `Artifact id "${manifest.id}" must end with ".${manifest.slug}".`,
    });
  }

  if (manifest.schemaVersion !== manifest.compatibility.schemaVersion) {
    issues.push({
      severity: "error",
      path: "compatibility.schemaVersion",
      code: "SCHEMA_VERSION_MISMATCH",
      message: "Manifest schemaVersion must match compatibility.schemaVersion.",
    });
  }

  if (manifest.author.url) {
    const u = validateSafeHttpsUrl(manifest.author.url, "author.url");
    if (!u.ok)
      issues.push({ severity: "error", path: "author.url", code: "UNSAFE_URL", message: u.error });
  }
  if (manifest.origin.sourceUrl) {
    const u = validateSafeHttpsUrl(manifest.origin.sourceUrl, "origin.sourceUrl");
    if (!u.ok)
      issues.push({
        severity: "error",
        path: "origin.sourceUrl",
        code: "UNSAFE_URL",
        message: u.error,
      });
  }

  const themeSet = new Set(themes.map((t) => t.id));
  if (!themeSet.has(manifest.defaultTheme)) {
    issues.push({
      severity: "error",
      path: "defaultTheme",
      code: "UNKNOWN_THEME",
      message: `Unknown defaultTheme "${manifest.defaultTheme}".`,
    });
  }
  if (manifest.supportedThemes !== "all") {
    for (const tid of manifest.supportedThemes) {
      if (!themeSet.has(tid)) {
        issues.push({
          severity: "error",
          path: "supportedThemes",
          code: "UNKNOWN_THEME",
          message: `Unknown supported theme "${tid}".`,
        });
      }
    }
    if (!manifest.supportedThemes.includes(manifest.defaultTheme)) {
      issues.push({
        severity: "error",
        path: "defaultTheme",
        code: "DEFAULT_THEME_NOT_SUPPORTED",
        message: `defaultTheme "${manifest.defaultTheme}" must be listed in supportedThemes.`,
      });
    }
  }

  for (const dep of manifest.dependencies) {
    if (!ALLOWED_DEPENDENCY_PACKAGES.has(dep) && !normalizeTrustedRendererId(dep)) {
      issues.push({
        severity: "error",
        path: "dependencies",
        code: "UNTRUSTED_DEPENDENCY",
        message: `Untrusted dependency "${dep}". Community manifests may only reference trusted DevBlocks packages or built-in renderers.`,
      });
    }
  }

  const referencedRenderers: string[] = [];
  if (manifest.type === "component-preset") {
    if (manifest.theme && manifest.theme !== manifest.defaultTheme) {
      issues.push({
        severity: "error",
        path: "theme",
        code: "THEME_MISMATCH",
        message: `Preset theme "${manifest.theme}" must match defaultTheme "${manifest.defaultTheme}".`,
      });
    }
    const slug = normalizeTrustedRendererId(manifest.renderer);
    const builtIn = slug ? resolveTrustedRenderer(slug) : undefined;
    if (!slug || !builtIn) {
      issues.push({
        severity: "error",
        path: "renderer",
        code: "UNTRUSTED_RENDERER",
        message: `Unknown or untrusted renderer "${manifest.renderer}".`,
      });
    } else {
      referencedRenderers.push(slug);
      validateComponentPropsAgainstBuiltIn(builtIn, manifest.props, "props", issues);
      for (const fmt of manifest.supportedExportFormats) {
        if (!builtIn.meta.targets.includes(fmt)) {
          issues.push({
            severity: "error",
            path: "supportedExportFormats",
            code: "UNSUPPORTED_FORMAT",
            message: `Renderer "${slug}" does not support export format "${fmt}".`,
          });
        }
      }
    }
  } else {
    manifest.components.forEach((item, idx) => {
      const slug = normalizeTrustedRendererId(item.renderer);
      const builtIn = slug ? resolveTrustedRenderer(slug) : undefined;
      if (!slug || !builtIn) {
        issues.push({
          severity: "error",
          path: `components[${idx}].renderer`,
          code: "UNTRUSTED_RENDERER",
          message: `Unknown or untrusted renderer "${item.renderer}".`,
        });
        return;
      }
      referencedRenderers.push(slug);
      if (item.theme && !themeSet.has(item.theme)) {
        issues.push({
          severity: "error",
          path: `components[${idx}].theme`,
          code: "UNKNOWN_THEME",
          message: `Unknown theme "${item.theme}" in composition item ${idx}.`,
        });
      }
      validateComponentPropsAgainstBuiltIn(builtIn, item.props, `components[${idx}].props`, issues);
      for (const fmt of manifest.supportedExportFormats) {
        if (!builtIn.meta.targets.includes(fmt)) {
          issues.push({
            severity: "error",
            path: "supportedExportFormats",
            code: "UNSUPPORTED_FORMAT",
            message: `Renderer "${slug}" in composition item ${idx} does not support export format "${fmt}".`,
          });
        }
      }
    });
  }

  const compat = evaluateCompatibility(
    manifest.compatibility,
    referencedRenderers,
    opts?.env ?? DEFAULT_COMPATIBILITY_ENV,
  );
  if (!compat.compatible) {
    for (const reason of compat.reasons) {
      issues.push({
        severity: "error",
        path: "compatibility",
        code: compat.unsupportedSchema ? "UNSUPPORTED_SCHEMA" : "INCOMPATIBLE_VERSION",
        message: reason,
      });
    }
  }

  const serialized = opts?.rawJsonText ?? JSON.stringify(manifest, null, 2) + "\n";
  const computedHash = sha256Hex(serialized);
  if (opts?.expectedSha256 !== undefined) {
    if (!SHA256_REGEX.test(opts.expectedSha256)) {
      issues.push({
        severity: "error",
        path: "sha256",
        code: "MALFORMED_HASH",
        message: `Expected SHA-256 "${opts.expectedSha256}" is malformed.`,
      });
    } else if (computedHash !== opts.expectedSha256) {
      issues.push({
        severity: "error",
        path: "sha256",
        code: "HASH_MISMATCH",
        message: `Manifest SHA-256 mismatch (expected ${opts.expectedSha256}, computed ${computedHash}).`,
      });
    }
  }

  const valid = issues.every((i) => i.severity !== "error");
  return { valid, ...(valid ? { manifest, sha256: computedHash } : {}), issues };
}

export function validateManifestJson(
  jsonText: string,
  opts?: { expectedSha256?: string | undefined; env?: CompatibilityEnvironment | undefined },
): ManifestValidationResult {
  if (utf8ByteLength(jsonText) > MAX_MANIFEST_BYTES) {
    return {
      valid: false,
      issues: [
        {
          severity: "error",
          path: "(root)",
          code: "MAX_SIZE_EXCEEDED",
          message: `Manifest exceeds maximum size of ${MAX_MANIFEST_BYTES} bytes.`,
        },
      ],
    };
  }
  if (hasRawPrototypeKey(jsonText)) {
    return {
      valid: false,
      issues: [
        {
          severity: "error",
          path: "(root)",
          code: "PROTOTYPE_POLLUTION",
          message: "Manifest contains forbidden prototype-related JSON keys.",
        },
      ],
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (e) {
    return {
      valid: false,
      issues: [
        {
          severity: "error",
          path: "(root)",
          code: "INVALID_JSON",
          message: `Invalid JSON: ${e instanceof Error ? e.message : String(e)}`,
        },
      ],
    };
  }
  return validateManifestObject(parsed, {
    rawJsonText: jsonText,
    expectedSha256: opts?.expectedSha256,
    env: opts?.env,
  });
}

// ───────────────────────── Registry Index Validation ─────────────────────────

export function validateRegistryIndex(
  rawOrText: unknown,
  env: CompatibilityEnvironment = DEFAULT_COMPATIBILITY_ENV,
): IndexValidationResult {
  const issues: ValidationIssueDetail[] = [];
  let rawObj: unknown = rawOrText;

  if (typeof rawOrText === "string") {
    if (utf8ByteLength(rawOrText) > MAX_REGISTRY_INDEX_BYTES) {
      return {
        valid: false,
        issues: [
          {
            severity: "error",
            path: "(root)",
            code: "MAX_SIZE_EXCEEDED",
            message: `Registry index exceeds maximum size of ${MAX_REGISTRY_INDEX_BYTES} bytes.`,
          },
        ],
      };
    }
    if (hasRawPrototypeKey(rawOrText)) {
      return {
        valid: false,
        issues: [
          {
            severity: "error",
            path: "(root)",
            code: "PROTOTYPE_POLLUTION",
            message: "Registry index contains forbidden prototype-related JSON keys.",
          },
        ],
      };
    }
    try {
      rawObj = JSON.parse(rawOrText);
    } catch (e) {
      return {
        valid: false,
        issues: [
          {
            severity: "error",
            path: "(root)",
            code: "INVALID_JSON",
            message: `Invalid registry JSON: ${e instanceof Error ? e.message : String(e)}`,
          },
        ],
      };
    }
  }

  issues.push(...scanSecurityPayloads(rawObj, "registry"));
  if (issues.some((i) => i.severity === "error")) return { valid: false, issues };

  const parsed = registryIndexSchema.safeParse(rawObj);
  if (!parsed.success) {
    for (const zi of parsed.error.issues) {
      issues.push({
        severity: "error",
        path: zi.path.length ? zi.path.join(".") : "(root)",
        code: "SCHEMA_VALIDATION_ERROR",
        message: zi.message,
      });
    }
    return { valid: false, issues };
  }

  const index = parsed.data as RegistryIndex;

  if (index.artifactCount !== index.artifacts.length) {
    issues.push({
      severity: "error",
      path: "artifactCount",
      code: "COUNT_MISMATCH",
      message: `artifactCount (${index.artifactCount}) does not match artifacts.length (${index.artifacts.length}).`,
    });
  }

  for (const [label, url] of [
    ["owner.url", index.owner.url],
    ["website", index.website],
    ["repositoryUrl", index.repositoryUrl],
  ] as const) {
    if (url) {
      const check = validateSafeHttpsUrl(url, label);
      if (!check.ok)
        issues.push({ severity: "error", path: label, code: "UNSAFE_URL", message: check.error });
    }
  }

  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenPaths = new Set<string>();
  const themeSet = new Set(themes.map((t) => t.id));

  index.artifacts.forEach((entry, idx) => {
    const prefix = `artifacts[${idx}]`;
    if (!entry.id.endsWith(`.${entry.slug}`)) {
      issues.push({
        severity: "error",
        path: `${prefix}.id`,
        code: "ID_SLUG_MISMATCH",
        message: `Artifact id "${entry.id}" must end with ".${entry.slug}".`,
      });
    }
    if (seenIds.has(entry.id)) {
      issues.push({
        severity: "error",
        path: `${prefix}.id`,
        code: "DUPLICATE_ID",
        message: `Duplicate artifact id "${entry.id}".`,
      });
    }
    seenIds.add(entry.id);

    if (seenSlugs.has(entry.slug)) {
      issues.push({
        severity: "error",
        path: `${prefix}.slug`,
        code: "DUPLICATE_SLUG",
        message: `Duplicate artifact slug "${entry.slug}".`,
      });
    }
    seenSlugs.add(entry.slug);

    if (seenPaths.has(entry.manifestPath)) {
      issues.push({
        severity: "error",
        path: `${prefix}.manifestPath`,
        code: "DUPLICATE_PATH",
        message: `Duplicate manifestPath "${entry.manifestPath}".`,
      });
    }
    seenPaths.add(entry.manifestPath);

    if (entry.author.url) {
      const check = validateSafeHttpsUrl(entry.author.url, `${prefix}.author.url`);
      if (!check.ok)
        issues.push({
          severity: "error",
          path: `${prefix}.author.url`,
          code: "UNSAFE_URL",
          message: check.error,
        });
    }

    if (!themeSet.has(entry.defaultTheme)) {
      issues.push({
        severity: "error",
        path: `${prefix}.defaultTheme`,
        code: "UNKNOWN_THEME",
        message: `Unknown defaultTheme "${entry.defaultTheme}".`,
      });
    }

    const renderers =
      entry.type === "component-preset"
        ? entry.renderer
          ? [entry.renderer]
          : []
        : (entry.renderers ?? []);
    if (renderers.length === 0) {
      issues.push({
        severity: "error",
        path: prefix,
        code: "MISSING_RENDERER",
        message: `Entry "${entry.id}" must declare ${entry.type === "component-preset" ? "renderer" : "renderers"}.`,
      });
    } else {
      for (const r of renderers) {
        if (!normalizeTrustedRendererId(r)) {
          issues.push({
            severity: "error",
            path: prefix,
            code: "UNTRUSTED_RENDERER",
            message: `Untrusted renderer "${r}" in entry "${entry.id}".`,
          });
        }
      }
    }

    const compat = evaluateCompatibility(entry.compatibility, renderers, env);
    if (!compat.compatible) {
      issues.push({
        severity: "warning",
        path: `${prefix}.compatibility`,
        code: "INCOMPATIBLE_ENTRY",
        message: `Entry "${entry.id}" is incompatible with current environment: ${compat.reasons.join(" ")}`,
      });
    }
  });

  const valid = issues.every((i) => i.severity !== "error");
  return { valid, ...(valid ? { index } : {}), issues };
}

/** Cross-validates a RegistryIndex against the raw manifest texts keyed by `manifestPath`. */
export function validateRegistryBundle(
  index: RegistryIndex,
  manifestTextsByPath: Record<string, string>,
  env: CompatibilityEnvironment = DEFAULT_COMPATIBILITY_ENV,
): ValidationIssueDetail[] {
  const issues: ValidationIssueDetail[] = [];

  for (const entry of index.artifacts) {
    const rawText = manifestTextsByPath[entry.manifestPath];
    if (rawText === undefined) {
      issues.push({
        severity: "error",
        path: entry.manifestPath,
        code: "MISSING_MANIFEST",
        message: `Missing manifest file at "${entry.manifestPath}" for "${entry.id}".`,
      });
      continue;
    }

    const res = validateManifestJson(rawText, { expectedSha256: entry.sha256, env });
    if (!res.valid || !res.manifest) {
      for (const mi of res.issues) {
        issues.push({ ...mi, path: `${entry.manifestPath}:${mi.path}` });
      }
      continue;
    }

    const m = res.manifest;
    if (
      m.id !== entry.id ||
      m.slug !== entry.slug ||
      m.version !== entry.version ||
      m.type !== entry.type
    ) {
      issues.push({
        severity: "error",
        path: entry.manifestPath,
        code: "INDEX_MANIFEST_CONFLICT",
        message: `Manifest metadata (${m.id} v${m.version} ${m.type}) does not match index entry (${entry.id} v${entry.version} ${entry.type}).`,
      });
    }
    if (m.license !== entry.license) {
      issues.push({
        severity: "error",
        path: entry.manifestPath,
        code: "INDEX_MANIFEST_CONFLICT",
        message: `Manifest license "${m.license}" does not match index license "${entry.license}".`,
      });
    }
    if (m.origin.registryId !== index.id) {
      issues.push({
        severity: "error",
        path: `${entry.manifestPath}:origin.registryId`,
        code: "ORIGIN_MISMATCH",
        message: `Manifest origin.registryId "${m.origin.registryId}" does not match registry id "${index.id}".`,
      });
    }
  }

  return issues;
}
