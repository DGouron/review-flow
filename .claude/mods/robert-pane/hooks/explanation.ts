import type { RobertExplanation } from '../types';

export type Explanation = Omit<RobertExplanation, 'id'>;

export const HISTORY_SIZE = 8;

export const DEFAULT_SOURCE = 'explanation';
export const TITLE_MAX = 120;
export const BODY_MAX = 8_000;
export const SOURCE_PATTERN = '^[a-z0-9][a-z0-9-]{0,39}$';

const SOURCE = new RegExp(SOURCE_PATTERN);

const isFilled = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

/** The explanation the tool input carries, or why it is refused. */
export function readExplanation(input: Record<string, unknown>): Explanation | string {
  const { title, body, source = DEFAULT_SOURCE } = input;
  if (!isFilled(title, TITLE_MAX)) return `title is a non-empty string of at most ${TITLE_MAX} characters`;
  if (!isFilled(body, BODY_MAX)) return `body is non-empty markdown of at most ${BODY_MAX} characters`;
  if (typeof source !== 'string' || !SOURCE.test(source)) {
    return 'source is a lowercase tag such as implement-feature, tdd or explanation';
  }
  return { title: title.trim(), body: body.trim(), source };
}

/** Newest first, the oldest dropped past the history size. */
export function post(
  explanations: readonly RobertExplanation[],
  explanation: Explanation,
): RobertExplanation[] {
  const id = (explanations[0]?.id ?? 0) + 1;
  return [{ id, ...explanation }, ...explanations].slice(0, HISTORY_SIZE);
}
