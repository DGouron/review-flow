import { WindowDialogs } from '@/frontend/shared/browser/browserDialogs.js';
import type { SparkParticle } from '@/frontend/shared/browser/sparkEffects.js';
import { BrowserSparkEffects, sparkOffsets } from '@/frontend/shared/browser/sparkEffects.js';
import { markdownToHtml } from '@/frontend/shared/format/markdown.js';

class FakeParticle implements SparkParticle {
  className = '';
  removed = false;
  readonly styles = new Map<string, string>();
  readonly style = {
    setProperty: (property: string, value: string) => this.styles.set(property, value),
  };

  remove(): void {
    this.removed = true;
  }
}

function sparkPage(reducedMotion = false) {
  const appended: FakeParticle[] = [];
  const timers: (() => void)[] = [];
  const effects = new BrowserSparkEffects<FakeParticle>({
    viewportWidth: () => 1000,
    prefersReducedMotion: () => reducedMotion,
    createParticle: () => new FakeParticle(),
    append: (particle) => appended.push(particle),
    after: (_delay, task) => timers.push(task),
    random: () => 0.5,
  });
  return { effects, appended, timers };
}

const button = {
  getBoundingClientRect: () => ({ left: 980, top: 100, width: 40, height: 20 }),
};

describe('spark effects', () => {
  it('bursts ten particles from the clamped centre of the element, then removes them', () => {
    const { effects, appended, timers } = sparkPage();

    effects.sparkFrom(button, 'var(--ok)');

    expect(appended).toHaveLength(10);
    expect(appended[0].className).toBe('spark-particle');
    expect(appended[0].styles.get('left')).toBe('960px');
    expect(appended[0].styles.get('top')).toBe('110px');
    expect(appended[0].styles.get('background')).toBe('var(--ok)');
    timers.forEach((task) => task());
    expect(appended.every((particle) => particle.removed)).toBe(true);
  });

  it('stays still under reduced motion or without an element', () => {
    const reduced = sparkPage(true);
    reduced.effects.sparkFrom(button, 'red');
    const missing = sparkPage();
    missing.effects.sparkFrom(null, 'red');

    expect(reduced.appended).toHaveLength(0);
    expect(missing.appended).toHaveLength(0);
  });

  it('spreads the offsets around a circle', () => {
    const offsets = sparkOffsets(4, () => 0.5);

    expect(offsets[0].x).toBeCloseTo(31);
    expect(offsets[1].y).toBeCloseTo(31);
  });
});

describe('window dialogs', () => {
  it('forwards alert and confirm to the page', () => {
    const shown: string[] = [];
    const dialogs = new WindowDialogs({
      alert: (message) => shown.push(message),
      confirm: (message) => message === 'sure?',
    });

    dialogs.alert('done');

    expect(shown).toEqual(['done']);
    expect(dialogs.confirm('sure?')).toBe(true);
  });
});

describe('markdown', () => {
  it('escapes the text before adding the markup', () => {
    const markup = markdownToHtml(
      '# Title\n**bold** <script>\n- item\n| a | b |\n|---|---|',
    ).toString();

    expect(markup).toContain('<h1>Title</h1>');
    expect(markup).toContain('<strong>bold</strong> &lt;script&gt;');
    expect(markup).toContain('<ul><li>item</li></ul>');
    expect(markup).toContain('<table><tr><td>a</td><td>b</td></tr>');
  });
});
