export type PaintGradientStop = { readonly offset: number; readonly color: string };

export type PaintStyle =
  | string
  | {
      readonly kind: 'linearGradient';
      readonly x0: number;
      readonly y0: number;
      readonly x1: number;
      readonly y1: number;
      readonly stops: readonly PaintGradientStop[];
    }
  | {
      readonly kind: 'radialGradient';
      readonly x0: number;
      readonly y0: number;
      readonly radius0: number;
      readonly x1: number;
      readonly y1: number;
      readonly radius1: number;
      readonly stops: readonly PaintGradientStop[];
    };

/**
 * One 2D context call recorded as data, so an animated scene is computed and tested without a canvas.
 * `ImageReference` names an image the replay resolves (e.g. a portrait view model).
 */
export type PaintCommand<ImageReference> =
  | { readonly kind: 'save' }
  | { readonly kind: 'restore' }
  | {
      readonly kind: 'clearRect' | 'fillRect';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    }
  | { readonly kind: 'fillStyle' | 'strokeStyle'; readonly style: PaintStyle }
  | { readonly kind: 'lineWidth' | 'globalAlpha' | 'shadowBlur'; readonly value: number }
  | { readonly kind: 'shadowColor' | 'font'; readonly value: string }
  | { readonly kind: 'lineDash'; readonly segments: readonly number[] }
  | { readonly kind: 'beginPath' | 'fill' | 'stroke' }
  | { readonly kind: 'moveTo' | 'lineTo'; readonly x: number; readonly y: number }
  | {
      readonly kind: 'arc';
      readonly x: number;
      readonly y: number;
      readonly radius: number;
      readonly startAngle: number;
      readonly endAngle: number;
    }
  | {
      readonly kind: 'ellipse';
      readonly x: number;
      readonly y: number;
      readonly radiusX: number;
      readonly radiusY: number;
      readonly startAngle: number;
      readonly endAngle: number;
    }
  | {
      readonly kind: 'roundRect';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly radius: number;
    }
  | { readonly kind: 'fillText'; readonly text: string; readonly x: number; readonly y: number }
  | {
      readonly kind: 'drawImage';
      readonly image: ImageReference;
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    };
