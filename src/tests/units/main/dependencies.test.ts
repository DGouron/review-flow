import { describe, it, expect } from 'vitest';

import { ReviewContextProgressPresenter } from '@/modules/review-execution/interface-adapters/presenters/reviewContextProgress.presenter.js';
import { ReviewContextWatcherService } from '@/modules/review-execution/services/reviewContextWatcher.service.js';
import { ConfigBuilder } from '@/tests/builders/config.builder.js';

import { createDependencies } from '../../../main/dependencies.js';

describe('createDependencies', () => {
  it('should create all gateways from config', () => {
    const config = new ConfigBuilder().build();

    const deps = createDependencies(config);

    expect(deps.reviewRequestTrackingGateway).toBeDefined();
    expect(deps.statsGateway).toBeDefined();
    expect(deps.reviewFileGateway).toBeDefined();
    expect(deps.logger).toBeDefined();
  });

  it('should include config in dependencies', () => {
    const config = new ConfigBuilder().withServer({ port: 4000 }).build();

    const deps = createDependencies(config);

    expect(deps.config).toBe(config);
    expect(deps.config.server.port).toBe(4000);
  });

  it('should create reviewContextGateway', () => {
    const config = new ConfigBuilder().build();

    const deps = createDependencies(config);

    expect(deps.reviewContextGateway).toBeDefined();
    expect(deps.reviewContextGateway.read).toBeTypeOf('function');
    expect(deps.reviewContextGateway.exists).toBeTypeOf('function');
  });

  it('should create reviewContextWatcher with gateway injected', () => {
    const config = new ConfigBuilder().build();

    const deps = createDependencies(config);

    expect(deps.reviewContextWatcher).toBeDefined();
    expect(deps.reviewContextWatcher).toBeInstanceOf(ReviewContextWatcherService);
    expect(deps.reviewContextWatcher.isWatching).toBeTypeOf('function');
  });

  it('should create progressPresenter', () => {
    const config = new ConfigBuilder().build();

    const deps = createDependencies(config);

    expect(deps.progressPresenter).toBeDefined();
    expect(deps.progressPresenter).toBeInstanceOf(ReviewContextProgressPresenter);
    expect(deps.progressPresenter.toReviewProgress).toBeTypeOf('function');
  });
});
