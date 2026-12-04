export const TEXT_SIZES = ['normal', 'large', 'xlarge'] as const;

export type TextSize = (typeof TEXT_SIZES)[number];

const TEXT_SIZE_PERCENT: Readonly<Record<TextSize, number>> = {
  normal: 100,
  large: 115,
  xlarge: 130,
};

export function parseTextSize(value: string | null): TextSize {
  return value === 'large' || value === 'xlarge' ? value : 'normal';
}

export function nextTextSize(current: TextSize): TextSize {
  return TEXT_SIZES[(TEXT_SIZES.indexOf(current) + 1) % TEXT_SIZES.length];
}

export function textSizePercent(size: TextSize): number {
  return TEXT_SIZE_PERCENT[size];
}
