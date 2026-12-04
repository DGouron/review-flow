import type { ReaderPreferencesGateway } from '@/frontend/modules/stats/entities/readerPreferences.gateway.js';
import type { TextSize } from '@/frontend/modules/stats/entities/readerPreferences.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class ReadTextSizeUseCase implements UseCase<void, TextSize> {
  constructor(private readonly readerPreferencesGateway: ReaderPreferencesGateway) {}

  execute(): TextSize {
    return this.readerPreferencesGateway.readTextSize();
  }
}
