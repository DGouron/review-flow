import type { ActiveViewGateway } from '@/frontend/modules/shellNavigation/entities/activeView.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';

export class ShowViewUseCase implements UseCase<ShellViewName, ShellViewName> {
  constructor(private readonly activeViewGateway: ActiveViewGateway) {}

  execute(view: ShellViewName): ShellViewName {
    this.activeViewGateway.write(view);
    return view;
  }
}
