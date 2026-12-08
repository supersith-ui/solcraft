import { describe, expect, it } from 'vitest';
import { connect, duplicateComponents, emptyGraph, getPorts, removeComponents, updateComponent } from '../src';
import { add, demoSystem, ids, p, wire } from './fixtures';

describe('graph commands', () => {
  it('labels new components automatically', () => {
    let g = add(emptyGraph, 'solar_panel', 'a');
    g = add(g, 'solar_panel', 'b');
    expect(g.components.map((c) => c.label)).toEqual(['PV1', 'PV2']);
  });

  it('derives inverter ports from type and MPPT count', () => {
    let g = add(emptyGraph, 'inverter', 'inv', { inverterType: 'grid_tie', mpptCount: { value: 2, unit: 'count' } });
    expect(getPorts(g.components[0]!).map((x) => x.id)).toEqual([
      'pv1_pos',
      'pv1_neg',
      'pv2_pos',
      'pv2_neg',
      'ac_grid',
    ]);
    g = updateComponent(g, 'inv', { properties: { inverterType: 'hybrid' } });
    expect(getPorts(g.components[0]!).map((x) => x.id)).toContain('bat_pos');
  });

  it('refuses only connections it cannot represent', () => {
    let g = add(emptyGraph, 'solar_panel', 'a');
    g = add(g, 'solar_panel', 'b');
    expect(connect(g, 'k', p('a', 'dc_pos'), p('a', 'dc_pos'))).toEqual({ ok: false, reason: 'same_port' });
    expect(connect(g, 'k', p('a', 'dc_pos'), p('a', 'nope'))).toEqual({ ok: false, reason: 'unknown_port' });
    g = wire(g, 'k', p('a', 'dc_neg'), p('b', 'dc_pos'));
    expect(connect(g, 'k2', p('b', 'dc_pos'), p('a', 'dc_neg'))).toEqual({ ok: false, reason: 'duplicate' });
    // Electrically wrong but representable: allowed, validation reports it.
    expect(connect(g, 'k3', p('a', 'dc_pos'), p('a', 'dc_neg')).ok).toBe(true);
  });

  it('removes connections together with their components', () => {
    const g = removeComponents(demoSystem(), ['inv']);
    expect(g.components.find((c) => c.id === 'inv')).toBeUndefined();
    expect(g.connections.some((k) => k.source.componentId === 'inv' || k.target.componentId === 'inv')).toBe(false);
    expect(g.connections.filter((k) => k.id.startsWith('s'))).toHaveLength(3);
  });

  it('duplicates components with internal connections and fresh ids', () => {
    const g = demoSystem();
    const { graph, idMap } = duplicateComponents(g, ['pv1', 'pv2', 'inv'], ids('copy'));
    expect(graph.components).toHaveLength(g.components.length + 3);
    const copies = [...idMap.values()];
    const copiedConnections = graph.connections.filter(
      (k) => copies.includes(k.source.componentId) && copies.includes(k.target.componentId),
    );
    // pv1-pv2 series link and pv1+ to inverter are internal to the selection.
    expect(copiedConnections).toHaveLength(2);
    expect(graph.components.find((c) => c.id === idMap.get('pv1'))?.label).toBe('PV5');
  });

  it('never mutates its input', () => {
    const g = demoSystem();
    const snapshot = JSON.stringify(g);
    updateComponent(g, 'pv1', { label: 'X', properties: { voc: undefined } });
    removeComponents(g, ['pv1']);
    expect(JSON.stringify(g)).toBe(snapshot);
  });
});
