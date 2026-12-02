import type { GitHubLink } from '../types';

// What the person pasted is material for the task, not the task: the ask is their own words.
const PASTED = /<pasted_content\b[^>]*>[\s\S]*?<\/pasted_content\b[^>]*>/g;

/** A prompt this short answers the running task ("ok", "go on") rather than starting one. */
const MIN_TASK_WORDS = 4;

export const askOf = (prompt: string): string =>
  prompt.replace(PASTED, ' ').replace(/\s+/g, ' ').trim();

export const isTaskOpening = (ask: string) =>
  !ask.startsWith('/') && ask.split(' ').length >= MIN_TASK_WORDS;

export const bareSkill = (skill: string) => skill.slice(skill.lastIndexOf(':') + 1);

const SDD_FILE = /docs\/(?:specs|plans|reports)\/(\d+-[a-z0-9-]+?)(?:\.plan|\.report)?\.md/g;

/** The last spec, plan or report the text names, as the slug its three files share. */
export const specSlugIn = (text: string): string | null =>
  [...text.matchAll(SDD_FILE)].at(-1)?.[1] ?? null;

export const specFiles = (slug: string) => ({
  spec: `docs/specs/${slug}.md`,
  plan: `docs/plans/${slug}.plan.md`,
  report: `docs/reports/${slug}.report.md`,
});

export const TRACKER = 'docs/feature-tracker.md';

/** The Status cell of the tracker row linking the spec: `| Feature | [slug](specs/slug.md) | Status | Date |`. */
export function trackerStatusOf(tracker: string, slug: string): string | null {
  const row = tracker.split('\n').find((line) => line.includes(`(specs/${slug}.md)`));
  const status = row?.split('|')[3]?.trim();
  return status === undefined || status === '' ? null : status;
}

// A link ends where the prose or the markdown around it resumes.
const GITHUB_LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(issues|pull)\/(\d+)(?=$|[\s)\]>#/?.,;:])/;

export function linkOf(text: string): GitHubLink | null {
  const found = GITHUB_LINK.exec(text);
  if (found === null) return null;
  const [url, kind, number] = found;
  return { url, kind: kind === 'pull' ? 'pull' : 'issue', number: Number(number) };
}
