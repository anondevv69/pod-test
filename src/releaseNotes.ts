/**
 * releaseNotes.ts — compile a grouped changelog from commit subjects.
 *
 * Companion to semver.ts for the §37 live smoke: given the commits
 * between two release tags, bucket them by conventional-commit type
 * and render a markdown section headed by the new version.
 */

import { parseSemver, type SemVer } from "./semver";

export interface CommitEntry {
  sha: string;
  subject: string;
}

const TYPE_SECTIONS: Array<{ type: string; title: string }> = [
  { type: "feat", title: "Features" },
  { type: "fix", title: "Bug fixes" },
  { type: "perf", title: "Performance" },
  { type: "refactor", title: "Refactoring" },
  { type: "docs", title: "Documentation" },
  { type: "test", title: "Tests" },
  { type: "chore", title: "Chores" },
];

const SUBJECT_RE = /^(\w+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/;

export interface ClassifiedCommit {
  sha: string;
  type: string;
  scope: string | null;
  breaking: boolean;
  description: string;
}

/** Classify one commit subject line; unparseable subjects land in "other". */
export function classifyCommit(entry: CommitEntry): ClassifiedCommit {
  const m = SUBJECT_RE.exec(entry.subject.trim());
  if (!m) {
    return {
      sha: entry.sha,
      type: "other",
      scope: null,
      breaking: false,
      description: entry.subject.trim(),
    };
  }
  return {
    sha: entry.sha,
    type: m[1]!.toLowerCase(),
    scope: m[2] ?? null,
    breaking: m[3] === "!",
    description: m[4]!,
  };
}

function shortSha(sha: string): string {
  return sha.slice(0, 7);
}

function renderEntry(c: ClassifiedCommit): string {
  const scope = c.scope ? `**${c.scope}:** ` : "";
  const bang = c.breaking ? "⚠ " : "";
  return `- ${bang}${scope}${c.description} (${shortSha(c.sha)})`;
}

/**
 * Render the changelog section for `tag` from the commits it contains.
 * Breaking changes are called out first, then each non-empty section
 * in TYPE_SECTIONS order, then anything unclassified.
 */
export function compileReleaseNotes(
  tag: string,
  commits: CommitEntry[],
): string {
  const version: SemVer | null = parseSemver(tag);
  const heading = version
    ? `## ${version.major}.${version.minor}.${version.patch}`
    : `## ${tag}`;
  const classified = commits.map(classifyCommit);
  const lines: string[] = [heading, ""];

  const breaking = classified.filter((c) => c.breaking);
  if (breaking.length > 0) {
    lines.push("### Breaking changes", "", ...breaking.map(renderEntry), "");
  }

  for (const section of TYPE_SECTIONS) {
    const items = classified.filter((c) => c.type === section.type);
    if (items.length === 0) continue;
    lines.push(`### ${section.title}`, "", ...items.map(renderEntry), "");
  }

  const known = new Set(TYPE_SECTIONS.map((s) => s.type));
  const other = classified.filter((c) => !known.has(c.type));
  if (other.length > 0) {
    lines.push("### Other changes", "", ...other.map(renderEntry), "");
  }

  if (classified.length === 0) {
    lines.push("_No commits in this release._", "");
  }
  return lines.join("\n");
}
