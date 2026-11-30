import {
  BUG_CATEGORY_KEYS,
  type BugCategory,
} from '@/modules/statistics-insights/entities/stats/bugCategory.js';
import type { ReviewStats } from '@/modules/statistics-insights/entities/stats/projectStats.js';
import {
  extractScopeFromTitle,
  OVERSIZED_PR_SUGGESTED_BUDGET,
  TEAM_INTELLIGENCE_WINDOW_DAYS,
  type DefectPattern,
  type DefectPatternTrend,
  type PreventiveAction,
  type SnippetPreventiveActionKind,
} from '@/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.js';
import type { TrackedMr } from '@/modules/tracking/entities/tracking/trackedMr.js';

const DAY_MS = 86_400_000;
const HALF_WINDOW_DAYS = TEAM_INTELLIGENCE_WINDOW_DAYS / 2;

export interface DefectPatternsInput {
  reviews: readonly ReviewStats[];
  mrs: readonly TrackedMr[];
  appliedPatternIds: readonly string[];
  currentMaxDiffLines: number | null;
  now: Date;
}

interface PatternAccumulator {
  occurrences: number;
  recentCount: number;
  priorCount: number;
  scopes: Set<string>;
  followupSum: number;
  followupSamples: number;
}

interface CategoryPreventiveTemplate {
  kind: SnippetPreventiveActionKind;
  labelKey: string;
  targetRelativePath: string;
  heading: string;
  checks: readonly string[];
}

const CATEGORY_TEMPLATES: Record<BugCategory, CategoryPreventiveTemplate> = {
  security: {
    kind: 'checklist',
    labelKey: 'teamIntel.action.checklist',
    targetRelativePath: '.claude/rules/preventive-security-checklist.md',
    heading: 'Checklist PR & règle d’audit — Sécurité',
    checks: [
      'Valider et normaliser toutes les entrées externes via schéma Zod ou guard dédié',
      'Vérifier l’absence de secrets, tokens ou chemins non confinés dans le diff',
      'Ajouter un test de non-régression pour chaque contrôle d’accès ou validation',
    ],
  },
  logic: {
    kind: 'checklist',
    labelKey: 'teamIntel.action.checklist',
    targetRelativePath: '.claude/rules/preventive-logic-checklist.md',
    heading: 'Checklist PR & règle d’audit — Logique métier',
    checks: [
      'Couvrir les cas limites (valeurs nulles, listes vides, transitions d’état) par un test unitaire',
      'Vérifier les invariants métier avant toute mutation d’état',
      'Isoler la logique de décision dans des fonctions pures et déterministes',
    ],
  },
  typeSafety: {
    kind: 'lint-rule',
    labelKey: 'teamIntel.action.lintRule',
    targetRelativePath: '.claude/rules/preventive-type-safety.md',
    heading: 'Règle de typage & audit — Sûreté des types',
    checks: [
      'Interdire `any` et les assertions `as Type` au profit de guards et narrowing',
      'Valider les payloads HTTP et fichiers externes avec Zod aux frontières',
      'Utiliser `null` explicitement plutôt que `undefined` dans les contrats métier',
    ],
  },
  style: {
    kind: 'lint-rule',
    labelKey: 'teamIntel.action.lintRule',
    targetRelativePath: '.claude/rules/preventive-code-style.md',
    heading: 'Règle lint & cohérence — Lisibilité',
    checks: [
      'Respecter les conventions de nommage complet sans abréviations',
      'Limiter la taille des fonctions pour faciliter la relecture rapide',
      'Exécuter `yarn lint` et `yarn format:check` avant ouverture de PR',
    ],
  },
  performance: {
    kind: 'workshop',
    labelKey: 'teamIntel.action.workshop',
    targetRelativePath: 'docs/workshops/performance-15min-brief.md',
    heading: 'Atelier équipe (15 min) — Performance & requêtes',
    checks: [
      'Identifier les boucles N+1, lectures disque synchrones répétées et recalculs coûteux',
      'Mesurer avant/après sur un jeu de données réaliste (100+ éléments)',
      'Documenter les budgets de latence par domaine critique',
    ],
  },
  dependencies: {
    kind: 'workshop',
    labelKey: 'teamIntel.action.workshop',
    targetRelativePath: 'docs/workshops/dependencies-15min-brief.md',
    heading: 'Atelier équipe (15 min) — Dépendances & couplage',
    checks: [
      'Vérifier la direction des dépendances Clean Architecture avant tout nouvel import',
      'Limiter l’ajout de bibliothèques externes aux besoins démontrés',
      'Auditer régulièrement les versions et contrats d’API externes',
    ],
  },
};

function createAccumulator(): PatternAccumulator {
  return {
    occurrences: 0,
    recentCount: 0,
    priorCount: 0,
    scopes: new Set<string>(),
    followupSum: 0,
    followupSamples: 0,
  };
}

function recordOccurrence(
  accumulators: Map<string, PatternAccumulator>,
  id: string,
  count: number,
  context: { isRecent: boolean; scope: string | null; followups: number },
): void {
  if (count <= 0) return;
  const entry = accumulators.get(id) ?? createAccumulator();
  entry.occurrences += count;
  if (context.isRecent) {
    entry.recentCount += count;
  } else {
    entry.priorCount += count;
  }
  if (context.scope !== null) {
    entry.scopes.add(context.scope);
  }
  entry.followupSum += context.followups;
  entry.followupSamples += 1;
  accumulators.set(id, entry);
}

function buildSnippetMarkdown(
  template: CategoryPreventiveTemplate,
  affectedScopes: readonly string[],
): string {
  const scopeLine =
    affectedScopes.length > 0
      ? `Scopes concernés : ${affectedScopes.map((scope) => `\`${scope}\``).join(', ')}`
      : 'Scopes concernés : ensemble du dépôt';
  const bullets = template.checks.map((check) => `- [ ] ${check}`).join('\n');
  return `# ${template.heading}\n\n${scopeLine}\n\n## Points de vérification\n\n${bullets}\n`;
}

function buildPreventiveAction(id: string, affectedScopes: readonly string[]): PreventiveAction {
  if (id === 'oversized-pr') {
    return {
      type: 'config-budget',
      labelKey: 'teamIntel.action.budget',
      suggestedMaxDiffLines: OVERSIZED_PR_SUGGESTED_BUDGET,
    };
  }
  const categoryKey = BUG_CATEGORY_KEYS.find((key) => key === id) ?? 'logic';
  const template = CATEGORY_TEMPLATES[categoryKey];
  return {
    type: 'snippet',
    kind: template.kind,
    labelKey: template.labelKey,
    targetRelativePath: template.targetRelativePath,
    snippet: buildSnippetMarkdown(template, affectedScopes),
  };
}

function resolveTrend(recentCount: number, priorCount: number): DefectPatternTrend {
  if (recentCount > priorCount) return 'rising';
  if (recentCount < priorCount) return 'falling';
  return 'stable';
}

export function computeDefectPatterns(input: DefectPatternsInput): DefectPattern[] {
  const nowMs = input.now.getTime();
  const windowStartMs = nowMs - TEAM_INTELLIGENCE_WINDOW_DAYS * DAY_MS;
  const recentStartMs = nowMs - HALF_WINDOW_DAYS * DAY_MS;
  const mrByNumber = new Map<number, TrackedMr>(input.mrs.map((mr) => [mr.mrNumber, mr]));
  const accumulators = new Map<string, PatternAccumulator>();
  const appliedSet = new Set(input.appliedPatternIds);

  for (const review of input.reviews) {
    const timestampMs = Date.parse(review.timestamp);
    if (Number.isNaN(timestampMs) || timestampMs < windowStartMs || timestampMs > nowMs) continue;
    if (review.blocking <= 0) continue;

    const mr = mrByNumber.get(review.mrNumber) ?? null;
    const context = {
      isRecent: timestampMs >= recentStartMs,
      scope: mr ? extractScopeFromTitle(mr.title) : null,
      followups: mr?.totalFollowups ?? 0,
    };

    let attributed = 0;
    const breakdown = review.categoryBreakdown ?? null;
    if (breakdown !== null) {
      for (const category of BUG_CATEGORY_KEYS) {
        const value = breakdown[category] ?? 0;
        if (value > 0) {
          recordOccurrence(accumulators, category, value, context);
          attributed += value;
        }
      }
    }
    if (attributed === 0) {
      recordOccurrence(accumulators, 'logic', review.blocking, context);
    }

    const diffLines =
      review.diffStats !== null && review.diffStats !== undefined
        ? review.diffStats.additions + review.diffStats.deletions
        : 0;
    if (diffLines > OVERSIZED_PR_SUGGESTED_BUDGET || mr?.sizeBlock !== null) {
      recordOccurrence(accumulators, 'oversized-pr', 1, context);
    }
  }

  const totalOccurrences = [...accumulators.values()].reduce(
    (sum, item) => sum + item.occurrences,
    0,
  );
  if (totalOccurrences === 0) return [];

  return [...accumulators.entries()]
    .map(([id, entry]): DefectPattern => {
      const affectedScopes = [...entry.scopes].sort();
      const averageExtraFixRounds =
        entry.followupSamples > 0
          ? Math.round((entry.followupSum / entry.followupSamples) * 10) / 10
          : 0;
      const isApplied =
        appliedSet.has(id) ||
        (id === 'oversized-pr' &&
          input.currentMaxDiffLines !== null &&
          input.currentMaxDiffLines <= OVERSIZED_PR_SUGGESTED_BUDGET);

      return {
        id,
        category: id,
        titleKey: `teamIntel.pattern.${id}`,
        occurrences: entry.occurrences,
        sharePercent: Math.round((entry.occurrences / totalOccurrences) * 100),
        trend: resolveTrend(entry.recentCount, entry.priorCount),
        affectedScopes,
        averageExtraFixRounds,
        applied: isApplied,
        preventiveAction: buildPreventiveAction(id, affectedScopes),
      };
    })
    .sort((left, right) => right.occurrences - left.occurrences || left.id.localeCompare(right.id));
}
