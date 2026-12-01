/**
 * Dashboard module — review queue by actor (SPEC-230).
 *
 * Pure: sorts tracked merge requests and running jobs into the lane of whoever
 * must act next — you approve, the author fixes, Claude reviews — and sets apart
 * the ones idle for more than a month.
 */

import { latestOutcomeOf } from './quality.js';
import { compareBySlaUrgency, evaluateRowSla, normalizeReviewSlaConfig } from './reviewSla.js';
import { DEFAULT_QUEUE_DENSITY, normalizeQueueDensity } from './shellPreferences.js';

export const DORMANT_AFTER_DAYS = 30;
export const DORMANT_CONCENTRATION_THRESHOLD = 5;
export const QUEUE_LANES = [
  'approve',
  'fix',
  'pending',
  'oversized',
  'review',
  'dormant',
  'parked',
];
export const QUEUE_SORT_OPTIONS = ['sla-urgency', 'oldest', 'newest'];
export const DEFAULT_QUEUE_SORT = 'sla-urgency';
export const PAGE_SIZE_BY_DENSITY = Object.freeze({
  compact: 18,
  comfortable: 11,
});
const ACTIVE_SLA_LANES = new Set(['approve', 'fix', 'pending', 'oversized', 'review']);
const NO_THREADS = Object.freeze({ open: 0, total: 0, tone: 'none' });
const NO_OUTCOME = Object.freeze({ verdict: null, grade: null });

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVITY_FIELDS = ['createdAt', 'lastPushAt', 'lastReviewAt', 'approvedAt'];

/**
 * @param {Record<string, unknown>} mergeRequest
 * @returns {string | null}
 */
export function lastActivityOf(mergeRequest) {
  const timestamps = ACTIVITY_FIELDS.map((field) => mergeRequest[field])
    .filter((value) => typeof value === 'string' && !Number.isNaN(Date.parse(value)))
    .sort((left, right) => Date.parse(right) - Date.parse(left));
  return timestamps[0] ?? null;
}

/**
 * @param {string | null | undefined} remoteUrl
 * @returns {string | null}
 */
export function projectSlugOf(remoteUrl) {
  if (typeof remoteUrl !== 'string' || remoteUrl.trim() === '') return null;
  const withoutSuffix = remoteUrl
    .trim()
    .replace(/\.git$/, '')
    .replace(/\/$/, '');
  const sshMatch = withoutSuffix.match(/^[^@\s]+@[^:]+:(.+)$/);
  if (sshMatch) return sshMatch[1];
  const httpMatch = withoutSuffix.match(/^[a-z]+:\/\/[^/]+\/(.+)$/i);
  return httpMatch ? httpMatch[1] : null;
}

/**
 * @param {string} title
 * @returns {{ scope: string | null, breaking: boolean, subject: string }}
 */
export function parseConventionalTitle(title) {
  const text = String(title ?? '');
  const match = text.match(/^\w+(?:\(([^)]+)\))?(!)?:\s*(.+)$/);
  if (!match) return { scope: null, breaking: false, subject: text };
  const subject = match[3];
  return {
    scope: match[1] ?? null,
    breaking: match[2] === '!',
    subject: subject.charAt(0).toUpperCase() + subject.slice(1),
  };
}

/**
 * @param {string} label
 * @returns {string}
 */
function initialsOf(label) {
  const words = label.split(/[\s._-]+/).filter(Boolean);
  if (words.length >= 2) return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
  return label.slice(0, 2).toUpperCase();
}

/**
 * @param {{ username?: string, displayName?: string | null } | null | undefined} author
 */
function toAuthor(author) {
  if (!author?.username) return null;
  const label = author.displayName || author.username;
  return { username: author.username, label, initials: initialsOf(label) };
}

function idleDaysOf(timestamp, nowMs) {
  if (timestamp === null) return 0;
  return Math.max(0, Math.floor((nowMs - Date.parse(timestamp)) / DAY_MS));
}

function threadsOf(mergeRequest) {
  const open = Number(mergeRequest.openThreads) || 0;
  const total = Number(mergeRequest.totalThreads) || 0;
  const tone = total === 0 ? 'none' : open === 0 ? 'ok' : 'warn';
  return { open, total, tone };
}

function trackedReason(mergeRequest, lane, sourceLane) {
  const openThreads = Number(mergeRequest.openThreads) || 0;
  const warnings = Number(mergeRequest.totalWarnings) || 0;
  if (lane === 'parked') {
    return { key: 'queue.reason.parked', params: {}, tone: 'neutral' };
  }
  if (lane === 'dormant') {
    const key = sourceLane === 'fix' ? 'queue.reason.dormantChanges' : 'queue.reason.dormantReady';
    return { key, params: {}, tone: 'warn' };
  }
  if (lane === 'fix' && openThreads > 0) {
    return { key: 'queue.reason.openThreads', params: { count: openThreads }, tone: 'warn' };
  }
  if (lane === 'fix') return { key: 'queue.reason.changesRequested', params: {}, tone: 'warn' };
  if (warnings > 0)
    return { key: 'queue.reason.warningsLeft', params: { count: warnings }, tone: 'warn' };
  const key =
    threadsOf(mergeRequest).total > 0 ? 'queue.reason.allResolved' : 'queue.reason.noFinding';
  return { key, params: {}, tone: 'ok' };
}

function jobReason(job) {
  if (job.status === 'queued') return { key: 'queue.reason.queued', params: {}, tone: 'neutral' };
  const key =
    job.jobType === 'followup' ? 'queue.reason.followupRunning' : 'queue.reason.reviewRunning';
  return { key, params: {}, tone: 'neutral' };
}

function baseRow(source, title, url) {
  const parsedTitle = parseConventionalTitle(title);
  const platform =
    source.platform === 'gitlab' || String(source.id).startsWith('gitlab') ? 'gitlab' : 'github';
  return {
    mrNumber: source.mrNumber,
    platform,
    prefix: platform === 'gitlab' ? '!' : '#',
    rawTitle: String(title ?? ''),
    subject: parsedTitle.subject,
    scope: parsedTitle.scope,
    breaking: parsedTitle.breaking,
    url: typeof url === 'string' ? url : '',
  };
}

function isParkedMergeRequest(mergeRequest) {
  return typeof mergeRequest.parkedAt === 'string' && mergeRequest.parkedAt.length > 0;
}

function resolveDormantThresholdDays(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : DORMANT_AFTER_DAYS;
}

function slaOf(lastActivity, nowMs, reviewSla) {
  return evaluateRowSla({
    lastActivityAt: lastActivity,
    nowMs,
    targetHours: reviewSla.targetHours,
    warningPercent: reviewSla.warningPercent,
  });
}

function trackedRow(mergeRequest, sourceLane, nowMs, dormantThresholdDays, reviewSla) {
  const lastActivity = lastActivityOf(mergeRequest);
  const idleDays = idleDaysOf(lastActivity, nowMs);
  const isParked = sourceLane === 'parked' || isParkedMergeRequest(mergeRequest);
  const lane = isParked ? 'parked' : idleDays > dormantThresholdDays ? 'dormant' : sourceLane;
  const sla = ACTIVE_SLA_LANES.has(lane) ? slaOf(lastActivity, nowMs, reviewSla) : null;
  return {
    ...baseRow(mergeRequest, mergeRequest.title, mergeRequest.url),
    id: String(mergeRequest.id),
    lane,
    sourceLane,
    author: toAuthor(mergeRequest.author),
    reason: trackedReason(mergeRequest, lane, sourceLane),
    threads: threadsOf(mergeRequest),
    lastActivity,
    idleDays,
    sla,
    parkedAt: isParked ? (mergeRequest.parkedAt ?? null) : null,
    outcome: latestOutcomeOf(mergeRequest),
    jobId: null,
    jobStatus: null,
  };
}

function jobRow(job, tracked, nowMs, dormantThresholdDays, reviewSla) {
  const base = tracked
    ? trackedRow(tracked, tracked.sourceLane, nowMs, dormantThresholdDays, reviewSla)
    : null;
  const jobAuthor = String(job.id).startsWith('github') ? toAuthor(job.author) : null;
  const fallbackActivity = typeof job.startedAt === 'string' ? job.startedAt : null;
  const lastActivity = base ? base.lastActivity : fallbackActivity;
  const sla = slaOf(lastActivity, nowMs, reviewSla);
  return {
    ...baseRow(job, base ? tracked.title : job.title, job.mrUrl),
    id: base ? base.id : String(job.id),
    lane: 'review',
    sourceLane: base ? base.sourceLane : 'review',
    author: base ? base.author : jobAuthor,
    reason: jobReason(job),
    threads: base ? base.threads : NO_THREADS,
    lastActivity,
    idleDays: 0,
    sla,
    parkedAt: null,
    outcome: base ? base.outcome : NO_OUTCOME,
    jobId: String(job.id),
    jobStatus: job.status === 'queued' ? 'queued' : 'running',
  };
}

function waitingRow(source, tracked, nowMs, reviewSla) {
  const lastActivity = typeof source.since === 'string' ? source.since : null;
  return {
    ...baseRow(source, source.title, source.url),
    id: source.id,
    lane: source.lane,
    sourceLane: source.lane,
    author: toAuthor(source.author) ?? (tracked ? toAuthor(tracked.author) : null),
    reason: source.reason,
    threads: tracked ? threadsOf(tracked) : NO_THREADS,
    lastActivity,
    idleDays: idleDaysOf(lastActivity, nowMs),
    sla: slaOf(lastActivity, nowMs, reviewSla),
    parkedAt: null,
    outcome: tracked ? latestOutcomeOf(tracked) : NO_OUTCOME,
    jobId: null,
    jobStatus: null,
  };
}

function pendingSource(pending) {
  return {
    id: `pending:${pending.identifier}`,
    lane: 'pending',
    mrNumber: pending.mrNumber,
    platform: pending.platform,
    title: pending.title,
    url: pending.mrUrl,
    author: null,
    since: pending.createdAt,
    reason: { key: 'queue.reason.awaitingConfirmation', params: {}, tone: 'neutral' },
  };
}

function oversizedSource(block) {
  return {
    id: String(block.mrId),
    lane: 'oversized',
    mrNumber: block.mrNumber,
    platform: block.platform,
    title: block.title,
    url: block.url,
    author: block.author,
    since: block.blockedAt,
    reason: {
      key: 'queue.reason.sizeBlocked',
      params: { lines: block.countedLines, budget: block.budget },
      tone: 'danger',
    },
  };
}

function trackedSourcesOf(input) {
  return [
    ...(input.pendingApproval ?? []).map((mergeRequest) => ({
      ...mergeRequest,
      sourceLane: isParkedMergeRequest(mergeRequest) ? 'parked' : 'approve',
    })),
    ...(input.pendingFix ?? []).map((mergeRequest) => ({
      ...mergeRequest,
      sourceLane: isParkedMergeRequest(mergeRequest) ? 'parked' : 'fix',
    })),
    ...(input.parked ?? []).map((mergeRequest) => ({
      ...mergeRequest,
      sourceLane: 'parked',
    })),
  ];
}

const keyOf = (project, mrNumber) => `${project}#${mrNumber}`;

function collectRows(input, dormantThresholdDays, reviewSla) {
  const tracked = trackedSourcesOf(input);
  const aliases = new Set(input.projectAliases ?? []);
  const jobs = (input.activeJobs ?? []).filter((job) => aliases.has(job.project));
  const pendingReviews = (input.pendingReviews ?? []).filter((pending) =>
    aliases.has(pending.projectPath),
  );
  const sizeBlocks = (input.sizeBlocks ?? []).filter(
    (block) => block.projectPath === input.projectPath,
  );
  const handledElsewhere = new Set([
    ...jobs.map((job) => keyOf(job.project, job.mrNumber)),
    ...pendingReviews.map((pending) => keyOf(pending.projectPath, pending.mrNumber)),
  ]);
  const blockedIds = new Set(sizeBlocks.map((block) => String(block.mrId)));
  const trackedAt = (project, mrNumber) =>
    tracked.find(
      (mergeRequest) =>
        keyOf(mergeRequest.project, mergeRequest.mrNumber) === keyOf(project, mrNumber),
    );
  const trackedById = (id) => tracked.find((mergeRequest) => String(mergeRequest.id) === id);
  const { nowMs } = input;
  return [
    ...tracked
      .filter(
        (mergeRequest) =>
          !handledElsewhere.has(keyOf(mergeRequest.project, mergeRequest.mrNumber)) &&
          !blockedIds.has(String(mergeRequest.id)),
      )
      .map((mergeRequest) =>
        trackedRow(mergeRequest, mergeRequest.sourceLane, nowMs, dormantThresholdDays, reviewSla),
      ),
    ...pendingReviews.map((pending) => ({
      ...waitingRow(
        pendingSource(pending),
        trackedAt(pending.projectPath, pending.mrNumber),
        nowMs,
        reviewSla,
      ),
      pendingId: String(pending.identifier),
    })),
    ...sizeBlocks.map((block) =>
      waitingRow(oversizedSource(block), trackedById(String(block.mrId)), nowMs, reviewSla),
    ),
    ...jobs.map((job) =>
      jobRow(job, trackedAt(job.project, job.mrNumber), nowMs, dormantThresholdDays, reviewSla),
    ),
  ];
}

function elapsedMsOf(row, nowMs) {
  if (row.sla) return row.sla.elapsedMs;
  if (typeof row.lastActivity === 'string') {
    const parsed = Date.parse(row.lastActivity);
    if (!Number.isNaN(parsed)) return Math.max(0, nowMs - parsed);
  }
  return (row.idleDays ?? 0) * DAY_MS;
}

function compareRows(lane, sortBy, nowMs) {
  if (lane === 'review') {
    return (left, right) => {
      const runningDiff =
        (left.jobStatus === 'running' ? 0 : 1) - (right.jobStatus === 'running' ? 0 : 1);
      if (runningDiff !== 0) return runningDiff;
      return compareBySlaUrgency(left, right);
    };
  }
  if (ACTIVE_SLA_LANES.has(lane)) {
    if (sortBy === 'oldest') {
      return (left, right) => elapsedMsOf(right, nowMs) - elapsedMsOf(left, nowMs);
    }
    if (sortBy === 'newest') {
      return (left, right) => elapsedMsOf(left, nowMs) - elapsedMsOf(right, nowMs);
    }
    return compareBySlaUrgency;
  }
  if (sortBy === 'newest') {
    return (left, right) => elapsedMsOf(left, nowMs) - elapsedMsOf(right, nowMs);
  }
  return (left, right) => (right.idleDays ?? 0) - (left.idleDays ?? 0);
}

function authorsOf(rows) {
  const byUsername = new Map();
  for (const row of rows) {
    if (!row.author) continue;
    const existing = byUsername.get(row.author.username);
    byUsername.set(row.author.username, { ...row.author, count: (existing?.count ?? 0) + 1 });
  }
  return [...byUsername.values()].sort((left, right) => left.label.localeCompare(right.label));
}

function dormantConcentrationsOf(rows) {
  const byAuthor = new Map();
  for (const row of rows) {
    if (row.lane !== 'dormant' || !row.author) continue;
    const existing = byAuthor.get(row.author.username) ?? {
      author: row.author.username,
      label: row.author.label,
      count: 0,
      mrIds: [],
      platform: row.platform,
    };
    existing.count += 1;
    existing.mrIds.push(row.id);
    byAuthor.set(row.author.username, existing);
  }
  return [...byAuthor.values()]
    .filter((entry) => entry.count >= DORMANT_CONCENTRATION_THRESHOLD)
    .toSorted((left, right) => right.count - left.count);
}

/**
 * @param {Record<string, unknown>} row
 * @param {string} normalizedQuery
 * @returns {boolean}
 */
export function matchesSearchQuery(row, normalizedQuery) {
  if (!normalizedQuery) return true;
  const numberPlain = String(row.mrNumber ?? '');
  const numberPrefixed = `${row.prefix ?? ''}${numberPlain}`;
  const haystack = [
    numberPlain,
    numberPrefixed,
    String(row.subject ?? ''),
    String(row.rawTitle ?? ''),
    String(row.scope ?? ''),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(normalizedQuery);
}

/**
 * @param {{
 *   pendingFix: Array<Record<string, unknown>>,
 *   pendingApproval: Array<Record<string, unknown>>,
 *   parked?: Array<Record<string, unknown>>,
 *   pendingReviews?: Array<Record<string, unknown>>,
 *   sizeBlocks?: Array<Record<string, unknown>>,
 *   projectPath?: string | null,
 *   activeJobs: Array<Record<string, unknown>>,
 *   projectAliases: string[],
 *   nowMs: number,
 *   activeLane: string,
 *   authorFilter: string | null,
 *   dormantThresholdDays?: number,
 *   reviewSla?: { targetHours?: number, warningPercent?: number } | null,
 *   sortBy?: string,
 *   slaBreachOnly?: boolean,
 *   searchQuery?: string,
 *   density?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} input
 */
export function buildReviewQueueModel(input) {
  const dormantThresholdDays = resolveDormantThresholdDays(input.dormantThresholdDays);
  const reviewSla = normalizeReviewSlaConfig(input.reviewSla);
  const sortBy = QUEUE_SORT_OPTIONS.includes(input.sortBy) ? input.sortBy : DEFAULT_QUEUE_SORT;
  const slaBreachOnly = input.slaBreachOnly === true;
  const searchQuery = typeof input.searchQuery === 'string' ? input.searchQuery : '';
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const density = normalizeQueueDensity(input.density ?? DEFAULT_QUEUE_DENSITY);
  const pageSize =
    typeof input.pageSize === 'number' && Number.isInteger(input.pageSize) && input.pageSize > 0
      ? input.pageSize
      : PAGE_SIZE_BY_DENSITY[density];
  const activeLane = QUEUE_LANES.includes(input.activeLane) ? input.activeLane : 'approve';
  const allRows = collectRows(input, dormantThresholdDays, reviewSla);
  const authorScopedRows = input.authorFilter
    ? allRows.filter((row) => row.author?.username === input.authorFilter)
    : allRows;
  const visibleRows = normalizedQuery
    ? authorScopedRows.filter((row) => matchesSearchQuery(row, normalizedQuery))
    : authorScopedRows;
  const isBreach = (row) => ACTIVE_SLA_LANES.has(row.lane) && row.sla?.state === 'breach';
  const slaBreachCount = visibleRows.filter(isBreach).length;
  const totalSlaBreachCount = allRows.filter(isBreach).length;
  const laneRows = visibleRows.filter((row) => row.lane === activeLane);
  const laneSlaBreachCount = laneRows.filter(isBreach).length;
  const filteredLaneRows = slaBreachOnly
    ? laneRows.filter((row) => row.sla?.state === 'breach')
    : laneRows;
  const rows = filteredLaneRows.toSorted(compareRows(activeLane, sortBy, input.nowMs));
  const totalRows = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const requestedPage =
    typeof input.page === 'number' && Number.isInteger(input.page) ? input.page : 1;
  const page = Math.max(1, Math.min(totalPages, requestedPage));
  const pageStart = totalRows === 0 ? 0 : (page - 1) * pageSize + 1;
  const pageEnd = totalRows === 0 ? 0 : Math.min(totalRows, page * pageSize);
  const pageRows = totalRows === 0 ? [] : rows.slice(pageStart - 1, pageEnd);
  return {
    activeLane,
    authorFilter: input.authorFilter ?? null,
    dormantThresholdDays,
    reviewSla,
    sortBy,
    slaBreachOnly,
    slaBreachCount,
    totalSlaBreachCount,
    laneSlaBreachCount,
    searchQuery,
    density,
    page,
    pageSize,
    totalRows,
    totalPages,
    pageStart,
    pageEnd,
    pageRows,
    lanes: QUEUE_LANES.map((key) => ({
      key,
      count: visibleRows.filter((row) => row.lane === key).length,
    })),
    authors: authorsOf(allRows),
    rows,
    allRows,
    dormantIds: visibleRows.filter((row) => row.lane === 'dormant').map((row) => row.id),
    dormantConcentrations: dormantConcentrationsOf(allRows),
  };
}
