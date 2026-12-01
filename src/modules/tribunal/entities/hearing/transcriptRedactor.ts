import { createEgressScanner } from '@/modules/platform-integration/entities/egressScan/egressScan.scanner.js';

const REDACTION_MARKER = '[REDACTED]';
const MAX_STATEMENT_LENGTH = 600;
const ANSI_ESCAPE = String.fromCharCode(27);
const ANSI_PATTERN = new RegExp(`${ANSI_ESCAPE}\\[[0-9;]*[A-Za-z]`, 'g');
const BEARER_OR_BASIC_PATTERN = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}/gi;
const PEM_KEY_PATTERN = /-----BEGIN [A-Z0-9 ]+-----[\s\S]*?-----END [A-Z0-9 ]+-----/g;
const ENV_SECRET_PATTERN =
  /\b([A-Z][A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIALS))\s*=\s*[^\s"']+/g;

const egressScanner = createEgressScanner({
  secretShapeMode: 'redact',
  outOfScopeMode: 'allow',
  lengthMode: 'redact',
  maxBodyLength: MAX_STATEMENT_LENGTH,
  redactionMarker: REDACTION_MARKER,
  truncationMarker: '…',
});

export function redactTranscriptText(rawText: string, projectPath = ''): string {
  const withoutAnsi = rawText.replace(ANSI_PATTERN, '');
  const withoutPem = withoutAnsi.replace(PEM_KEY_PATTERN, REDACTION_MARKER);
  const withoutAuth = withoutPem.replace(BEARER_OR_BASIC_PATTERN, `Bearer ${REDACTION_MARKER}`);
  const withoutEnv = withoutAuth.replace(ENV_SECRET_PATTERN, `$1=${REDACTION_MARKER}`);
  const collapsed = withoutEnv.replace(/\s+/g, ' ').trim();
  if (collapsed.length === 0) return '';

  const scanned = egressScanner.scan({
    channel: 'postComment',
    projectPath,
    body: collapsed,
  });
  return scanned.decision === 'block' ? REDACTION_MARKER : scanned.body;
}
