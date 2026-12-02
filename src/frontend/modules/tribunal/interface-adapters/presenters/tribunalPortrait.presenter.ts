import type {
  PortraitBody,
  TribunalPortraitViewModel,
} from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';
import { PORTRAIT_BODIES } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

export type PortraitRequest = {
  readonly preset: string;
  readonly accentColor: string;
  readonly size: number;
};

const DEFAULT_STROKE_BY_PRESET: Readonly<Record<string, string>> = {
  greffe: '#f4a93d',
  'lot:bugs': '#f87171',
  'lot:architecture': '#38bdf8',
  'lot:lisibilite': '#34d399',
  'lot:tests': '#a3e635',
  contradiction: '#c084fc',
  arbitre: '#fde68a',
};

const FALLBACK_STROKE = '#f4a93d';
const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

function sanitizedColor(color: string, preset: string): string {
  if (HEX_COLOR.test(color.trim())) return color.trim();
  return DEFAULT_STROKE_BY_PRESET[preset] ?? FALLBACK_STROKE;
}

function bodyOf(preset: string): PortraitBody {
  return PORTRAIT_BODIES.find((body) => body === preset) ?? 'greffe';
}

/** Legacy `buildTribunalPortraitSvg` decisions: color sanitizing, body fallback, unique SVG ids. */
export class TribunalPortraitPresenter implements Presenter<
  PortraitRequest,
  TribunalPortraitViewModel
> {
  present(request: PortraitRequest): TribunalPortraitViewModel {
    const safeId = request.preset.replace(/[^a-zA-Z0-9_-]/g, '-');
    return {
      body: bodyOf(request.preset),
      color: sanitizedColor(request.accentColor, request.preset),
      size: request.size,
      gradientId: `g-${safeId}-${request.size}`,
      clipId: `cp-${safeId}-${request.size}`,
    };
  }
}
