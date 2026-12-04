export type GradientStop = { readonly offset: number; readonly color: string };

export type LinearGradientPaint = {
  readonly kind: 'linearGradient';
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly stops: readonly GradientStop[];
};

export type CanvasPaint = string | LinearGradientPaint;

export type CanvasTextAlignment = 'left' | 'right' | 'center' | 'start' | 'end';
export type CanvasTextBaselinePosition = 'top' | 'middle' | 'bottom' | 'alphabetic';
export type CanvasLineJoinStyle = 'round' | 'bevel' | 'miter';
export type CanvasLineCapStyle = 'round' | 'butt' | 'square';

/** One canvas 2D call, recorded as data so chart geometry is computed and tested without a canvas. */
export type CanvasCommand =
  | { readonly kind: 'fillStyle'; readonly paint: CanvasPaint }
  | { readonly kind: 'strokeStyle'; readonly color: string }
  | { readonly kind: 'lineWidth'; readonly width: number }
  | { readonly kind: 'lineDash'; readonly segments: readonly number[] }
  | { readonly kind: 'lineJoin'; readonly join: CanvasLineJoinStyle }
  | { readonly kind: 'lineCap'; readonly cap: CanvasLineCapStyle }
  | { readonly kind: 'font'; readonly font: string }
  | { readonly kind: 'textAlign'; readonly align: CanvasTextAlignment }
  | { readonly kind: 'textBaseline'; readonly baseline: CanvasTextBaselinePosition }
  | { readonly kind: 'beginPath' }
  | { readonly kind: 'closePath' }
  | { readonly kind: 'moveTo'; readonly x: number; readonly y: number }
  | { readonly kind: 'lineTo'; readonly x: number; readonly y: number }
  | {
      readonly kind: 'bezierCurveTo';
      readonly control1X: number;
      readonly control1Y: number;
      readonly control2X: number;
      readonly control2Y: number;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly kind: 'arc';
      readonly x: number;
      readonly y: number;
      readonly radius: number;
      readonly startAngle: number;
      readonly endAngle: number;
    }
  | {
      readonly kind: 'arcTo';
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
      readonly radius: number;
    }
  | { readonly kind: 'fill' }
  | { readonly kind: 'stroke' }
  | { readonly kind: 'save' }
  | { readonly kind: 'restore' }
  | { readonly kind: 'clip' }
  | {
      readonly kind: 'roundRect';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly radius: number;
    }
  | {
      readonly kind: 'fillRect';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    }
  | { readonly kind: 'fillText'; readonly text: string; readonly x: number; readonly y: number };

/** A chart drawn at a given CSS size. */
export type CanvasScene = {
  readonly width: number;
  readonly height: number;
  readonly commands: readonly CanvasCommand[];
};
