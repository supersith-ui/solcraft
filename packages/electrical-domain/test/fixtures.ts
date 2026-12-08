import { addComponent, connect, createComponent, emptyGraph, type ElectricalGraph, type PortRef } from '../src';
import type { PropertyMap } from '../src';

/** Deterministic id generator for tests. */
export function ids(prefix = 'id') {
  let n = 0;
  return () => `${prefix}-${++n}`;
}

export const panelSpec: PropertyMap = {
  pmax: { value: 550, unit: 'W' },
  voc: { value: 49.6, unit: 'V' },
  vmp: { value: 41.7, unit: 'V' },
  isc: { value: 14.0, unit: 'A' },
  imp: { value: 13.2, unit: 'A' },
};

export const hybridInverterSpec: PropertyMap = {
  inverterType: 'hybrid',
  mpptCount: { value: 1, unit: 'count' },
  maxPvVoltage: { value: 500, unit: 'V' },
  mpptMinVoltage: { value: 120, unit: 'V' },
  mpptMaxVoltage: { value: 450, unit: 'V' },
  mpptMaxCurrent: { value: 16, unit: 'A' },
  batteryVoltageMin: { value: 40, unit: 'V' },
  batteryVoltageMax: { value: 60, unit: 'V' },
  batteryMaxCurrent: { value: 100, unit: 'A' },
  acRatedPower: { value: 5000, unit: 'W' },
  acNominalVoltage: { value: 230, unit: 'V' },
  acFrequency: { value: 50, unit: 'Hz' },
  phases: '1P2W',
};

export const batterySpec: PropertyMap = {
  chemistry: 'lfp',
  nominalVoltage: { value: 51.2, unit: 'V' },
  capacity: { value: 100, unit: 'Ah' },
  maxChargeCurrent: { value: 100, unit: 'A' },
  maxDischargeCurrent: { value: 100, unit: 'A' },
};

export const loadSpec: PropertyMap = {
  ratedPower: { value: 3000, unit: 'W' },
  nominalVoltage: { value: 230, unit: 'V' },
  frequency: { value: 50, unit: 'Hz' },
  phases: '1P2W',
};

export function add(graph: ElectricalGraph, kind: string, id: string, properties?: PropertyMap): ElectricalGraph {
  const c = createComponent(graph, kind, id);
  return addComponent(graph, properties ? { ...c, properties: { ...c.properties, ...properties } } : c);
}

export function wire(graph: ElectricalGraph, id: string, a: PortRef, b: PortRef): ElectricalGraph {
  const r = connect(graph, id, a, b);
  if (!r.ok) throw new Error(`connect failed: ${r.reason}`);
  return r.graph;
}

export const p = (componentId: string, portId: string): PortRef => ({ componentId, portId });

/** The first-demo system: four panels in series into a hybrid inverter, plus battery, load and grid. */
export function demoSystem(panelCount = 4, panel: PropertyMap = panelSpec): ElectricalGraph {
  let g = emptyGraph;
  for (let i = 1; i <= panelCount; i++) g = add(g, 'solar_panel', `pv${i}`, panel);
  for (let i = 1; i < panelCount; i++) g = wire(g, `s${i}`, p(`pv${i}`, 'dc_neg'), p(`pv${i + 1}`, 'dc_pos'));
  g = add(g, 'inverter', 'inv', hybridInverterSpec);
  g = wire(g, 'k-pos', p('pv1', 'dc_pos'), p('inv', 'pv1_pos'));
  g = wire(g, 'k-neg', p(`pv${panelCount}`, 'dc_neg'), p('inv', 'pv1_neg'));
  g = add(g, 'battery', 'bat', batterySpec);
  g = wire(g, 'b-pos', p('bat', 'dc_pos'), p('inv', 'bat_pos'));
  g = wire(g, 'b-neg', p('bat', 'dc_neg'), p('inv', 'bat_neg'));
  g = add(g, 'household_load', 'load', loadSpec);
  g = wire(g, 'l', p('inv', 'ac_load'), p('load', 'ac_in'));
  g = add(g, 'grid_connection', 'grid', { utility: 'CEB', phases: '1P2W' });
  g = wire(g, 'g', p('inv', 'ac_grid'), p('grid', 'ac_grid'));
  return g;
}
