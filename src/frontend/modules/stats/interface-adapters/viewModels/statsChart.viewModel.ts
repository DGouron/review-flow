import type { MonthlyVolume } from '@/frontend/modules/stats/entities/statsReport.js';
import type { GradeTrendChart } from '@/frontend/shared/charts/gradeTrendChart.js';

/** What a canvas shows; its geometry is computed once the canvas width is known. */
export type StatsChartViewModel =
  | {
      readonly kind: 'reviewActivity';
      readonly canvasId: string;
      readonly timestamps: readonly string[];
      readonly noDataMessage: string;
    }
  | { readonly kind: 'gradeTrend'; readonly canvasId: string; readonly chart: GradeTrendChart }
  | {
      readonly kind: 'reviewsPerMonth';
      readonly canvasId: string;
      readonly months: readonly MonthlyVolume[];
      readonly noDataMessage: string;
    };
