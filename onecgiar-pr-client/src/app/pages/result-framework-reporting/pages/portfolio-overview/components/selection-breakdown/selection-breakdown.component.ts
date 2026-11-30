// @akili-spec changes/portfolio-selection-breakdown (PSB-T-7, design DD-5, DD-6, DD-7)
//
// Presentational block: all counting is in `selection-breakdown.aggregate.ts`; this only renders and emits.
// Clickability is decided by the aggregate (resolved code, option present), so the template has no rules.
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { PortfolioResultDimensions } from '../../../../../../shared/interfaces/portfolio-result-dimensions.interface';
import { PORTFOLIO_OVERVIEW_COPY } from '../../../../../../internationalization/portfolio-overview.copy';
import type { DimensionIndex, FilterOption, FilterRow, PortfolioFilterSelection } from '../../services/portfolio-filters';
import type { PortfolioDimensionsState } from '../../services/portfolio-overview.service';
import { buildSelectionBreakdown, type BreakdownEntry } from './selection-breakdown.aggregate';

export interface SelectionBreakdownToggle {
  dimension: 'program' | 'project' | 'center';
  value: string;
}

type ListKey = 'centers' | 'projects' | 'programs';
const LIST_DIMENSION: Record<ListKey, SelectionBreakdownToggle['dimension']> = { centers: 'center', projects: 'project', programs: 'program' };
const VISIBLE_LIMIT = 10;

@Component({
  selector: 'app-portfolio-selection-breakdown',
  standalone: true,
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './selection-breakdown.component.html'
})
export class PortfolioSelectionBreakdownComponent {
  readonly copy = PORTFOLIO_OVERVIEW_COPY.breakdown;
  readonly rows = input<readonly FilterRow[]>([]);
  readonly index = input<DimensionIndex | null>(null);
  readonly map = input<PortfolioResultDimensions | null>(null);
  readonly mapStatus = input<PortfolioDimensionsState['status']>('idle');
  readonly selection = input<PortfolioFilterSelection | null>(null);
  readonly projectOptions = input<readonly FilterOption[]>([]);
  readonly centerOptions = input<readonly FilterOption[]>([]);
  readonly pending = input(false);
  readonly toggled = output<SelectionBreakdownToggle>();

  /** One "Show all" flag per list. */
  readonly expanded = signal<ReadonlySet<ListKey>>(new Set());

  readonly view = computed(() =>
    buildSelectionBreakdown({
      rows: this.rows(),
      index: this.index(),
      map: this.map(),
      mapStatus: this.mapStatus(),
      projectOptions: this.projectOptions(),
      centerOptions: this.centerOptions()
    })
  );

  readonly lists = computed(() => {
    const v = this.view();
    return [
      { key: 'centers' as ListKey, heading: this.copy.centersHeading, entries: v.centers },
      { key: 'projects' as ListKey, heading: this.copy.projectsHeading, entries: v.projects.entries },
      { key: 'programs' as ListKey, heading: this.copy.programsHeading, entries: v.programs }
    ];
  });

  visible(key: ListKey, entries: readonly BreakdownEntry[]): readonly BreakdownEntry[] {
    return this.expanded().has(key) ? entries : entries.slice(0, VISIBLE_LIMIT);
  }

  hasMore(entries: readonly unknown[]): boolean {
    return entries.length > VISIBLE_LIMIT;
  }

  toggleExpanded(key: ListKey): void {
    const next = new Set(this.expanded());
    if (!next.delete(key)) next.add(key);
    this.expanded.set(next);
  }

  /** Empty-bucket labels come from the copy group, never from the aggregate's English constants. */
  label(key: ListKey, entry: BreakdownEntry): string {
    if (!entry.isEmpty) return entry.label;
    return key === 'centers' ? this.copy.noLeadCenter : key === 'projects' ? this.copy.noProject : this.copy.noLeadProgram;
  }

  isPressed(key: ListKey, entry: BreakdownEntry): boolean {
    const selected = this.selection();
    return !!selected && entry.value !== null && selected[LIST_DIMENSION[key]].has(entry.value);
  }

  press(key: ListKey, entry: BreakdownEntry): void {
    if (!entry.clickable || entry.value === null) return;
    this.toggled.emit({ dimension: LIST_DIMENSION[key], value: entry.value });
  }
}
