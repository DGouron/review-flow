import { describe, expect, it } from 'vitest';

import { PaintRecorder } from '@/frontend/shared/canvas/paintRecorder.js';
import { replayPaintCommands } from '@/frontend/shared/canvas/paintReplay.js';
import type { FakeImage } from '@/tests/stubs/frontend/recordingPaintCanvas.stub.js';
import { RecordingPaintContext } from '@/tests/stubs/frontend/recordingPaintCanvas.stub.js';

describe('paint commands', () => {
  it('replay every recorded call in order onto a 2D context', () => {
    const recorder = new PaintRecorder<string>();
    recorder.clearRect(100, 50);
    recorder.save();
    recorder.fillStyle({
      kind: 'radialGradient',
      x0: 1,
      y0: 2,
      radius0: 3,
      x1: 4,
      y1: 5,
      radius1: 6,
      stops: [{ offset: 0, color: '#000' }],
    });
    recorder.fillRect(100, 50);
    recorder.strokeStyle({
      kind: 'linearGradient',
      x0: 0,
      y0: 0,
      x1: 1,
      y1: 1,
      stops: [{ offset: 1, color: '#fff' }],
    });
    recorder.lineWidth(2);
    recorder.globalAlpha(0.5);
    recorder.shadowColor('#f00');
    recorder.shadowBlur(4);
    recorder.font('12px mono');
    recorder.lineDash([4, 6]);
    recorder.beginPath();
    recorder.polyline([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]);
    recorder.circle({ x: 5, y: 5 }, 2);
    recorder.ellipse({ x: 5, y: 5 }, 3, 1);
    recorder.roundRect(1, 2, 3, 4, 999);
    recorder.fill();
    recorder.segment({ x: 0, y: 0 }, { x: 2, y: 2 });
    recorder.fillText('Dave', 7, 8);
    recorder.drawImage('portrait', 1, 2, 3, 4);
    recorder.drawImage('missing', 1, 2, 3, 4);
    recorder.restore();
    const context = new RecordingPaintContext();

    replayPaintCommands<FakeImage, string>(context, recorder.commands, (reference) =>
      reference === 'portrait' ? { source: 'portrait.svg' } : null,
    );

    expect(context.calls).toEqual([
      ['clearRect', 0, 0, 100, 50],
      ['save'],
      ['fillStyle', { gradient: 'radial', area: [1, 2, 3, 4, 5, 6], stops: [[0, '#000']] }],
      ['fillRect', 0, 0, 100, 50],
      ['strokeStyle', { gradient: 'linear', area: [0, 0, 1, 1], stops: [[1, '#fff']] }],
      ['lineWidth', 2],
      ['globalAlpha', 0.5],
      ['shadowColor', '#f00'],
      ['shadowBlur', 4],
      ['font', '12px mono'],
      ['setLineDash', [4, 6]],
      ['beginPath'],
      ['moveTo', 0, 0],
      ['lineTo', 1, 1],
      ['arc', 5, 5, 2, 0, Math.PI * 2],
      ['ellipse', 5, 5, 3, 1, 0, 0, Math.PI * 2],
      ['roundRect', 1, 2, 3, 4, 999],
      ['fill'],
      ['beginPath'],
      ['moveTo', 0, 0],
      ['lineTo', 2, 2],
      ['stroke'],
      ['fillText', 'Dave', 7, 8],
      ['drawImage', 'portrait.svg', 1, 2, 3, 4],
      ['restore'],
    ]);
  });
});
