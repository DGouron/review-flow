import type { HitArea } from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import type { TribunalPortraitViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';
import type { PaintCommand } from '@/frontend/shared/canvas/paintCommand.js';

/** One frame of the courtroom canvas: what to paint (portraits by view model), and where avatars are. */
export type CourtroomFrameViewModel = {
  readonly commands: readonly PaintCommand<TribunalPortraitViewModel>[];
  readonly hitAreas: readonly HitArea[];
};
