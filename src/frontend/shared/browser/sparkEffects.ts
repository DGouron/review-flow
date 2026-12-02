/** Success sparks bursting from a clicked element (legacy `spawnSparks`, SPEC-230). */
export interface SparkEffects {
  sparkFrom(element: unknown, color: string): void;
}

const SPARK_COUNT = 10;
const SPARK_MIN_DISTANCE = 20;
const SPARK_DISTANCE_RANGE = 22;
const SPARK_ANGLE_JITTER = 0.4;
const SPARK_LIFETIME_MILLISECONDS = 550;
const EDGE_MARGIN = 40;

export type SparkOffset = { readonly x: number; readonly y: number };

export function sparkOffsets(count: number, random: () => number): SparkOffset[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (Math.PI * 2 * index) / count + (random() - 0.5) * SPARK_ANGLE_JITTER;
    const distance = SPARK_MIN_DISTANCE + random() * SPARK_DISTANCE_RANGE;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
  });
}

type Bounds = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

export type SparkParticle = {
  className: string;
  readonly style: { setProperty(property: string, value: string): void };
  remove(): void;
};

/** The part of `window` / `document` the sparks rely on. */
export type SparkPage<Particle extends SparkParticle> = {
  viewportWidth(): number;
  prefersReducedMotion(): boolean;
  createParticle(): Particle;
  append(particle: Particle): void;
  after(delayMilliseconds: number, task: () => void): void;
  random(): number;
};

function boundsOf(element: unknown): Bounds | null {
  if (typeof element !== 'object' || element === null) return null;
  if (
    !('getBoundingClientRect' in element) ||
    typeof element.getBoundingClientRect !== 'function'
  ) {
    return null;
  }
  const bounds: unknown = element.getBoundingClientRect();
  if (typeof bounds !== 'object' || bounds === null) return null;
  const read = (field: string): number => {
    const value: unknown = Reflect.get(bounds, field);
    return typeof value === 'number' ? value : 0;
  };
  return { left: read('left'), top: read('top'), width: read('width'), height: read('height') };
}

export class BrowserSparkEffects<Particle extends SparkParticle> implements SparkEffects {
  constructor(private readonly page: SparkPage<Particle>) {}

  sparkFrom(element: unknown, color: string): void {
    const bounds = boundsOf(element);
    if (bounds === null || this.page.prefersReducedMotion()) return;
    const x = Math.max(
      EDGE_MARGIN,
      Math.min(this.page.viewportWidth() - EDGE_MARGIN, bounds.left + bounds.width / 2),
    );
    const y = bounds.top + bounds.height / 2;
    for (const offset of sparkOffsets(SPARK_COUNT, () => this.page.random())) {
      const particle = this.page.createParticle();
      particle.className = 'spark-particle';
      particle.style.setProperty('left', `${x}px`);
      particle.style.setProperty('top', `${y}px`);
      particle.style.setProperty('background', color);
      particle.style.setProperty('--tx', `${offset.x}px`);
      particle.style.setProperty('--ty', `${offset.y}px`);
      this.page.append(particle);
      this.page.after(SPARK_LIFETIME_MILLISECONDS, () => particle.remove());
    }
  }
}
