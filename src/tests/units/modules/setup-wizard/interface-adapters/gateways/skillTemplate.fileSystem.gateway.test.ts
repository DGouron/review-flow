import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { SkillTemplateFileSystemGateway } from '@/modules/setup-wizard/interface-adapters/gateways/skillTemplate.fileSystem.gateway.js';

const MCP_SERVER_PATH = '/opt/reviewflow/dist/mcpServer.js';

function seedTemplate(templatesDirectory: string, relativePath: string, content: string): void {
  const path = join(templatesDirectory, relativePath, 'SKILL.md');
  mkdirSync(join(templatesDirectory, relativePath), { recursive: true });
  writeFileSync(path, content, 'utf-8');
}

describe('SkillTemplateFileSystemGateway (integration with real filesystem)', () => {
  let projectPath: string;
  let templatesDirectory: string;
  let gateway: SkillTemplateFileSystemGateway;

  beforeEach(() => {
    projectPath = mkdtempSync(join(tmpdir(), 'skill-template-'));
    templatesDirectory = mkdtempSync(join(tmpdir(), 'skill-templates-source-'));
    gateway = new SkillTemplateFileSystemGateway({
      mcpServerPath: MCP_SERVER_PATH,
      templatesDirectory,
    });
  });

  afterEach(() => {
    rmSync(projectPath, { recursive: true, force: true });
    rmSync(templatesDirectory, { recursive: true, force: true });
  });

  it('copies the chosen template in the chosen language, named after the skill', () => {
    seedTemplate(
      templatesDirectory,
      'fr/review-orchestrated',
      '---\nname: review-orchestrated\ndescription: Revue orchestrée\n---\n\n# Greffe\n',
    );

    gateway.writeSkill(projectPath, {
      skillName: 'review-code',
      template: 'review-orchestrated',
      language: 'fr',
    });

    const skillPath = join(projectPath, '.claude', 'skills', 'review-code', 'SKILL.md');
    expect(readFileSync(skillPath, 'utf-8')).toBe(
      '---\nname: review-code\ndescription: Revue orchestrée\n---\n\n# Greffe\n',
    );
  });

  it('does not overwrite an existing SKILL.md', () => {
    const skillPath = join(projectPath, '.claude', 'skills', 'review-back', 'SKILL.md');
    mkdirSync(join(projectPath, '.claude', 'skills', 'review-back'), { recursive: true });
    writeFileSync(skillPath, 'PRESERVED', 'utf-8');

    gateway.writeSkill(projectPath, {
      skillName: 'review-back',
      template: 'review-basic',
      language: 'fr',
    });

    expect(readFileSync(skillPath, 'utf-8')).toBe('PRESERVED');
  });

  it('writes the .mcp.json wiring the review-progress server to the mcp server path', () => {
    gateway.writeMcpJson(projectPath);

    const mcpPath = join(projectPath, '.mcp.json');
    expect(existsSync(mcpPath)).toBe(true);
    expect(JSON.parse(readFileSync(mcpPath, 'utf-8'))).toEqual({
      mcpServers: {
        'review-progress': {
          command: 'node',
          args: [MCP_SERVER_PATH],
        },
      },
    });
  });

  it('does not overwrite an existing .mcp.json', () => {
    const mcpPath = join(projectPath, '.mcp.json');
    writeFileSync(mcpPath, '{"keep":true}', 'utf-8');

    gateway.writeMcpJson(projectPath);

    expect(readFileSync(mcpPath, 'utf-8')).toBe('{"keep":true}');
  });
});
