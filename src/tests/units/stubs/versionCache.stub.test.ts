import { describe, it, expect } from 'vitest';

import { VersionCheckResultBuilder } from '@/tests/builders/packageVersion.builder.js';
import { StubVersionCache } from '@/tests/stubs/versionCache.stub.js';

describe('StubVersionCache', () => {
  it('should return null when no cached value is set', () => {
    const stub = new StubVersionCache();

    expect(stub.get()).toBeNull();
  });

  it('should return the cached value when set', () => {
    const cached = new VersionCheckResultBuilder().build();
    const stub = new StubVersionCache(cached);

    expect(stub.get()).toEqual(cached);
  });

  it('should store a value via set', () => {
    const stub = new StubVersionCache();
    const value = new VersionCheckResultBuilder().withCurrentVersion('5.0.0').build();

    stub.set(value);

    expect(stub.get()).toEqual(value);
  });

  it('should report expired when configured as expired', () => {
    const stub = new StubVersionCache(null, true);

    expect(stub.isExpired()).toBe(true);
  });

  it('should report not expired when configured as not expired', () => {
    const cached = new VersionCheckResultBuilder().build();
    const stub = new StubVersionCache(cached, false);

    expect(stub.isExpired()).toBe(false);
  });

  it('should report expired by default when no cached value', () => {
    const stub = new StubVersionCache();

    expect(stub.isExpired()).toBe(true);
  });
});
