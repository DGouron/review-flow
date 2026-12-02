import type { Courtroom } from '@/frontend/modules/tribunal/entities/courtroom.js';
import type {
  TribunalHearing,
  TribunalRoleSnapshot,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import { roleOf } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { TribunalSnapshot } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type { HearingTextPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/hearingText.presenter.js';
import type { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';
import type {
  DossierViewModel,
  TranscriptViewModel,
  TribunalSidePanelViewModel,
} from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

export type SidePanelRequest = {
  readonly snapshot: TribunalSnapshot;
  readonly hearing: TribunalHearing;
  readonly courtroom: Courtroom;
};

const TRANSCRIPT_PORTRAIT_SIZE = 36;
const DOSSIER_PORTRAIT_SIZE = 64;
const FALLBACK_ACCENT = 'var(--accent)';

function tabClassName(isSelected: boolean): string {
  return `tribunal-side-tab${isSelected ? ' active' : ''}`;
}

/** The two tabs beside the stage: the transcript up to the cursor and the selected agent's dossier. */
export class TribunalSidePanelPresenter implements Presenter<
  SidePanelRequest,
  TribunalSidePanelViewModel
> {
  constructor(
    private readonly text: HearingTextPresenter,
    private readonly portraits: TribunalPortraitPresenter,
  ) {}

  present(request: SidePanelRequest): TribunalSidePanelViewModel {
    const { snapshot, hearing, courtroom } = request;
    const { text } = this;
    const isTranscript = snapshot.sideTab !== 'dossier';
    const selected = roleOf(hearing, snapshot.selectedRole) ?? hearing.roles[0] ?? null;
    const dossierTitle = text.translate('tribunal.side.dossier');
    return {
      transcriptTab: {
        className: tabClassName(isTranscript),
        isSelected: isTranscript,
        label: `${text.translate('tribunal.side.transcript')} (${courtroom.eventIndex}/${courtroom.eventCount})`,
      },
      dossierTab: {
        className: tabClassName(!isTranscript),
        isSelected: !isTranscript,
        label: selected ? `${dossierTitle} · ${selected.persona.displayName}` : dossierTitle,
        dotColor: selected?.persona.accentColor ?? null,
      },
      body: isTranscript
        ? { kind: 'transcript', transcript: this.transcript(hearing, courtroom) }
        : { kind: 'dossier', dossier: selected ? this.dossier(hearing, selected) : null },
    };
  }

  private transcript(hearing: TribunalHearing, courtroom: Courtroom): TranscriptViewModel {
    const { text } = this;
    if (courtroom.visibleEvents.length === 0) {
      return { kind: 'empty', text: text.translate('tribunal.side.emptyTranscript') };
    }
    const items = courtroom.visibleEvents.map((event, index) => {
      const sender = roleOf(hearing, event.sender);
      return {
        index,
        isActive: courtroom.activeEvent?.id === event.id,
        accent: sender?.persona.accentColor ?? FALLBACK_ACCENT,
        portrait: sender
          ? this.portraits.present({
              preset: sender.persona.portraitPreset,
              accentColor: sender.persona.accentColor,
              size: TRANSCRIPT_PORTRAIT_SIZE,
            })
          : null,
        sender: sender?.persona.displayName ?? event.sender,
        recipients:
          event.recipients.length > 0 ? `→ ${text.roleNames(hearing, event.recipients)}` : null,
        stamp: `${text.hearingClock(event.timestamp, hearing.startedAt)} · ${text.tag(event.tag)}`,
        quote: `« ${event.text} »`,
      };
    });
    return { kind: 'list', items: items.toReversed() };
  }

  private dossier(hearing: TribunalHearing, role: TribunalRoleSnapshot): DossierViewModel {
    const { text } = this;
    return {
      portrait: this.portraits.present({
        preset: role.persona.portraitPreset,
        accentColor: role.persona.accentColor,
        size: DOSSIER_PORTRAIT_SIZE,
      }),
      name: role.persona.displayName,
      tagline: role.persona.voiceTaglineFr,
      status: role.status,
      statusLabel: text.status(role.status),
      engine: {
        label: text.translate('tribunal.dossier.engine'),
        value: `${role.providerLabel} / ${role.modelLabel}`,
      },
      duration: {
        label: text.translate('tribunal.dossier.duration'),
        value: text.duration(role.durationMilliseconds),
      },
      tokens: {
        label: text.translate('tribunal.dossier.tokens'),
        value: `${text.compactTokens(role.totalTokens)} · $${role.costUsd.toFixed(2)}`,
      },
      tools: {
        label: text.translate('tribunal.dossier.tools'),
        value: role.persona.toolPermissions,
      },
      statementsTitle: text.translate('tribunal.dossier.statements'),
      statements: hearing.events
        .filter((event) => event.sender === role.role)
        .map((event) => ({ tagLabel: text.tag(event.tag), text: event.text })),
      noStatementsText: text.translate('tribunal.dossier.noStatements'),
    };
  }
}
