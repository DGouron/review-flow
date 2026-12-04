import type {
  LoginNoticesViewModel,
  PlatformInstructionsViewModel,
} from '@/frontend/modules/systemHealth/interface-adapters/viewModels/systemHealth.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { ProjectPlatform } from '@/frontend/shared/shell/projectSelection.js';

/** Legacy `updateGitCliUI` instructions and the static texts of both login notices. */
export class LoginNoticesPresenter implements Presenter<
  ProjectPlatform | null,
  LoginNoticesViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(platform: ProjectPlatform | null): LoginNoticesViewModel {
    return {
      aiEngineTitle: this.translate('systemHealth.aiEngineNotice.title'),
      aiEngineInstruction: this.translate('systemHealth.aiEngineNotice.instruction'),
      aiEngineReload: this.translate('systemHealth.aiEngineNotice.reload'),
      platformTitle: this.translate(
        platform === null
          ? 'systemHealth.platformNotice.title'
          : `systemHealth.platformNotice.title.${platform}`,
      ),
      platformTitleIsGeneric: platform === null,
      platformInstructions: platform === null ? null : this.instructions(platform),
    };
  }

  private instructions(platform: ProjectPlatform): PlatformInstructionsViewModel {
    const isGitlab = platform === 'gitlab';
    const cli = isGitlab ? 'glab' : 'gh';
    return {
      installTitle: this.translate('systemHealth.platformNotice.installAndAuth', { cli }),
      installCommand: `sudo apt install ${cli}`,
      loginCommand: `${cli} auth login`,
      webhookTitle: this.translate('systemHealth.platformNotice.configureWebhook', {
        platform: isGitlab ? 'GitLab' : 'GitHub',
      }),
      webhookPath: this.translate('systemHealth.platformNotice.webhookPath'),
      webhookUrlLabel: isGitlab ? 'URL' : 'Payload URL',
      webhookUrl: `http://<your-server>:3847/webhooks/${platform}`,
      webhookDetails: isGitlab
        ? [this.translate('systemHealth.platformNotice.gitlabTrigger')]
        : [
            this.translate('systemHealth.platformNotice.githubContentType'),
            this.translate('systemHealth.platformNotice.githubEvents'),
          ],
      reload: this.translate('systemHealth.platformNotice.reload'),
    };
  }

  private translate(key: string, parameters?: Readonly<Record<string, string>>): string {
    return this.translator.translate(key, parameters);
  }
}
