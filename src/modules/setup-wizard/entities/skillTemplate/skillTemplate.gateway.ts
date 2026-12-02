import type { Language } from '@/modules/setup-wizard/entities/projectContext/projectContext.schema.js';

export type SkillTemplateName =
  | 'review-basic'
  | 'review-with-agents'
  | 'review-orchestrated'
  | 'followup-basic';

export interface SkillToWrite {
  skillName: string;
  template: SkillTemplateName;
  language: Language;
}

export interface SkillTemplateGateway {
  writeSkill(projectPath: string, skill: SkillToWrite): void;
  writeMcpJson(projectPath: string): void;
}
