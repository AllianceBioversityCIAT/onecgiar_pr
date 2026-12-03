// @akili-spec changes/portfolio-selection-breakdown (PSB-T-7): falsifier cases (a)-(e) of the task.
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
    { id: 100, shortName: 'Alpha', fullName: null },
    { id: 101, shortName: 'Beta', fullName: null }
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

  it('(a) clicking a clickable Center entry emits center + code; "No lead Center" is not a button and emits nothing', () => {
    build();
    const emitted: unknown[] = [];
    fixture.componentInstance.toggled.subscribe(v => emitted.push(v));
    const centers = q('[data-testid="breakdown-list-centers"]')!;
    const ciat = Array.from(centers.querySelectorAll('button')).find(b => b.textContent!.includes('CIAT'))!;
    ciat.click();
    expect(emitted).toEqual([{ dimension: 'center', value: 'C1' }]);

    expect(Array.from(centers.querySelectorAll('button')).some(b => b.textContent!.includes(COPY.noLeadCenter))).toBe(false);
    const plain = Array.from(centers.querySelectorAll('[data-testid="breakdown-row"]')).find(r => r.textContent!.includes(COPY.noLeadCenter));
    expect(plain).toBeTruthy();
    (plain as HTMLElement).click();
    expect(emitted.length).toBe(1);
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

  it('(b) aria-pressed follows the selection', () => {
    build({ selection: { ...EMPTY_SELECTION, center: new Set(['C1']) } });
    const buttons = qa('[data-testid="breakdown-list-centers"] button');
    const byText = (t: string) => buttons.find(b => b.textContent!.includes(t))!;
    expect(byText('CIAT').getAttribute('aria-pressed')).toBe('true');
    expect(byText('IRRI').getAttribute('aria-pressed')).toBe('false');
  });

  it('(c) no W3 rows: only the title and the empty line render; no lists, no note', () => {
    build({ rows: [row(9, 'CIAT', 'S2', 'W1/W2')] });
    expect(q('[data-testid="breakdown-title"]')!.textContent).toContain(COPY.title);
    expect(q('[data-testid="breakdown-empty"]')!.textContent).toContain(COPY.empty);
    expect(q('[data-testid^="breakdown-list"]')).toBeNull();
    expect(q('[data-testid="breakdown-note"]')).toBeNull();
  });

  it('(c) with W3 rows the lead-vs-filter note renders', () => {
    build();
    expect(q('[data-testid="breakdown-note"]')!.textContent).toContain(COPY.note);
    expect(q('[data-testid="breakdown-empty"]')).toBeNull();
  });

  it('(d) 11 entries: 10 rendered plus "Show all (11)"; clicking shows 11 and "Show fewer"', () => {
    const rows = Array.from({ length: 11 }, (_, i) => row(i + 1, `LC${String(i).padStart(2, '0')}`, 'S2'));
    build({ rows });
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

  it('empty buckets use the copy labels, not aggregate English', () => {
    build();
    const texts = qa('[data-testid="breakdown-row"]').map(r => r.textContent);
    expect(texts.some(t => t!.includes(COPY.noLeadCenter))).toBe(true);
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
