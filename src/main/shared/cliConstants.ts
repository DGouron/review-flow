import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = dirname(fileURLToPath(import.meta.url));

export function readVersion(): string {
  const packageJsonPath = join(currentDir, '..', '..', '..', 'package.json');
  const raw = readFileSync(packageJsonPath, 'utf-8');
  return JSON.parse(raw).version;
}

export function printHelp(): void {
  console.log(`reviewflow - Automated code review for GitLab/GitHub

Usage:
  reviewflow [command] [options]

Commands:
  setup [path]             Guided setup: dependencies, Claude sign-in, daemon, project
  init                     Interactive setup wizard (configuration only)
  start                    Start the review server (default)
  stop                     Stop the running daemon
  status                   Show server status
  logs                     Show daemon logs
  validate                 Validate configuration
  discover                 Scan and add repositories to existing config
  followup-importants      Trigger followups for pending-approval MRs with Important issues
  version                  Print the installed version
  session launch           Launch a read-only role session of an orchestrated review
  session end <id>         Stop then remove one role session
  session sweep            Remove orphan role sessions and those older than 2 hours
  session await            Wait for the role sessions of a job to finish or time out

Session launch options:
  --role <role>            greffe, lot:bugs, lot:architecture, lot:lisibilite, lot:tests,
                           contradiction or arbitre
  --brief <file>           File whose content is the role's prompt
  --job <jobId>            Running review job the role session belongs to
  --audits <name,name>     Dashboard audits the lot runs, completed once the lot has answered

Session sweep options:
  --dry-run                Print what would be removed and why, remove nothing

Session await options:
  --job <jobId>            Running review job whose role sessions to wait for
  --max-wait <seconds>     Return after this long, with the role sessions finished so far
                           Prints DONE, FAILED or TIMEOUT <role> <session id> per role session

Discover options:
  --scan-path <path>       Custom scan path (repeatable)
  --max-depth <n>          Max directory depth (default: 3)

Setup options:
  --path <dir>             Target project directory (default: current directory)
  --json                   JSON event stream on stdout, answers read from stdin
  --force                  Overwrite existing project files (backs up config.json)
  --ai                     AI-assisted fallback for ambiguous prompts
  -y, --yes                Accept suggested defaults
  --show-secrets           Print full secret values

Init options:
  -y, --yes                Accept all defaults (non-interactive)
  --skip-mcp               Skip MCP server configuration
  --show-secrets           Display full webhook secrets
  --scan-path <path>       Custom scan path (repeatable)

Start options:
  -d, --daemon             Run as background daemon
  -p, --port <port>        Server port (default: from config)
  -o, --open               Open dashboard in default browser
  --skip-dependency-check  Skip external dependency verification

Stop options:
  -f, --force              Force stop (SIGKILL instead of SIGTERM)

Status options:
  --json                   Output status as JSON

Logs options:
  -f, --follow             Follow log output (tail -f)
  -n, --lines <count>      Number of lines to show (default: 20)

Validate options:
  --fix                    Auto-fix correctable issues

Followup-importants options:
  -p, --project <path>     Scan specific project only
  -y, --yes                Skip confirmation prompt

General options:
  -v, --version            Show version
  -h, --help               Show this help
`);
}

export const DEFAULT_SCAN_PATHS = [
  join(homedir(), 'Documents'),
  join(homedir(), 'Projects'),
  join(homedir(), 'Development'),
  join(homedir(), 'dev'),
  join(homedir(), 'repos'),
];

export function getGitRemoteUrl(localPath: string): string | null {
  try {
    const result = execSync('git remote get-url origin', {
      cwd: localPath,
      encoding: 'utf-8',
      timeout: 5000,
    });
    return result.trim().replace(/\.git$/, '');
  } catch {
    return null;
  }
}
