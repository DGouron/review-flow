export const PORTRAIT_BODIES = [
  'greffe',
  'contradiction',
  'lot:bugs',
  'lot:architecture',
  'lot:lisibilite',
  'lot:tests',
  'arbitre',
] as const;

export type PortraitBody = (typeof PORTRAIT_BODIES)[number];

/** A neon line-art medallion: the bust of a role, stroked in a sanitized color, at a pixel size. */
export type TribunalPortraitViewModel = {
  readonly body: PortraitBody;
  readonly color: string;
  readonly size: number;
  readonly gradientId: string;
  readonly clipId: string;
};
