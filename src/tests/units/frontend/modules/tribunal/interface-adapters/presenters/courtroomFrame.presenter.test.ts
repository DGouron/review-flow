import { describe, expect, it } from 'vitest';

import type { MessageArc } from '@/frontend/modules/tribunal/entities/courtroom.js';
import { defaultCamera } from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import type { TribunalRoleSnapshot } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import { CourtroomAvatarPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomAvatar.presenter.js';
import type { CourtroomFrameRequest } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomFrame.presenter.js';
import {
  CourtroomFramePresenter,
  PLATE_FONT,
} from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomFrame.presenter.js';
import { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';
import type { CourtroomFrameViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/courtroomFrame.viewModel.js';
import type { TribunalPortraitViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';
import { tribunalTranslations } from '@/frontend/modules/tribunal/tribunal.translations.js';
import type { PaintCommand } from '@/frontend/shared/canvas/paintCommand.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';

type Command = PaintCommand<TribunalPortraitViewModel>;
type WithKind<Candidate, Kind> = Candidate extends { readonly kind: infer Kinds }
  ? Kind extends Kinds
    ? Candidate
    : never
  : never;
type CommandOf<Kind extends Command['kind']> = WithKind<Command, Kind>;

function commandsOf<Kind extends Command['kind']>(
  frame: CourtroomFrameViewModel,
  kind: Kind,
): CommandOf<Kind>[] {
  return frame.commands.filter((command): command is CommandOf<Kind> => command.kind === kind);
}

const DISPATCH_ARC: MessageArc = {
  from: 'greffe',
  to: 'lot:bugs',
  color: '#f4a93d',
  tag: 'DISPATCH',
};

function frameOf(
  changes: Partial<CourtroomFrameRequest> = {},
  language: Language = 'fr',
): CourtroomFrameViewModel {
  const presenter = new CourtroomFramePresenter(
    new DictionaryTranslator(language, [tribunalTranslations]),
    new CourtroomAvatarPresenter(),
    new TribunalPortraitPresenter(),
  );
  return presenter.present({
    roles: new TribunalHearingBuilder().build().roles,
    camera: defaultCamera(),
    viewport: { width: 960, height: 520 },
    elapsedMilliseconds: 1234,
    reducedMotion: false,
    activeArcs: [DISPATCH_ARC],
    selectedRole: 'greffe',
    activeSpeakerRole: 'greffe',
    hoveredRole: null,
    portraitImageReady: () => false,
    textWidth: (text) => text.length * 7,
    ...changes,
  });
}

describe('courtroom frame', () => {
  it('clears the viewport and paints the radial backdrop first', () => {
    const [clear, backdrop, fill] = frameOf().commands;

    expect(clear).toEqual({ kind: 'clearRect', x: 0, y: 0, width: 960, height: 520 });
    expect(backdrop).toEqual({
      kind: 'fillStyle',
      style: {
        kind: 'radialGradient',
        x0: 480,
        y0: 228.8,
        radius0: 30,
        x1: 480,
        y1: 260,
        radius1: 691.1999999999999,
        stops: [
          { offset: 0, color: '#161c2e' },
          { offset: 0.58, color: '#0d1019' },
          { offset: 1, color: '#080a0f' },
        ],
      },
    });
    expect(fill).toEqual({ kind: 'fillRect', x: 0, y: 0, width: 960, height: 520 });
  });

  it('labels every role with its badge in the current language', () => {
    const french = commandsOf(frameOf(), 'fillText').map((command) => command.text);
    const english = commandsOf(frameOf({}, 'en'), 'fillText').map((command) => command.text);

    expect(french).toContain('Dave · Greffe');
    expect(french).toContain('Sentinel · Bugs & Sec');
    expect(english).toContain('Solon · Arbiter');
    expect(commandsOf(frameOf(), 'font')).toEqual([{ kind: 'font', value: PLATE_FONT }]);
  });

  it('labels a role without badge by its name alone', () => {
    const roles: TribunalRoleSnapshot[] = new TribunalHearingBuilder()
      .build()
      .roles.map((role) => ({ ...role, persona: { ...role.persona, badgeFr: '' } }));

    expect(commandsOf(frameOf({ roles }), 'fillText').map((command) => command.text)).toContain(
      'Dave',
    );
  });

  it('dashes the seven topology links and glows the active arc', () => {
    const frame = frameOf();

    expect(commandsOf(frame, 'lineDash')).toHaveLength(7);
    expect(commandsOf(frame, 'shadowBlur').map((command) => command.value)).toContain(14);
  });

  it('sends message packets and the speaker equalizer only while moving', () => {
    const moving = frameOf();
    const still = frameOf({ reducedMotion: true });

    expect(commandsOf(moving, 'shadowBlur').map((command) => command.value)).toContain(16);
    expect(commandsOf(moving, 'lineWidth').map((command) => command.value)).toContain(2.2);
    expect(commandsOf(still, 'shadowBlur').map((command) => command.value)).not.toContain(16);
    expect(commandsOf(still, 'lineWidth').map((command) => command.value)).not.toContain(2.2);
  });

  it('draws loaded portraits, and plain discs until then', () => {
    const discs = frameOf();
    const portraits = frameOf({ portraitImageReady: () => true });

    expect(commandsOf(discs, 'drawImage')).toHaveLength(0);
    expect(commandsOf(discs, 'fillStyle').map((command) => command.style)).toContain('#0f1320');
    expect(commandsOf(portraits, 'drawImage')).toHaveLength(7);
    expect(commandsOf(portraits, 'drawImage')[0].image).toMatchObject({ size: 128 });
  });

  it('dims the idle portraits that are not in focus', () => {
    const frame = frameOf({ portraitImageReady: () => true, activeSpeakerRole: null });

    expect(commandsOf(frame, 'globalAlpha').map((command) => command.value)).toContain(0.62);
  });

  it('ticks the done roles and turns timed out roles amber', () => {
    const roles = new TribunalHearingBuilder().withRoleStatus('lot:tests', 'timeout').build().roles;
    const frame = frameOf({ roles });

    expect(commandsOf(frame, 'strokeStyle').map((command) => command.style)).toContain('#34d399');
    expect(commandsOf(frame, 'fillStyle').map((command) => command.style)).toContain('#fbbf24');
  });

  it('keeps the name plates inside the viewport', () => {
    const plates = commandsOf(frameOf({ viewport: { width: 300, height: 200 } }), 'roundRect');

    for (const plate of plates) {
      expect(plate.x).toBeGreaterThanOrEqual(10);
      expect(plate.y).toBeLessThanOrEqual(200 - 25 - 28);
    }
  });

  it('answers where each avatar can be clicked', () => {
    expect(frameOf().hitAreas.map((area) => area.role)).toEqual([
      'lot:architecture',
      'lot:lisibilite',
      'lot:bugs',
      'lot:tests',
      'greffe',
      'contradiction',
      'arbitre',
    ]);
  });
});
