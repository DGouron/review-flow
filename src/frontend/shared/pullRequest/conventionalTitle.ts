export type ConventionalTitle = {
  readonly scope: string | null;
  readonly breaking: boolean;
  readonly subject: string;
};

const CONVENTIONAL_TITLE = /^\w+(?:\(([^)]+)\))?(!)?:\s*(.+)$/;

/** `feat(api)!: add x` → scope `api`, breaking, subject `Add x`; a free-form title stays untouched. */
export function parseConventionalTitle(title: string): ConventionalTitle {
  const match = title.match(CONVENTIONAL_TITLE);
  if (!match) return { scope: null, breaking: false, subject: title };
  const subject = match[3];
  return {
    scope: match[1] ?? null,
    breaking: match[2] === '!',
    subject: subject.charAt(0).toUpperCase() + subject.slice(1),
  };
}
