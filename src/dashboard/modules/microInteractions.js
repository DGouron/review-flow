/**
 * Dashboard module — tactile feedback borrowed from the interactive mockup:
 * click ripples on buttons, success sparks and badge pops. Pure geometry is
 * isolated in `sparkOffsets`; the DOM helpers stay humble.
 */

const SPARK_MIN_DISTANCE = 20;
const SPARK_DISTANCE_RANGE = 22;
const SPARK_ANGLE_JITTER = 0.4;
const SPARK_LIFETIME_MS = 550;
const RIPPLE_LIFETIME_MS = 450;

/**
 * @param {number} count
 * @param {() => number} [random]
 * @returns {Array<{ x: number, y: number }>}
 */
export function sparkOffsets(count, random = Math.random) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (Math.PI * 2 * index) / count + (random() - 0.5) * SPARK_ANGLE_JITTER;
    const distance = SPARK_MIN_DISTANCE + random() * SPARK_DISTANCE_RANGE;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
  });
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * @param {number} x
 * @param {number} y
 * @param {string} color
 * @param {number} [count]
 */
export function spawnSparks(x, y, color, count = 10) {
  if (prefersReducedMotion()) return;
  const clampedX = Math.max(40, Math.min(window.innerWidth - 40, x));
  for (const offset of sparkOffsets(count)) {
    const spark = document.createElement('span');
    spark.className = 'spark-particle';
    spark.style.left = `${clampedX}px`;
    spark.style.top = `${y}px`;
    spark.style.background = color;
    spark.style.setProperty('--tx', `${offset.x}px`);
    spark.style.setProperty('--ty', `${offset.y}px`);
    document.body.appendChild(spark);
    setTimeout(() => spark.remove(), SPARK_LIFETIME_MS);
  }
}

/** @param {Element | null} element */
export function pulseElement(element) {
  if (!element) return;
  element.classList.remove('is-badge-pop');
  void element.getBoundingClientRect();
  element.classList.add('is-badge-pop');
}

/** @param {Document} root */
export function attachButtonRipples(root) {
  root.addEventListener('pointerdown', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button || button.disabled || prefersReducedMotion()) return;
    const bounds = button.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ripple-dot';
    ripple.style.left = `${event.clientX - bounds.left}px`;
    ripple.style.top = `${event.clientY - bounds.top}px`;
    button.appendChild(ripple);
    setTimeout(() => ripple.remove(), RIPPLE_LIFETIME_MS);
  });
}
