import {
  CanvasSceneRecorder,
  linearGradient,
} from '@/frontend/shared/charts/canvasSceneRecorder.js';
import { chartWidthOf, paintChart } from '@/frontend/shared/charts/chartCanvas.js';
import { RecordingChartCanvas } from '@/tests/stubs/frontend/recordingCanvas.stub.js';

function everyCommandScene(width: number) {
  const recorder = new CanvasSceneRecorder(width, 180);
  recorder.font('10px ui-monospace, SFMono-Regular, Menlo, monospace');
  recorder.textAlign('right');
  recorder.textBaseline('top');
  recorder.strokeStyle('#94a3b8');
  recorder.lineWidth(0.5);
  recorder.setLineDash([5, 4]);
  recorder.lineJoin('round');
  recorder.lineCap('round');
  recorder.fillStyle(
    linearGradient({ x: 0, y: 20 }, { x: 0, y: 150 }, [
      { offset: 0, color: 'rgba(244, 169, 61, 0.12)' },
      { offset: 1, color: 'rgba(244, 169, 61, 0)' },
    ]),
  );
  recorder.beginPath();
  recorder.moveTo({ x: 1, y: 2 });
  recorder.lineTo({ x: 3, y: 4 });
  recorder.bezierCurveTo({ x: 5, y: 6 }, { x: 7, y: 8 }, { x: 9, y: 10 });
  recorder.arcTo({ x: 11, y: 12 }, { x: 13, y: 14 }, 4);
  recorder.circle({ x: 15, y: 16 }, 3.5);
  recorder.closePath();
  recorder.fill();
  recorder.stroke();
  recorder.fillStyle('#f3f4f6');
  recorder.fillText('A', { x: 29, y: 23 });
  return recorder.scene();
}

describe('chartWidthOf', () => {
  it('takes the card width minus its padding', () => {
    expect(chartWidthOf(new RecordingChartCanvas(504))).toBe(480);
  });

  it('falls back to 460 px when the card width is unknown', () => {
    expect(chartWidthOf(new RecordingChartCanvas(null))).toBe(460);
    expect(chartWidthOf(new RecordingChartCanvas(0))).toBe(460);
  });
});

describe('paintChart', () => {
  it('sizes the canvas for the device pixel ratio before drawing', () => {
    const canvas = new RecordingChartCanvas(504);

    paintChart(canvas, 2, everyCommandScene);

    expect(canvas.width).toBe(960);
    expect(canvas.height).toBe(360);
    expect(canvas.style).toEqual({ width: '480px', height: '180px' });
    expect(canvas.context.calls[0]).toEqual(['scale', 2, 2]);
  });

  it('replays every recorded command on the canvas context, in order', () => {
    const canvas = new RecordingChartCanvas(504);

    paintChart(canvas, 1, everyCommandScene);

    expect(canvas.context.calls.slice(1)).toEqual([
      ['font', '10px ui-monospace, SFMono-Regular, Menlo, monospace'],
      ['textAlign', 'right'],
      ['textBaseline', 'top'],
      ['strokeStyle', '#94a3b8'],
      ['lineWidth', 0.5],
      ['setLineDash', [5, 4]],
      ['lineJoin', 'round'],
      ['lineCap', 'round'],
      [
        'fillStyle',
        {
          gradient: [0, 20, 0, 150],
          stops: [
            [0, 'rgba(244, 169, 61, 0.12)'],
            [1, 'rgba(244, 169, 61, 0)'],
          ],
        },
      ],
      ['beginPath'],
      ['moveTo', 1, 2],
      ['lineTo', 3, 4],
      ['bezierCurveTo', 5, 6, 7, 8, 9, 10],
      ['arcTo', 11, 12, 13, 14, 4],
      ['arc', 15, 16, 3.5, 0, Math.PI * 2],
      ['closePath'],
      ['fill'],
      ['stroke'],
      ['fillStyle', '#f3f4f6'],
      ['fillText', 'A', 29, 23],
    ]);
  });

  it('draws nothing when the canvas has no 2D context', () => {
    const canvas = new RecordingChartCanvas(504, false);

    paintChart(canvas, 1, everyCommandScene);

    expect(canvas.width).toBe(300);
    expect(canvas.context.calls).toEqual([]);
  });
});
