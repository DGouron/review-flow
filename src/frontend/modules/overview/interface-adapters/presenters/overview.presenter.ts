import type {
  Overview,
  OverviewActiveReview,
  OverviewProjectCard,
  OverviewRecentReview,
  OverviewSection,
} from '@/frontend/modules/overview/entities/overview.js';
import type {
  OverviewActiveRowViewModel,
  OverviewExternalLinkViewModel,
  OverviewPanelViewModel,
  OverviewProjectCardViewModel,
  OverviewRecentRowViewModel,
  OverviewSparklineViewModel,
  OverviewViewModel,
} from '@/frontend/modules/overview/interface-adapters/viewModels/overview.viewModel.js';
import { sanitizeHttpUrl } from '@/frontend/shared/foundation/html.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

const SPARKLINE_WIDTH = 96;
const SPARKLINE_HEIGHT = 28;
const SPARKLINE_PADDING = 2;

/** Legacy `renderSparklineSvg`: the points scaled to the 96×28 box, lowest at the bottom. */
function sparkline(points: readonly number[]): OverviewSparklineViewModel | null {
  if (points.length === 0) return null;
  const lowest = Math.min(...points);
  const range = Math.max(...points) - lowest || 1;
  const usableWidth = SPARKLINE_WIDTH - SPARKLINE_PADDING * 2;
  const usableHeight = SPARKLINE_HEIGHT - SPARKLINE_PADDING * 2;
  const stepX = points.length === 1 ? 0 : usableWidth / (points.length - 1);
  const coordinates = points.map((value, index) => {
    const x = SPARKLINE_PADDING + index * stepX;
    const y = SPARKLINE_PADDING + usableHeight - ((value - lowest) / range) * usableHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return { viewBox: `0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`, points: coordinates.join(' ') };
}

/** Legacy `renderOverviewHtml` (SPEC-91, SPEC-179): the server shapes the data, this words it. */
export class OverviewPresenter implements Presenter<Overview, OverviewViewModel> {
  constructor(private readonly translator: Translator) {}

  present(overview: Overview): OverviewViewModel {
    return {
      active: this.panel('overview.active', overview.activeReviews, (review) =>
        this.activeRow(review),
      ),
      projects: this.panel('overview.projects', overview.projectCards, (card) =>
        this.projectCard(card),
      ),
      recent: this.panel('overview.recent', overview.recentReviews, (review) =>
        this.recentRow(review),
      ),
    };
  }

  private panel<Item, Row>(
    titleKey: string,
    section: OverviewSection<Item>,
    toRow: (item: Item) => Row,
  ): OverviewPanelViewModel<Row> {
    return {
      title: this.translator.translate(titleKey),
      items: section.items.map(toRow),
      emptyMessage: section.items.length === 0 ? section.emptyMessage : null,
    };
  }

  private activeRow(review: OverviewActiveReview): OverviewActiveRowViewModel {
    return {
      jobId: review.jobId,
      projectName: review.projectName,
      mrHref: sanitizeHttpUrl(review.mrUrl),
      mrLabel: `${review.mrPrefix} #${review.mrNumber}`,
      elapsedLabel: review.elapsedLabel,
    };
  }

  private projectCard(card: OverviewProjectCard): OverviewProjectCardViewModel {
    return {
      projectPath: card.projectPath,
      projectName: card.projectName,
      platform: card.platform,
      countLabel: this.translator.translate('overview.reviewCount', { count: card.totalReviews }),
      readyRateLabel: this.translator.translate('overview.readyRate', {
        rate: card.readyRateLabel,
      }),
      sparkline: sparkline(card.sparklinePoints),
      externalLink: this.externalLink(card.externalLink),
    };
  }

  private externalLink(link: string | null): OverviewExternalLinkViewModel | null {
    if (link === null || link.length === 0) return null;
    const href = sanitizeHttpUrl(link);
    if (href === '#') return null;
    return { href, label: this.translator.translate('overview.openDocs') };
  }

  private recentRow(review: OverviewRecentReview): OverviewRecentRowViewModel {
    return {
      filename: review.filename,
      projectName: review.projectName,
      mrLabel: `${review.mrPrefix} #${review.mrNumber}`,
      title: review.title,
    };
  }
}
