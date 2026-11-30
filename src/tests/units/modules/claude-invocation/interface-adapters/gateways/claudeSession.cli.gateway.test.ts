import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, it, expect } from 'vitest';

import { parseSessionId } from '@/modules/claude-invocation/entities/claudeSession/claudeSession.schema.js';
import {
  ClaudeSessionCliGateway,
  type ClaudeProcessRunner,
  type ClaudeProcessRunResult,
} from '@/modules/claude-invocation/interface-adapters/gateways/claudeSession.cli.gateway.js';
import { computeCostUsd } from '@/modules/token-accounting/entities/modelPricing/modelPricing.js';

const FIXTURE_ROOT = fileURLToPath(new URL('../../../../../fixtures/claudeCli/', import.meta.url));

function noopRunner(): ClaudeProcessRunner {
  return async () => ({ stdout: '', stderr: '', exitCode: 0 });
}

type RecordedRun = { args: string[]; localPath: string | null; stdin: string | null };

const LINUX_SINGLE_ARGUMENT_LIMIT_BYTES = 128 * 1024;

function createRunner(scripted: ClaudeProcessRunResult[]): {
  runner: ClaudeProcessRunner;
  calls: RecordedRun[];
} {
  const calls: RecordedRun[] = [];
  let index = 0;
  const runner: ClaudeProcessRunner = async ({ args, cwd, stdin }) => {
    calls.push({ args, localPath: cwd ?? null, stdin: stdin ?? null });
    const next = scripted[index] ?? { stdout: '', stderr: '', exitCode: 0 };
    index += 1;
    return next;
  };
  return { runner, calls };
}

const baseDispatchInput = {
  prompt: '/review-front 42',
  flags: {
    model: 'claude-opus-4-7',
    mcpConfigJson: '{"x":1}',
    systemPrompt: 'system',
    allowedTools: 'Read,Bash',
    disallowedTools: 'EnterPlanMode',
    permissionMode: 'auto' as const,
    sessionName: null,
  },
  localPath: '/tmp/project',
  jobId: 'gitlab:owner/repo:42',
  jobType: 'review' as const,
};

describe('ClaudeSessionCliGateway.dispatch', () => {
  it('extracts the session id from claude --bg stdout (new "backgrounded · <id>" format)', async () => {
    const { runner, calls } = createRunner([
      {
        stdout:
          'backgrounded · 7c5dcf5d\n  claude agents             list sessions\n  claude attach 7c5dcf5d    open in this terminal',
        stderr: '',
        exitCode: 0,
      },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result.status).toBe('dispatched');
    if (result.status === 'dispatched') {
      expect(result.sessionId).toBe('7c5dcf5d');
    }
    expect(calls[0]?.args).toContain('--bg');
    expect(calls[0]?.args).not.toContain('-p');
    expect(calls[0]?.args).not.toContain('--print');
    // --permission-mode auto is used; --dangerously-skip-permissions
    // must NOT be added because it is an alias for bypassPermissions,
    // which contradicts auto and triggers the disclaimer requirement.
    expect(calls[0]?.args).not.toContain('--dangerously-skip-permissions');
  });

  it('extracts the session id when the CLI wraps it in ANSI colour codes despite piped stdout', async () => {
    const { runner } = createRunner([
      {
        stdout:
          'backgrounded · [36mb252a492[39m\n[2m claude agents list sessions[22m\n[2m claude attach b252a492 open in this terminal[22m\n[2m claude logs b252a492 show recent output[22m\n[2m claude stop b252a492 stop this session[22m',
        stderr: '',
        exitCode: 0,
      },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result.status).toBe('dispatched');
    if (result.status === 'dispatched') {
      expect(result.sessionId).toBe('b252a492');
    }
  });

  it('returns "rate-limited" when stderr matches a rate-limit pattern', async () => {
    const { runner } = createRunner([
      { stdout: '', stderr: 'HTTP 429 Too Many Requests', exitCode: 1 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result.status).toBe('rate-limited');
  });

  it('returns "rate-limited" when stdout contains a rate-limit hint even with exit code 0', async () => {
    const { runner } = createRunner([
      { stdout: 'rate limit reached, please retry later', stderr: '', exitCode: 0 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result.status).toBe('rate-limited');
  });

  it('returns "failed" when the process exits non-zero without a rate-limit hint', async () => {
    const { runner } = createRunner([{ stdout: '', stderr: 'boom', exitCode: 2 }]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result.status).toBe('failed');
    if (result.status === 'failed') {
      expect(result.rawStderr).toBe('boom');
    }
  });

  it('names the session so other sessions can address it, and leaves an unnamed one unnamed', async () => {
    const { runner, calls } = createRunner([
      { stdout: 'backgrounded · 7c5dcf5d', stderr: '', exitCode: 0 },
      { stdout: 'backgrounded · 8d6edf6e', stderr: '', exitCode: 0 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    await gateway.dispatch({
      ...baseDispatchInput,
      flags: { ...baseDispatchInput.flags, sessionName: 'Revue #42 · greffe' },
    });
    await gateway.dispatch(baseDispatchInput);

    const namedArgs = calls[0]?.args ?? [];
    expect(namedArgs[namedArgs.indexOf('--name') + 1]).toBe('Revue #42 · greffe');
    expect(namedArgs.indexOf('--name')).toBeLessThan(namedArgs.indexOf('--'));
    expect(calls[1]?.args).not.toContain('--name');
  });

  it('sends the prompt through stdin so a prompt larger than the argv limit never reaches argv', async () => {
    const largePrompt = 'x'.repeat(LINUX_SINGLE_ARGUMENT_LIMIT_BYTES * 2);
    const { runner, calls } = createRunner([
      { stdout: 'backgrounded · 7c5dcf5d', stderr: '', exitCode: 0 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    await gateway.dispatch({ ...baseDispatchInput, prompt: largePrompt });

    expect(calls[0]?.stdin).toBe(largePrompt);
    expect(calls[0]?.args).not.toContain(largePrompt);
  });

  it('passes the system prompt through a file so a large system prompt never reaches argv', async () => {
    const largeSystemPrompt = 'y'.repeat(LINUX_SINGLE_ARGUMENT_LIMIT_BYTES * 2);
    let systemPromptSeenByClaude: string | null = null;
    const runner: ClaudeProcessRunner = async ({ args }) => {
      const systemPromptPath = args[args.indexOf('--append-system-prompt-file') + 1];
      systemPromptSeenByClaude = readFileSync(systemPromptPath, 'utf-8');
      expect(args).not.toContain(largeSystemPrompt);
      return { stdout: 'backgrounded · 7c5dcf5d', stderr: '', exitCode: 0 };
    };
    const gateway = new ClaudeSessionCliGateway(runner);

    await gateway.dispatch({
      ...baseDispatchInput,
      flags: { ...baseDispatchInput.flags, systemPrompt: largeSystemPrompt },
    });

    expect(systemPromptSeenByClaude).toBe(largeSystemPrompt);
  });

  it('removes the system prompt file once claude --bg has returned', async () => {
    const { runner, calls } = createRunner([
      { stdout: 'backgrounded · 7c5dcf5d', stderr: '', exitCode: 0 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    await gateway.dispatch(baseDispatchInput);

    const args = calls[0]?.args ?? [];
    const systemPromptPath = args[args.indexOf('--append-system-prompt-file') + 1];
    expect(existsSync(systemPromptPath)).toBe(false);
  });

  it('returns "failed" instead of rejecting when the claude process cannot be spawned', async () => {
    const runner: ClaudeProcessRunner = async () => {
      throw Object.assign(new Error('spawn E2BIG'), { code: 'E2BIG' });
    };
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result).toEqual({ status: 'failed', rawStderr: 'spawn E2BIG' });
  });

  it('removes the system prompt file when the claude process cannot be spawned', async () => {
    let systemPromptPath = '';
    const runner: ClaudeProcessRunner = async ({ args }) => {
      systemPromptPath = args[args.indexOf('--append-system-prompt-file') + 1];
      throw Object.assign(new Error('spawn E2BIG'), { code: 'E2BIG' });
    };
    const gateway = new ClaudeSessionCliGateway(runner);

    await gateway.dispatch(baseDispatchInput);

    expect(systemPromptPath).not.toBe('');
    expect(existsSync(systemPromptPath)).toBe(false);
  });

  it('returns "failed" when stdout has no parseable session id', async () => {
    const { runner } = createRunner([{ stdout: 'no session here', stderr: '', exitCode: 0 }]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result.status).toBe('failed');
  });

  it('does not capture a hex sequence appearing outside the "backgrounded · <id>" prefix', async () => {
    const { runner } = createRunner([
      {
        stdout: 'Error: failed to start (code abc12345)\nLogs at /tmp/deadbeef.log',
        stderr: '',
        exitCode: 0,
      },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result.status).toBe('failed');
  });

  it('captures session id only from the dedicated "backgrounded · <id>" line', async () => {
    const { runner } = createRunner([
      {
        stdout:
          'Spawning daemon abc123\nbackgrounded · 7c5dcf5d\n  claude attach 7c5dcf5d    open in this terminal',
        stderr: '',
        exitCode: 0,
      },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.dispatch(baseDispatchInput);

    expect(result.status).toBe('dispatched');
    if (result.status === 'dispatched') {
      expect(result.sessionId).toBe('7c5dcf5d');
    }
  });
});

describe('ClaudeSessionCliGateway.stop and remove', () => {
  it('returns success when stop exits zero', async () => {
    const { runner, calls } = createRunner([{ stdout: 'stopped', stderr: '', exitCode: 0 }]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.stop('abc123' as never);

    expect(result.success).toBe(true);
    expect(calls[0]?.args).toEqual(['stop', 'abc123']);
  });

  it('returns success false with warning when stop exits non-zero', async () => {
    const { runner } = createRunner([{ stdout: '', stderr: 'unknown session', exitCode: 1 }]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const result = await gateway.stop('abc123' as never);

    expect(result.success).toBe(false);
    expect(result.warning).toContain('unknown session');
  });

  it('runs claude rm for remove', async () => {
    const { runner, calls } = createRunner([{ stdout: 'removed', stderr: '', exitCode: 0 }]);
    const gateway = new ClaudeSessionCliGateway(runner);

    await gateway.remove('abc123' as never);

    expect(calls[0]?.args).toEqual(['rm', 'abc123']);
  });
});

describe('ClaudeSessionCliGateway.listAgents', () => {
  it('parses the agents JSON array', async () => {
    const json = JSON.stringify([
      { id: 'abc', status: 'completed' },
      { id: 'def', status: 'running' },
    ]);
    const { runner } = createRunner([{ stdout: json, stderr: '', exitCode: 0 }]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const entries = await gateway.listAgents();

    expect(entries).toHaveLength(2);
    expect(entries[0]?.status).toBe('completed');
  });

  it('returns an empty array on unparseable JSON', async () => {
    const { runner } = createRunner([{ stdout: 'not json', stderr: '', exitCode: 0 }]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const entries = await gateway.listAgents();

    expect(entries).toEqual([]);
  });
});

describe('ClaudeSessionCliGateway.daemonStatus and usage', () => {
  it('reports unreachable when daemon status exits non-zero', async () => {
    const { runner } = createRunner([{ stdout: '', stderr: 'connection refused', exitCode: 1 }]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const status = await gateway.daemonStatus();

    expect(status.reachable).toBe(false);
  });

  it('reports usesApiPool true when usage output mentions API tokens', async () => {
    const { runner } = createRunner([
      { stdout: 'Subscription plan: Pro\nAPI tokens used: 12345', stderr: '', exitCode: 0 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const usage = await gateway.usage();

    expect(usage.usesApiPool).toBe(true);
  });

  it('reports usesApiPool false when usage output is purely subscription-based', async () => {
    const { runner } = createRunner([
      { stdout: 'Subscription plan: Pro', stderr: '', exitCode: 0 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const usage = await gateway.usage();

    expect(usage.usesApiPool).toBe(false);
  });

  it('reports usesApiPool false when the usage command fails (unknown CLI surface)', async () => {
    const { runner } = createRunner([
      { stdout: '', stderr: "error: unknown command 'usage'", exitCode: 1 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    const usage = await gateway.usage();

    expect(usage.usesApiPool).toBe(false);
    expect(usage.raw).toContain("unknown command 'usage'");
  });

  it('does not invoke "/usage" as a positional CLI argument', async () => {
    const { runner, calls } = createRunner([
      { stdout: 'Subscription plan: Pro', stderr: '', exitCode: 0 },
    ]);
    const gateway = new ClaudeSessionCliGateway(runner);

    await gateway.usage();

    expect(calls[0]?.args).not.toContain('/usage');
  });
});

describe('ClaudeSessionCliGateway.getSessionUsage', () => {
  it('aggregates assistant tokens, picks the last model, and computes costUsd from the pinned fixture', async () => {
    const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: FIXTURE_ROOT });

    const snapshot = await gateway.getSessionUsage(
      parseSessionId('abc12345'),
      '/tmp/project-fixture',
    );

    expect(snapshot).not.toBeNull();
    if (snapshot === null) return;
    expect(snapshot.model).toBe('claude-opus-4-7');
    expect(snapshot.durationMs).toBeNull();
    expect(snapshot.usage.inputTokens).toBe(3000);
    expect(snapshot.usage.outputTokens).toBe(550);
    expect(snapshot.usage.cacheCreationInputTokens).toBe(50);
    expect(snapshot.usage.cacheReadInputTokens).toBe(2000);
    expect(snapshot.usage.costUsd).toBe(
      computeCostUsd('claude-opus-4-7', {
        inputTokens: 3000,
        outputTokens: 550,
        cacheCreationInputTokens: 50,
        cacheReadInputTokens: 2000,
        costUsd: 0,
      }),
    );
  });

  it('returns null when the JSONL file is missing', async () => {
    const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: FIXTURE_ROOT });

    const snapshot = await gateway.getSessionUsage(
      parseSessionId('missing0'),
      '/tmp/project-fixture',
    );

    expect(snapshot).toBeNull();
  });

  it('returns null when the entire file is empty', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'rf-session-usage-'));
    const sessionDir = join(tempHome, '.claude', 'projects', '-tmp-empty');
    mkdirSync(sessionDir, { recursive: true });
    writeFileSync(join(sessionDir, 'empty001.jsonl'), '');

    try {
      const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: tempHome });
      const snapshot = await gateway.getSessionUsage(parseSessionId('empty001'), '/tmp/empty');
      expect(snapshot).toBeNull();
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
    }
  });

  it('returns null when every line is malformed JSON', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'rf-session-usage-'));
    const sessionDir = join(tempHome, '.claude', 'projects', '-tmp-bad');
    mkdirSync(sessionDir, { recursive: true });
    writeFileSync(
      join(sessionDir, 'bad00001.jsonl'),
      'not-json\n{also not json\n{"missing":"closing"\n',
    );

    try {
      const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: tempHome });
      const snapshot = await gateway.getSessionUsage(parseSessionId('bad00001'), '/tmp/bad');
      expect(snapshot).toBeNull();
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
    }
  });

  it('ignores non-assistant lines (user, system, tool_use)', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'rf-session-usage-'));
    const sessionDir = join(tempHome, '.claude', 'projects', '-tmp-mixed');
    mkdirSync(sessionDir, { recursive: true });
    const lines = [
      JSON.stringify({ type: 'user', message: { content: 'hi' } }),
      JSON.stringify({ type: 'system', message: { content: 'sysinfo' } }),
      JSON.stringify({
        type: 'assistant',
        message: {
          model: 'claude-sonnet-4-5',
          usage: {
            input_tokens: 10,
            output_tokens: 20,
            cache_creation_input_tokens: 0,
            cache_read_input_tokens: 0,
          },
        },
      }),
      JSON.stringify({ type: 'tool_use', payload: {} }),
    ];
    writeFileSync(join(sessionDir, 'mix00001.jsonl'), `${lines.join('\n')}\n`);

    try {
      const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: tempHome });
      const snapshot = await gateway.getSessionUsage(parseSessionId('mix00001'), '/tmp/mixed');
      expect(snapshot).not.toBeNull();
      if (snapshot === null) return;
      expect(snapshot.model).toBe('claude-sonnet-4-5');
      expect(snapshot.usage.inputTokens).toBe(10);
      expect(snapshot.usage.outputTokens).toBe(20);
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
    }
  });

  it('returns null when assistant lines exist but none carry a parseable usage object', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'rf-session-usage-'));
    const sessionDir = join(tempHome, '.claude', 'projects', '-tmp-no-usage');
    mkdirSync(sessionDir, { recursive: true });
    const lines = [
      JSON.stringify({ type: 'assistant', message: { model: 'claude-opus-4-7' } }),
      JSON.stringify({ type: 'assistant', message: { model: 'claude-opus-4-7', usage: null } }),
    ];
    writeFileSync(join(sessionDir, 'nou00001.jsonl'), `${lines.join('\n')}\n`);

    try {
      const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: tempHome });
      const snapshot = await gateway.getSessionUsage(parseSessionId('nou00001'), '/tmp/no-usage');
      expect(snapshot).toBeNull();
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
    }
  });
});

describe('ClaudeSessionCliGateway.getSessionUsage for a --bg session', () => {
  const assistantLine = (id: string, usage: Record<string, number>) =>
    JSON.stringify({ type: 'assistant', message: { id, model: 'claude-opus-5-5', usage } });

  function writeBackgroundSession(
    tempHome: string,
    {
      shortId,
      sessionId,
      cwd,
      transcript,
    }: { shortId: string; sessionId: string; cwd: string; transcript: string[] },
  ): void {
    const jobDir = join(tempHome, '.claude', 'jobs', shortId);
    mkdirSync(jobDir, { recursive: true });
    writeFileSync(join(jobDir, 'state.json'), JSON.stringify({ sessionId, cwd }));
    const projectDir = join(
      tempHome,
      '.claude',
      'projects',
      '-Users-me--reviewflow-worktrees-github-org-repo-12',
    );
    mkdirSync(projectDir, { recursive: true });
    writeFileSync(join(projectDir, `${sessionId}.jsonl`), `${transcript.join('\n')}\n`);
  }

  it('reads the transcript named by the job state, under the folder Claude derives from its cwd', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'rf-session-usage-'));
    writeBackgroundSession(tempHome, {
      shortId: '7f3c1a2b',
      sessionId: '7f3c1a2b-0000-4000-8000-000000000001',
      cwd: '/Users/me/.reviewflow/worktrees/github-org-repo-12',
      transcript: [
        assistantLine('msg_1', {
          input_tokens: 5,
          output_tokens: 40,
          cache_read_input_tokens: 900,
        }),
      ],
    });

    try {
      const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: tempHome });
      const snapshot = await gateway.getSessionUsage(
        parseSessionId('7f3c1a2b'),
        '/Users/me/project',
      );
      expect(snapshot?.model).toBe('claude-opus-5-5');
      expect(snapshot?.sessionId).toBe('7f3c1a2b-0000-4000-8000-000000000001');
      expect(snapshot?.usage.outputTokens).toBe(40);
      expect(snapshot?.usage.cacheReadInputTokens).toBe(900);
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
    }
  });

  it('counts an assistant message once when the transcript splits it over several lines', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'rf-session-usage-'));
    const usage = { input_tokens: 2, output_tokens: 30, cache_read_input_tokens: 1000 };
    writeBackgroundSession(tempHome, {
      shortId: '9e8d7c6b',
      sessionId: '9e8d7c6b-0000-4000-8000-000000000002',
      cwd: '/Users/me/.reviewflow/worktrees/github-org-repo-12',
      transcript: [
        assistantLine('msg_1', usage),
        assistantLine('msg_1', usage),
        assistantLine('msg_2', usage),
      ],
    });

    try {
      const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: tempHome });
      const snapshot = await gateway.getSessionUsage(
        parseSessionId('9e8d7c6b'),
        '/Users/me/project',
      );
      expect(snapshot?.turns).toBe(2);
      expect(snapshot?.usage.outputTokens).toBe(60);
      expect(snapshot?.usage.cacheReadInputTokens).toBe(2000);
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
    }
  });

  it('measures how long the session worked, from its first entry to its last answer', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'rf-session-usage-'));
    const usage = { input_tokens: 2, output_tokens: 30 };
    const answerAt = (id: string, timestamp: string) =>
      JSON.stringify({ ...JSON.parse(assistantLine(id, usage)), timestamp });
    writeBackgroundSession(tempHome, {
      shortId: '4b5c6d7e',
      sessionId: '4b5c6d7e-0000-4000-8000-000000000003',
      cwd: '/Users/me/.reviewflow/worktrees/github-org-repo-12',
      transcript: [
        JSON.stringify({ type: 'user', timestamp: '2026-11-30T09:00:00.000Z' }),
        answerAt('msg_1', '2026-11-30T09:01:00.000Z'),
        answerAt('msg_2', '2026-11-30T09:05:12.000Z'),
      ],
    });

    try {
      const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: tempHome });
      const snapshot = await gateway.getSessionUsage(
        parseSessionId('4b5c6d7e'),
        '/Users/me/project',
      );
      expect(snapshot?.durationMs).toBe(312_000);
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
    }
  });

  it('still finds the transcript of a removed session, named after its short id, in the cwd folder', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'rf-session-usage-'));
    writeBackgroundSession(tempHome, {
      shortId: 'df887045',
      sessionId: 'df887045-c93e-4180-8109-64873e3df78e',
      cwd: '/Users/me/.reviewflow/worktrees/github-org-repo-12',
      transcript: [assistantLine('msg_1', { input_tokens: 3, output_tokens: 70 })],
    });
    rmSync(join(tempHome, '.claude', 'jobs', 'df887045'), { recursive: true, force: true });

    try {
      const gateway = new ClaudeSessionCliGateway(noopRunner(), { homeDir: tempHome });
      const snapshot = await gateway.getSessionUsage(
        parseSessionId('df887045'),
        '/Users/me/.reviewflow/worktrees/github-org-repo-12',
      );
      expect(snapshot?.sessionId).toBe('df887045-c93e-4180-8109-64873e3df78e');
      expect(snapshot?.usage.outputTokens).toBe(70);
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
    }
  });
});

describe('ClaudeSessionCliGateway when the claude process cannot be spawned (#459)', () => {
  const unspawnableRunner: ClaudeProcessRunner = async () => {
    throw Object.assign(new Error('spawn E2BIG'), { code: 'E2BIG' });
  };
  const sessionId = parseSessionId('abc12345');

  it('stop reports a failed cleanup instead of rejecting', async () => {
    const gateway = new ClaudeSessionCliGateway(unspawnableRunner);

    expect(await gateway.stop(sessionId)).toEqual({ success: false, warning: 'spawn E2BIG' });
  });

  it('remove reports a failed cleanup instead of rejecting', async () => {
    const gateway = new ClaudeSessionCliGateway(unspawnableRunner);

    expect(await gateway.remove(sessionId)).toEqual({ success: false, warning: 'spawn E2BIG' });
  });

  it('listAgents reports no agent instead of rejecting', async () => {
    const gateway = new ClaudeSessionCliGateway(unspawnableRunner);

    expect(await gateway.listAgents()).toEqual([]);
  });

  it('daemonStatus reports the daemon unreachable instead of rejecting', async () => {
    const gateway = new ClaudeSessionCliGateway(unspawnableRunner);

    expect(await gateway.daemonStatus()).toEqual({ reachable: false, reason: 'spawn E2BIG' });
  });

  it('usage reports no API pool instead of rejecting', async () => {
    const gateway = new ClaudeSessionCliGateway(unspawnableRunner);

    expect(await gateway.usage()).toEqual({ usesApiPool: false, raw: 'spawn E2BIG' });
  });
});
