export type WriteSnippetResult =
  | { ok: true; writtenRelativePath: string }
  | { ok: false; reason: string };

export interface PreventiveActionFileGateway {
  writeSnippet(
    projectPath: string,
    targetRelativePath: string,
    content: string,
  ): WriteSnippetResult;
}
