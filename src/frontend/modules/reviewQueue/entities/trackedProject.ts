import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import { DEFAULT_TARGET_GRADE, parseQualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import type {
  ProjectPlatform,
  ProjectSelection,
} from '@/frontend/shared/shell/projectSelection.js';

/** What a project selection change means for the queue. */
export type ProjectChange = 'overview' | 'chosen' | 'opened' | 'saved' | 'unchanged';

/**
 * The project the queue shows data of (legacy `currentProjectPath`, `activePlatform`,
 * `currentProjectConfig.qualityThreshold`): set once its config loaded, kept while another
 * project loads or fails to load, cleared on the overview.
 */
export class TrackedProject {
  private projectPath: string | null = null;
  private projectPlatform: ProjectPlatform | null = null;
  private qualityThreshold: QualityGrade = DEFAULT_TARGET_GRADE;
  private overview = true;

  path(): string | null {
    return this.projectPath;
  }

  platform(): ProjectPlatform | null {
    return this.projectPlatform;
  }

  targetGrade(): QualityGrade {
    return this.qualityThreshold;
  }

  /** The overview tab is active (legacy `activeTabId === 'overview'`). */
  isOverview(): boolean {
    return this.overview;
  }

  follow(selection: ProjectSelection): ProjectChange {
    if (selection.kind === 'overview') {
      this.overview = true;
      this.projectPath = null;
      this.projectPlatform = null;
      return 'overview';
    }
    this.overview = false;
    if (selection.status === 'loading') return 'chosen';
    if (selection.status === 'failed') return 'unchanged';
    this.projectPlatform = selection.config.platform;
    this.qualityThreshold =
      parseQualityGrade(selection.config.qualityThreshold) ?? DEFAULT_TARGET_GRADE;
    if (selection.origin === 'saved') return 'saved';
    this.projectPath = selection.path;
    return 'opened';
  }
}
