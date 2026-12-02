import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

import type {
  SkillTemplateGateway,
  SkillToWrite,
} from '@/modules/setup-wizard/entities/skillTemplate/skillTemplate.gateway.js';

interface SkillTemplateFileSystemGatewayDependencies {
  mcpServerPath: string;
  templatesDirectory: string;
}

const FRONTMATTER_NAME_LINE = /^name: .*$/m;

export class SkillTemplateFileSystemGateway implements SkillTemplateGateway {
  constructor(private readonly deps: SkillTemplateFileSystemGatewayDependencies) {}

  writeSkill(projectPath: string, skill: SkillToWrite): void {
    const path = join(projectPath, '.claude', 'skills', skill.skillName, 'SKILL.md');
    if (existsSync(path)) return;
    const templatePath = join(
      this.deps.templatesDirectory,
      skill.language,
      skill.template,
      'SKILL.md',
    );
    const template = readFileSync(templatePath, 'utf-8');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(
      path,
      template.replace(FRONTMATTER_NAME_LINE, `name: ${skill.skillName}`),
      'utf-8',
    );
  }

  writeMcpJson(projectPath: string): void {
    const path = join(projectPath, '.mcp.json');
    if (existsSync(path)) return;
    const content = {
      mcpServers: {
        'review-progress': {
          command: 'node',
          args: [this.deps.mcpServerPath],
        },
      },
    };
    writeFileSync(path, JSON.stringify(content, null, 2), 'utf-8');
  }
}
