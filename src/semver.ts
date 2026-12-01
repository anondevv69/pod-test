/**
 * semver.ts — strict semantic-version parsing and comparison.
 *
 * Written for the Proof of Dev §37 live smoke (release-tag counting):
 * a small, dependency-free implementation of the semver.org 2.0.0
 * precedence rules, used by the release-notes compiler to order tags.
 */

export interface SemVer {
  major: number;
  minor: number;
  patch: number;
  prerelease: Array<number | string>;
  build: string[];
  raw: string;
}

const SEMVER_RE =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

/** Parse a tag name into a SemVer, or return null when it is not semver. */
export function parseSemver(tag: string): SemVer | null {
  const m = SEMVER_RE.exec(tag.trim());
  if (!m) return null;
  const pre = (m[4] ?? "")
    .split(".")
    .filter((p) => p.length > 0)
    .map((p) => (/^\d+$/.test(p) ? Number(p) : p));
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: pre,
    build: (m[5] ?? "").split(".").filter((p) => p.length > 0),
    raw: tag.trim(),
  };
}

function comparePrerelease(
  a: Array<number | string>,
  b: Array<number | string>,
): number {
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1; // a release outranks its prereleases
  if (b.length === 0) return -1;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (x === y) continue;
    if (typeof x === "number" && typeof y === "number") return x < y ? -1 : 1;
    if (typeof x === "number") return -1; // numeric < alphanumeric
    if (typeof y === "number") return 1;
    return x < y ? -1 : 1;
  }
  if (a.length === b.length) return 0;
  return a.length < b.length ? -1 : 1;
}

/** Full precedence comparison: negative when a < b, positive when a > b. */
export function compareSemver(a: SemVer, b: SemVer): number {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;
  return comparePrerelease(a.prerelease, b.prerelease);
}

/** Sort tag names by semver precedence, dropping non-semver tags. */
export function sortTags(tags: string[]): SemVer[] {
  return tags
    .map(parseSemver)
    .filter((v): v is SemVer => v !== null)
    .sort(compareSemver);
}

/** The next release version after `current` for the given bump kind. */
export function nextVersion(
  current: SemVer,
  bump: "major" | "minor" | "patch",
): string {
  if (bump === "major") return `${current.major + 1}.0.0`;
  if (bump === "minor") return `${current.major}.${current.minor + 1}.0`;
  return `${current.major}.${current.minor}.${current.patch + 1}`;
}
