import type {
  RawHearingDetailSource,
  RawProjectHearingSources,
  TribunalJobSourceGateway,
} from '@/modules/tribunal/entities/hearing/tribunalJobSource.gateway.js';

export class StubTribunalJobSourceGateway implements TribunalJobSourceGateway {
  private readonly projects = new Map<string, RawProjectHearingSources>();

  setProjectData(localPath: string, data: RawProjectHearingSources): void {
    this.projects.set(localPath, data);
  }

  async listProjectHearings(localPath: string): Promise<RawProjectHearingSources> {
    return (
      this.projects.get(localPath) ?? {
        reviewMode: 'single',
        providerLabel: 'Anthropic',
        defaultModel: 'sonnet-4',
        roleTimeoutMinutes: 15,
        personaOverrides: {},
        hearings: [],
      }
    );
  }

  async findHearingByJobId(jobId: string): Promise<RawHearingDetailSource | null> {
    for (const project of this.projects.values()) {
      const match = project.hearings.find((item) => item.jobId === jobId);
      if (match) {
        return {
          hearing: match,
          providerLabel: project.providerLabel,
          defaultModel: project.defaultModel,
          roleTimeoutMinutes: project.roleTimeoutMinutes,
          personaOverrides: project.personaOverrides,
        };
      }
    }
    return null;
  }
}
