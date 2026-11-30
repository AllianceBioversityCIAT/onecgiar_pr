import {
  StatusColumn,
  buildSegments,
  buildStatusDonutOption,
  STATUS_CHART_TOKEN,
  STATUS_TILE_TOKEN,
  percentOf,
  statusIdFromChartEvent
} from './centers-block.charts';

describe('centers-block charts (P2-3858 rework, moved by P2-3928)', () => {
  const columns: StatusColumn[] = [
    { id: 1, label: 'Editing', color: 'orange' },
    { id: 5, label: 'Pending review', color: 'blue' }
  ];

  it('percentOf rounds to one decimal and never divides by zero', () => {
    expect(percentOf(1, 3)).toBe(33.3);
    expect(percentOf(4, 0)).toBe(0);
  });

  it('segments carry count and share of the total', () => {
    expect(buildSegments(columns, { total: 8, counts: [6, 2] })).toEqual([
      { id: 1, label: 'Editing', color: 'orange', count: 6, percent: 75 },
      { id: 5, label: 'Pending review', color: 'blue', count: 2, percent: 25 }
    ]);
  });

  it('donut fades the slices that are not in the selected set and keeps the status id on each slice', () => {
    const option: any = buildStatusDonutOption(buildSegments(columns, { total: 8, counts: [6, 2] }), 8, new Set([5]));
    // empty slices are left out, as on the Portfolio overview
    expect((buildStatusDonutOption(buildSegments(columns, { total: 6, counts: [6, 0] }), 6, new Set()) as any).series[0].data).toHaveLength(1);
    const data = option.series[0].data;
    expect(data.map((d: any) => d.statusId)).toEqual([1, 5]);
    expect(data[0].itemStyle.opacity).toBeLessThan(1);
    expect(data[1].itemStyle.opacity).toBe(1);
    expect(option.title.text).toBe('8');
  });

  it('PSB-DD-3: a set of ids highlights every slice in it, and an empty set fades none', () => {
    const three: StatusColumn[] = [...columns, { id: 3, label: 'Submitted', color: 'green' }];
    const segments = buildSegments(three, { total: 9, counts: [6, 2, 1] });
    const opacities = (selected: ReadonlySet<number>) => (buildStatusDonutOption(segments, 9, selected) as any).series[0].data.map((d: any) => d.itemStyle.opacity);
    expect(opacities(new Set([5, 3]))).toEqual([expect.any(Number), 1, 1]);
    expect(opacities(new Set([5, 3]))[0]).toBeLessThan(1);
    expect(opacities(new Set())).toEqual([1, 1, 1]);
  });

  it('every status this page shows has a chart token', () => {
    [1, 2, 3, 4, 5, 6, 7].forEach(id => {
      expect(STATUS_CHART_TOKEN[id]).toMatch(/^--pr-/);
      expect(STATUS_TILE_TOKEN[id]).toMatch(/^--pr-/);
    });
  });

  it('donut paints its slices in palette order when a palette is given, as the Portfolio overview does', () => {
    const option: any = buildStatusDonutOption(buildSegments(columns, { total: 8, counts: [6, 2] }), 8, new Set(), ['deep', 'mid']);
    expect(option.series[0].data.map((d: any) => d.itemStyle.color)).toEqual(['deep', 'mid']);
  });

  it('reads the status of a clicked slice, and nothing from a series id', () => {
    expect(statusIdFromChartEvent({ data: { statusId: 6 } })).toBe(6);
    expect(statusIdFromChartEvent({ seriesId: 'status-7' } as any)).toBeNull();
    expect(statusIdFromChartEvent(null)).toBeNull();
  });
});
