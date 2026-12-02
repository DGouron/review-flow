import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type Sample = { name: string; tags: string[] };

class SampleBuilder extends EntityBuilder<Sample, Sample> {
  constructor() {
    super({ name: 'default', tags: ['initial'] });
  }

  withName(name: string): this {
    this.props.name = name;
    return this;
  }

  withTags(tags: string[]): this {
    this.props.tags = [...tags];
    return this;
  }

  build(): Sample {
    return structuredClone(this.props);
  }
}

describe('EntityBuilder', () => {
  it('builds the defaults when no variation is applied', () => {
    expect(new SampleBuilder().build()).toEqual({ name: 'default', tags: ['initial'] });
  });

  it('applies chained variations', () => {
    expect(new SampleBuilder().withName('custom').withTags(['a', 'b']).build()).toEqual({
      name: 'custom',
      tags: ['a', 'b'],
    });
  });

  it('never shares a mutable reference between two builds', () => {
    const builder = new SampleBuilder();
    const first = builder.build();
    first.tags.push('mutated');

    expect(builder.build().tags).toEqual(['initial']);
  });

  it('never mutates the default props passed to the constructor', () => {
    const defaults: Sample = { name: 'shared', tags: ['x'] };
    class SharedDefaultsBuilder extends EntityBuilder<Sample, Sample> {
      constructor() {
        super(defaults);
      }
      build(): Sample {
        return structuredClone(this.props);
      }
    }

    const builder = new SharedDefaultsBuilder();
    builder.build();
    Reflect.get(builder, 'props').tags.push('mutated');

    expect(defaults.tags).toEqual(['x']);
  });

  it('builds as many independent entities as requested', () => {
    const many = new SampleBuilder().withName('batch').buildMany(3);

    expect(many).toHaveLength(3);
    expect(many.every((sample) => sample.name === 'batch')).toBe(true);
    expect(many[0]).not.toBe(many[1]);
  });
});
