/** Lets a builder vary the fields of an entity declared `readonly`. */
export type Mutable<Entity> = { -readonly [Field in keyof Entity]: Entity[Field] };

/**
 * Base of every test data builder: valid realistic defaults, one `withX()` per useful variation,
 * and a `build()` that returns a deep copy so two builds never share a mutable reference.
 */
export abstract class EntityBuilder<Props, Entity> {
  protected props: Props;

  constructor(defaultProps: Props) {
    this.props = structuredClone(defaultProps);
  }

  abstract build(): Entity;

  buildMany(count: number): Entity[] {
    return Array.from({ length: count }, () => this.build());
  }
}
