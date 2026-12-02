import type { ReaderPreferencesGateway } from '@/frontend/modules/stats/entities/readerPreferences.gateway.js';
import type { TextSize } from '@/frontend/modules/stats/entities/readerPreferences.js';
import type { ServerLanguageGateway } from '@/frontend/modules/stats/entities/serverLanguage.gateway.js';
import type { StatsGateway } from '@/frontend/modules/stats/entities/stats.gateway.js';
import type { StatsProject } from '@/frontend/modules/stats/entities/statsProject.js';
import type { StatsReport } from '@/frontend/modules/stats/entities/statsReport.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { StatsReportBuilder } from '@/tests/builders/frontend/statsReport.builder.js';

export class StubStatsGateway implements StatsGateway {
  projects: readonly StatsProject[] | Error = [{ name: 'storefront', path: '/repo/storefront' }];
  report: StatsReport | null | Error = new StatsReportBuilder().build();
  recalculation: Error | null = null;
  readonly requestedReports: string[] = [];
  readonly recalculatedProjects: string[] = [];

  async fetchProjects(): Promise<readonly StatsProject[]> {
    if (this.projects instanceof Error) throw this.projects;
    return this.projects;
  }

  async fetchReport(projectPath: string): Promise<StatsReport | null> {
    this.requestedReports.push(projectPath);
    if (this.report instanceof Error) throw this.report;
    return this.report;
  }

  async requestRecalculation(projectPath: string): Promise<void> {
    this.recalculatedProjects.push(projectPath);
    if (this.recalculation) throw this.recalculation;
  }
}

export class StubServerLanguageGateway implements ServerLanguageGateway {
  language: Language | null | Error = 'en';

  async fetchLanguage(): Promise<Language | null> {
    if (this.language instanceof Error) throw this.language;
    return this.language;
  }
}

export class StubReaderPreferencesGateway implements ReaderPreferencesGateway {
  storedLanguage: Language | null = null;
  textSize: TextSize = 'normal';

  readLanguage(): Language | null {
    return this.storedLanguage;
  }

  writeLanguage(language: Language): void {
    this.storedLanguage = language;
  }

  readTextSize(): TextSize {
    return this.textSize;
  }
}
