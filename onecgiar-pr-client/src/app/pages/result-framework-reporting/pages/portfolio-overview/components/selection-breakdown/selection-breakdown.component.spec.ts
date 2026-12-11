// @akili-spec changes/portfolio-selection-breakdown (PSB-T-7): falsifier cases (a)-(e) of the task.
// @akili-spec changes/itsm-2153-portfolio-overview-adjustments/breakdown-w3-owner-center (BOC-T-2): owner Center entries, not clickable.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { PortfolioResultDimensions } from '../../../../../../shared/interfaces/portfolio-result-dimensions.interface';
import { PORTFOLIO_OVERVIEW_COPY } from '../../../../../../internationalization/portfolio-overview.copy';
import { EMPTY_SELECTION, buildDimensionIndex, type FilterOption, type FilterRow } from '../../services/portfolio-filters';
import { PortfolioSelectionBreakdownComponent } from './selection-breakdown.component';

const COPY = PORTFOLIO_OVERVIEW_COPY.breakdown;
const W3 = 'W3/Bilaterals';
const row = (id: number, lead: string | null, submitter: string, source = W3): FilterRow => ({
  id,
  lead_center: lead,
  submitter,
  submitter_short_name: `${submitter} name`,
  source_name: source
});

const MAP: PortfolioResultDimensions = {
  versionId: 1,
  phaseName: 'P25',
  projectLinks: [
    [1, 100],
    [2, 101]
  ],
  centerLinks: [],
  projects: [
    { id: 100, shortName: 'Alpha', fullName: null, ownerCenterCode: 'C1' },
    { id: 101, shortName: 'Beta', fullName: null, ownerCenterCode: 'C9' }
  ],
  centers: [
    { code: 'C1', acronym: 'CIAT', name: 'CIAT' },
    { code: 'C9', acronym: 'IRRI', name: 'IRRI' }
  ],
  w3ProjectIds: [100, 101],
  rejections: []
};
const ROWS: FilterRow[] = [row(1, 'CIAT', 'S10'), row(2, 'CIAT', 'S2'), row(3, null, 'S2'), row(4, 'IRRI', 'S2')];
const centerOptions: FilterOption[] = [
  { value: 'C1', label: 'CIAT' },
  { value: 'C9', label: 'IRRI' }
];
const projectOptions: FilterOption[] = [
  { value: '100', label: 'Alpha' },
  { value: '101', label: 'Beta' }
];

describe('PortfolioSelectionBreakdownComponent', () => {
  let fixture: ComponentFixture<PortfolioSelectionBreakdownComponent>;
  const el = (): HTMLElement => fixture.nativeElement;
  const q = (sel: string) => el().querySelector(sel) as HTMLElement | null;
  const qa = (sel: string) => Array.from(el().querySelectorAll(sel)) as HTMLElement[];

  function build(inputs: Record<string, unknown> = {}): void {
    fixture = TestBed.createComponent(PortfolioSelectionBreakdownComponent);
    const all: Record<string, unknown> = {
      rows: ROWS,
      index: buildDimensionIndex(MAP),
      map: MAP,
      mapStatus: 'ready',
      selection: EMPTY_SELECTION,
      projectOptions,
      centerOptions,
      pending: false,
      ...inputs
    };
    for (const [k, v] of Object.entries(all)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
  }

  beforeEach(() => TestBed.configureTestingModule({ imports: [PortfolioSelectionBreakdownComponent] }));

  it('(a) S-2.1: owner Center entries are plain rows (no button), in heading ink, and a click emits nothing', () => {
    build();
    const emitted: unknown[] = [];
    fixture.componentInstance.toggled.subscribe(v => emitted.push(v));
    const centers = q('[data-testid="breakdown-list-centers"]')!;
    expect(centers.querySelectorAll('button').length).toBe(0);
    const rows = Array.from(centers.querySelectorAll('[data-testid="breakdown-row"]')) as HTMLElement[];
    expect(rows.map(r => Array.from(r.querySelectorAll('span'), sp => sp.textContent!.trim()).join(' '))).toEqual(['CIAT 1', 'IRRI 1', `${COPY.noOwnerCenter} 2`]);
    expect(rows[0].className).toContain('text-[var(--pr-text-heading)]');
    expect(rows[2].className).toContain('text-[var(--pr-text-muted)]');
    rows.forEach(r => r.click());
    expect(emitted.length).toBe(0);
  });

  it('(a) P/A and project entries emit their own dimension and value', () => {
    build();
    const emitted: unknown[] = [];
    fixture.componentInstance.toggled.subscribe(v => emitted.push(v));
    (q('[data-testid="breakdown-list-programs"] button') as HTMLElement).click();
    (q('[data-testid="breakdown-list-projects"] button') as HTMLElement).click();
    expect(emitted).toEqual([
      { dimension: 'program', value: 'S2' },
      { dimension: 'project', value: '100' }
    ]);
  });

  it('(b) aria-pressed follows the selection for P/A entries; Center entries never carry it', () => {
    build({ selection: { ...EMPTY_SELECTION, center: new Set(['C1']), program: new Set(['S2']) } });
    expect(qa('[data-testid="breakdown-list-centers"] [aria-pressed]').length).toBe(0);
    const buttons = qa('[data-testid="breakdown-list-programs"] button');
    const byText = (t: string) => buttons.find(b => b.textContent!.includes(t))!;
    expect(byText('S2').getAttribute('aria-pressed')).toBe('true');
    expect(byText('S10').getAttribute('aria-pressed')).toBe('false');
  });

  it('(c) no W3 rows: only the title and the empty line render; no lists, no note', () => {
    build({ rows: [row(9, 'CIAT', 'S2', 'W1/W2')] });
    expect(q('[data-testid="breakdown-title"]')!.textContent).toContain(COPY.title);
    expect(q('[data-testid="breakdown-empty"]')!.textContent).toContain(COPY.empty);
    expect(q('[data-testid^="breakdown-list"]')).toBeNull();
    expect(q('[data-testid="breakdown-note"]')).toBeNull();
  });

  it('(c) with W3 rows the owner-Center note renders', () => {
    build();
    expect(q('[data-testid="breakdown-note"]')!.textContent).toContain(COPY.note);
    expect(q('[data-testid="breakdown-empty"]')).toBeNull();
  });

  it('(d) 11 entries: 10 rendered plus "Show all (11)"; clicking shows 11 and "Show fewer"', () => {
    const rows = Array.from({ length: 11 }, (_, i) => row(i + 1, null, 'S2'));
    const code = (i: number) => `OC${String(i).padStart(2, '0')}`;
    const map: PortfolioResultDimensions = {
      ...MAP,
      projectLinks: rows.map((_, i) => [i + 1, 200 + i] as [number, number]),
      projects: rows.map((_, i) => ({ id: 200 + i, shortName: `P${i}`, fullName: null, ownerCenterCode: code(i) })),
      centers: rows.map((_, i) => ({ code: code(i), acronym: code(i), name: code(i) }))
    };
    build({ rows, map, index: buildDimensionIndex(map) });
    const items = () => qa('[data-testid="breakdown-list-centers"] li');
    expect(items().length).toBe(10);
    const toggle = q('[data-testid="breakdown-show-all-centers"]')!;
    expect(toggle.textContent).toContain(COPY.showAll(11));
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    expect(items().length).toBe(11);
    expect(q('[data-testid="breakdown-show-all-centers"]')!.getAttribute('aria-expanded')).toBe('true');
    expect(q('[data-testid="breakdown-show-all-centers"]')!.textContent).toContain(COPY.showFewer);
  });

  it('(e) mapStatus error: Projects shows "Unavailable", the P/A list still renders', () => {
    build({ mapStatus: 'error', map: null, index: null });
    expect(q('[data-testid="breakdown-projects-unavailable"]')!.textContent).toContain(COPY.unavailable);
    expect(q('[data-testid="breakdown-list-projects"]')).toBeNull();
    expect(qa('[data-testid="breakdown-list-programs"] li').length).toBe(2);
  });

  it('(e) S-1.5: mapStatus error shows "Unavailable" in the Centers list too; loading shows the loading line', () => {
    build({ mapStatus: 'error', map: null, index: null });
    expect(q('[data-testid="breakdown-centers-unavailable"]')!.textContent).toContain(COPY.unavailable);
    expect(q('[data-testid="breakdown-list-centers"]')).toBeNull();
    build({ mapStatus: 'loading', map: null, index: null });
    expect(q('[data-testid="breakdown-centers-loading"]')!.textContent).toContain(COPY.loading);
    expect(q('[data-testid="breakdown-list-centers"]')).toBeNull();
  });

  it('empty buckets use the copy labels, not aggregate English', () => {
    build();
    const texts = qa('[data-testid="breakdown-row"]').map(r => r.textContent);
    expect(texts.some(t => t!.includes(COPY.noOwnerCenter))).toBe(true);
  });

  it('pending shows the loading line instead of the lists', () => {
    build({ pending: true });
    expect(q('[data-testid="breakdown-loading"]')!.textContent).toContain(COPY.loading);
    expect(q('[data-testid^="breakdown-list"]')).toBeNull();
  });

  it('clickable entries carry the shadow focus ring class', () => {
    build();
    const buttons = qa('button[data-testid="breakdown-entry"]');
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every(b => b.className.includes('focus-visible:shadow-[var(--pr-focus-ring)]'))).toBe(true);
  });
});
