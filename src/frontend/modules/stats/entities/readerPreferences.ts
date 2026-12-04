export const TEXT_SIZES = ['normal', 'large', 'xlarge'] as const;

export type TextSize = (typeof TEXT_SIZES)[number];

/** Any unknown or missing value reads as `normal`, like the dashboard shell. */
export function parseTextSize(value: string | null): TextSize {
  return TEXT_SIZES.find((size) => size === value) ?? 'normal';
}
