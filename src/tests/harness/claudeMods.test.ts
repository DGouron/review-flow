import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, test } from 'vitest';
import { z } from 'zod';

const repositoryRoot = fileURLToPath(new URL('../../..', import.meta.url));
const MODS = '.claude/mods';
const MARKETPLACE = `${MODS}/.claude-plugin/marketplace.json`;
const README = `${MODS}/README.md`;
const VERSION_PIN_FILE = '.github/workflows/ci.yml';
const CLI_TIMEOUT_MILLISECONDS = 180_000;
const PROBE_TIMEOUT_MILLISECONDS = 30_000;
const FORBIDDEN_NAMES = /practicio|practivizio|asana|\bdave\b|chantier/i;

const marketplaceSchema = z.object({
  name: z.string(),
  plugins: z.array(z.object({ name: z.string(), source: z.string(), description: z.string() })),
});
const pluginManifestSchema = z.object({
  name: z.string(),
  version: z.string(),
  description: z.string(),
  types: z.string().optional(),
});
const hooksManifestSchema = z.object({ modules: z.array(z.string()).min(1) });
const validationReportSchema = z.object({
  success: z.boolean(),
  contents: z
    .array(
      z.object({
        gatingHooks: z.array(z.object({ hook: z.string(), hasCatch: z.boolean() })).optional(),
      }),
    )
    .optional(),
});

const read = (relativePath: string) => readFileSync(join(repositoryRoot, relativePath), 'utf8');
const readJson = <Shape>(relativePath: string, schema: z.ZodType<Shape>): Shape =>
  schema.parse(JSON.parse(read(relativePath)));

const marketplace = readJson(MARKETPLACE, marketplaceSchema);
const modFolders = readdirSync(join(repositoryRoot, MODS), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
  .map((entry) => entry.name)
  .toSorted();
const manifestOf = (mod: string) =>
  readJson(`${MODS}/${mod}/.claude-plugin/plugin.json`, pluginManifestSchema);

const filesUnder = (relativeFolder: string): string[] =>
  readdirSync(join(repositoryRoot, relativeFolder), { recursive: true, encoding: 'utf8' })
    .map((file) => file.split('\\').join('/'))
    .filter((file) => !file.startsWith('.claude-plugin/types/'));

const stateKeysNamedIn = (source: string) =>
  [...source.matchAll(/\{\s*plugin:\s*['"]([^'"]+)['"]\s*,\s*key:\s*['"]([^'"]+)['"]\s*\}/g)].map(
    ([, plugin, key]) => ({ plugin, key }),
  );

const pinnedVersion = /^\s*CLAUDE_CODE_VERSION:\s*['"]?(\d+\.\d+\.\d+)['"]?\s*$/m.exec(
  read(VERSION_PIN_FILE),
)?.[1];

describe('the reviewflow-mods marketplace', () => {
  test('is named reviewflow-mods', () => {
    expect(marketplace.name).toBe('reviewflow-mods');
  });

  test('lists every mod folder, and nothing else', () => {
    const listed = marketplace.plugins.map((plugin) => plugin.name).toSorted();
    expect(listed, `${MARKETPLACE} must list exactly the folders under ${MODS}`).toEqual(
      modFolders,
    );
  });

  test('points each entry at the folder of the same name', () => {
    for (const plugin of marketplace.plugins) {
      expect(plugin.source, `${plugin.name}: the source must be its own folder`).toBe(
        `./${plugin.name}`,
      );
    }
  });

  test('describes each mod in the words of its own manifest', () => {
    for (const plugin of marketplace.plugins.filter((listed) => modFolders.includes(listed.name))) {
      expect(plugin.description, `${plugin.name}: copy the plugin.json description`).toBe(
        manifestOf(plugin.name).description,
      );
    }
  });

  test('introduces each mod under a heading of its README', () => {
    const headings = read(README)
      .split('\n')
      .filter((line) => line.startsWith('#'));
    for (const mod of modFolders) {
      expect(
        headings.some((heading) => heading.includes(`\`${mod}\``)),
        `${README} has no heading naming \`${mod}\``,
      ).toBe(true);
    }
  });

  test('names no other project, tracker or persona', () => {
    const leaking = filesUnder(MODS).filter(
      (file) => /\.(tsx?|json|md)$/.test(file) && FORBIDDEN_NAMES.test(read(`${MODS}/${file}`)),
    );
    expect(leaking).toEqual([]);
  });
});

describe.each(modFolders)('the %s mod', (mod) => {
  test('names itself after its folder, with a semver version and a description', () => {
    const manifest = manifestOf(mod);
    expect(manifest.name).toBe(mod);
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.description.trim()).not.toBe('');
  });

  test('loads hooks modules that exist and export register', () => {
    const hooks = readJson(`${MODS}/${mod}/hooks/hooks.json`, hooksManifestSchema);
    for (const module of hooks.modules) {
      const path = `${MODS}/${mod}/hooks/${module}`;
      expect(existsSync(join(repositoryRoot, path)), `${path} does not exist`).toBe(true);
      expect(read(path), `${path} must export register`).toMatch(/export const register\b/);
    }
  });

  test('carries a hooks test the engine runs', () => {
    const tests = filesUnder(`${MODS}/${mod}/hooks`).filter((file) => /\.test\.tsx?$/.test(file));
    expect(tests, `${mod} has no hooks/*.test.ts for claude plugin test`).not.toEqual([]);
  });

  test('declares every state key it names in the types contract of its manifest', () => {
    const named = filesUnder(`${MODS}/${mod}/hooks`)
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .flatMap((file) => stateKeysNamedIn(read(`${MODS}/${mod}/hooks/${file}`)));
    expect(
      named.filter(({ plugin }) => plugin !== mod),
      `${mod} names another mod's state`,
    ).toEqual([]);
    if (named.length === 0) return;

    const typesPath = manifestOf(mod).types;
    expect(
      typesPath,
      `${mod} keeps state, so its plugin.json names a "types" contract`,
    ).toBeDefined();
    const contract = read(join(MODS, mod, typesPath ?? ''));
    expect(contract).toMatch(/interface PluginState\b/);
    expect(contract).toContain(`'${mod}'`);
    for (const { key } of named) {
      expect(contract, `${mod}.${key} is not declared in ${typesPath}`).toMatch(
        new RegExp(`\\b${key}\\??:`),
      );
    }
  });
});

const isolatedEnvironment = (configDirectory: string): NodeJS.ProcessEnv => {
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    CLAUDE_CONFIG_DIR: configDirectory,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    DISABLE_AUTOUPDATER: '1',
  };
  delete environment.ANTHROPIC_API_KEY;
  delete environment.CLAUDE_CODE_OAUTH_TOKEN;
  return environment;
};

const runClaude = (environment: NodeJS.ProcessEnv, timeout: number, ...args: string[]) =>
  spawnSync('claude', args, {
    cwd: repositoryRoot,
    encoding: 'utf8',
    env: environment,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout,
    killSignal: 'SIGKILL',
  });

const reasonToSkip = (environment: NodeJS.ProcessEnv): string | null => {
  const probe = runClaude(environment, PROBE_TIMEOUT_MILLISECONDS, '--version');
  if (probe.error) return `no claude CLI on PATH answered --version (${probe.error.message})`;
  const version = probe.stdout.trim().split(/\s+/)[0];
  if (version !== pinnedVersion) {
    return `claude ${version} found, but the mods are pinned to ${pinnedVersion} in ${VERSION_PIN_FILE}`;
  }
  return null;
};

const configDirectory = mkdtempSync(join(tmpdir(), 'reviewflow-mods-'));
afterAll(() => rmSync(configDirectory, { recursive: true, force: true }));
const environment = isolatedEnvironment(configDirectory);
const skipReason = reasonToSkip(environment);

const failureOf = (label: string, run: ReturnType<typeof runClaude>) =>
  `${label} failed (${run.error?.message ?? `exit ${run.status}`}):\n${run.stdout}${run.stderr}`;

const validationOf = (relativeFolder: string) => {
  const run = runClaude(
    environment,
    CLI_TIMEOUT_MILLISECONDS,
    'plugin',
    'validate',
    '--json',
    relativeFolder,
  );
  expect(run.status, failureOf(`claude plugin validate ${relativeFolder}`, run)).toBe(0);
  return validationReportSchema.parse(JSON.parse(run.stdout));
};

describe('the pinned Claude Code version', () => {
  test(`is set once, as CLAUDE_CODE_VERSION in ${VERSION_PIN_FILE}`, () => {
    expect(pinnedVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe.skipIf(skipReason !== null)(
  `the engine's own checks${skipReason === null ? '' : ` (skipped: ${skipReason})`}`,
  () => {
    test('validate the marketplace manifest', { timeout: CLI_TIMEOUT_MILLISECONDS }, () => {
      expect(validationOf(MODS).success).toBe(true);
    });

    describe.each(modFolders)('on %s', (mod) => {
      test(
        'validate it, every gating hook guarded by a .catch',
        { timeout: CLI_TIMEOUT_MILLISECONDS },
        () => {
          const report = validationOf(`${MODS}/${mod}`);
          const unguarded = (report.contents ?? [])
            .flatMap((part) => part.gatingHooks ?? [])
            .filter((gating) => !gating.hasCatch)
            .map((gating) => gating.hook);
          expect(report.success).toBe(true);
          expect(unguarded, 'a hook that can refuse must say what happens when it throws').toEqual(
            [],
          );
        },
      );

      test('run its tests', { timeout: CLI_TIMEOUT_MILLISECONDS }, () => {
        const run = runClaude(
          environment,
          CLI_TIMEOUT_MILLISECONDS,
          'plugin',
          'test',
          `${MODS}/${mod}`,
        );
        expect(run.status, failureOf(`claude plugin test ${MODS}/${mod}`, run)).toBe(0);
      });
    });
  },
);
