import type {
  PreventiveActionFileGateway,
  WriteSnippetResult,
} from '@/modules/statistics-insights/entities/teamIntelligence/preventiveActionFile.gateway.js';

export interface WrittenSnippetRecord {
  projectPath: string;
  targetRelativePath: string;
  content: string;
}

export class StubPreventiveActionFileGateway implements PreventiveActionFileGateway {
  readonly writes: WrittenSnippetRecord[] = [];
  nextResult: WriteSnippetResult | null = null;

  writeSnippet(
    projectPath: string,
    targetRelativePath: string,
    content: string,
  ): WriteSnippetResult {
    if (this.nextResult !== null) {
      return this.nextResult;
    }
    this.writes.push({ projectPath, targetRelativePath, content });
    return { ok: true, writtenRelativePath: targetRelativePath };
  }
}
