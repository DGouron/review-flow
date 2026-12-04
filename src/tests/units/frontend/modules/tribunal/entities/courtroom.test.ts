import { describe, expect, it } from 'vitest';

import { courtroomOf } from '@/frontend/modules/tribunal/entities/courtroom.js';
import { startPlayback } from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import { HearingEventBuilder } from '@/tests/builders/frontend/hearingEvent.builder.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';

describe('courtroom at the playback cursor', () => {
  const hearing = new TribunalHearingBuilder().build();

  it('shows the statement under the cursor, its speaker and one arc per recipient', () => {
    const courtroom = courtroomOf(hearing, { ...startPlayback(hearing), cursor: 0 });

    expect(courtroom.activeEvent?.id).toBe('evt-1');
    expect(courtroom.activeSpeaker?.role).toBe('greffe');
    expect(courtroom.activePhase).toBe('opening');
    expect(courtroom.activeArcs).toEqual([
      { from: 'greffe', to: 'lot:bugs', color: '#f4a93d', tag: 'DISPATCH' },
      { from: 'greffe', to: 'lot:architecture', color: '#f4a93d', tag: 'DISPATCH' },
      { from: 'greffe', to: 'lot:lisibilite', color: '#f4a93d', tag: 'DISPATCH' },
      { from: 'greffe', to: 'lot:tests', color: '#f4a93d', tag: 'DISPATCH' },
    ]);
  });

  it('lists the statements up to the cursor with its 1-based position', () => {
    const courtroom = courtroomOf(hearing, startPlayback(hearing));

    expect(courtroom.visibleEvents.map((event) => event.id)).toEqual(['evt-1', 'evt-2']);
    expect(courtroom.eventIndex).toBe(2);
    expect(courtroom.eventCount).toBe(2);
  });

  it('clamps a cursor beyond the statements', () => {
    expect(courtroomOf(hearing, { ...startPlayback(hearing), cursor: 9 }).eventIndex).toBe(2);
    expect(courtroomOf(hearing, { ...startPlayback(hearing), cursor: -3 }).eventIndex).toBe(1);
  });

  it('draws arcs in the clerk orange when the speaker is not on the bench', () => {
    const stranger = new TribunalHearingBuilder()
      .withEvents([new HearingEventBuilder().from('visitor').to(['greffe']).build()])
      .build();

    const courtroom = courtroomOf(stranger, startPlayback(stranger));

    expect(courtroom.activeSpeaker).toBeNull();
    expect(courtroom.activeArcs[0].color).toBe('#f4a93d');
  });

  it('keeps the playback phase without statements', () => {
    const silent = new TribunalHearingBuilder().withNoEvents().build();

    const courtroom = courtroomOf(silent, { ...startPlayback(silent), activePhase: 'verdict' });

    expect(courtroom).toMatchObject({
      activePhase: 'verdict',
      activeEvent: null,
      activeArcs: [],
      visibleEvents: [],
      eventIndex: 0,
      eventCount: 0,
    });
  });

  it('is empty, in the opening phase, without hearing', () => {
    expect(courtroomOf(null, { ...startPlayback(null), isPlaying: true, speed: 2 })).toEqual({
      activePhase: 'opening',
      activeEvent: null,
      activeSpeaker: null,
      activeArcs: [],
      visibleEvents: [],
      eventIndex: 0,
      eventCount: 0,
      isPlaying: true,
      speed: 2,
    });
  });
});
