import type { ShellPreferencesGateway } from '@/frontend/modules/shellChrome/entities/shellPreferences.gateway.js';
import type { TextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';
import { nextTextSize } from '@/frontend/modules/shellChrome/entities/textSize.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export class CycleTextSizeUseCase implements UseCase<void, TextSize> {
  constructor(private readonly shellPreferencesGateway: ShellPreferencesGateway) {}

  execute(): TextSize {
    const next = nextTextSize(this.shellPreferencesGateway.readTextSize());
    this.shellPreferencesGateway.writeTextSize(next);
    return next;
  }
}
