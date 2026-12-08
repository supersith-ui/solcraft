import { validateGraph } from '@solarlab/electrical-domain';
import type { DesignDocument } from '@solarlab/design-schema';
import { describe, expect, it } from 'vitest';
import { portSide, toFlowEdges, toFlowNodes } from './flow';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const doc: DesignDocument = {
  schemaVersion: 1,
  graph: {
    components: [
      {
        id: id(1),
        kind: 'solar_panel',
        kindVersion: 1,
        catalogProductId: null,
        label: 'PV1',
        properties: { voc: { value: 49.6, unit: 'V' } },
      },
      {
        id: id(2),
        kind: 'inverter',
        kindVersion: 1,
        catalogProductId: null,
        label: 'INV1',
        properties: { inverterType: 'grid_tie' },
      },
    ],
    connections: [
      {
        id: id(10),
        source: { componentId: id(1), portId: 'dc_pos' },
        target: { componentId: id(2), portId: 'pv1_pos' },
        cableAssemblyId: null,
      },
      // References a port that a grid-tie inverter does not have.
      {
        id: id(11),
        source: { componentId: id(1), portId: 'dc_neg' },
        target: { componentId: id(2), portId: 'bat_neg' },
        cableAssemblyId: null,
      },
    ],
  },
  layout: { schemaVersion: 1, viewport: { x: 0, y: 0, zoom: 1 }, nodes: { [id(1)]: { x: 10, y: 20 } } },
};

describe('React Flow mapping', () => {
  const findings = validateGraph(doc.graph);

  it('creates one node per component, positioned from the layout', () => {
    const nodes = toFlowNodes(doc, { componentIds: [id(2)], connectionIds: [] }, findings);
    expect(nodes.map((n) => n.id)).toEqual([id(1), id(2)]);
    expect(nodes[0]!.position).toEqual({ x: 10, y: 20 });
    expect(nodes[1]!.selected).toBe(true);
    expect(nodes[0]!.data.component).toBe(doc.graph.components[0]);
  });

  it('exposes typed ports derived from the domain, plus placeholders for missing ports', () => {
    const [, inverter] = toFlowNodes(doc, { componentIds: [], connectionIds: [] }, findings);
    expect(inverter!.data.ports.map((p) => p.id)).toEqual(['pv1_pos', 'pv1_neg', 'ac_grid']);
    expect(inverter!.data.orphanPortIds).toEqual(['bat_neg']);
  });

  it('maps connections to edges by component and port id, and marks errors', () => {
    const edges = toFlowEdges(doc, { componentIds: [], connectionIds: [] }, findings);
    expect(edges[0]).toMatchObject({
      id: id(10),
      source: id(1),
      sourceHandle: 'dc_pos',
      target: id(2),
      targetHandle: 'pv1_pos',
    });
    expect(edges[1]!.data?.severity).toBe('error');
  });

  it('places ports on schematic sides', () => {
    expect(portSide('solar_panel', { id: 'dc_pos', domain: 'DC' })).toBe('left');
    expect(portSide('inverter', { id: 'bat_pos', domain: 'DC' })).toBe('bottom');
    expect(portSide('inverter', { id: 'ac_grid', domain: 'AC' })).toBe('right');
  });
});
