import type {
  SkillTemplateGateway,
  SkillToWrite,
} from '@/modules/setup-wizard/entities/skillTemplate/skillTemplate.gateway.js';

interface WrittenSkill extends SkillToWrite {
  projectPath: string;
}

export class StubSkillTemplateGateway implements SkillTemplateGateway {
  public skills: WrittenSkill[] = [];
  public mcpJsonWrites: string[] = [];

  writeSkill(projectPath: string, skill: SkillToWrite): void {
    this.skills.push({ projectPath, ...skill });
  }

  writeMcpJson(projectPath: string): void {
    this.mcpJsonWrites.push(projectPath);
  }
}
