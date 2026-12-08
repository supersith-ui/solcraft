import { describe, expect, it } from 'vitest';
import { validateGraph } from '@solarlab/electrical-domain';
import {
  emptyDocument,
  fromRows,
  loadDesignFromRows,
  parseDesignDocument,
  repairDesign,
  toRows,
  type DesignDocument,
} from '../src';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const panel = (n: number) => ({
  id: uuid(n),
  kind: 'solar_panel',
  kindVersion: 1,
  catalogProductId: null,
  label: `PV${n}`,
  properties: {
    pmax: { value: 550, unit: 'W' },
    voc: { value: 49.6, unit: 'V' },
    vmp: { value: 41.7, unit: 'V' },
    isc: { value: 14, unit: 'A' },
    imp: { value: 13.2, unit: 'A' },
  },
});
const link = (n: number, a: number, ap: string, b: number, bp: string) => ({
  id: uuid(100 + n),
  source: { componentId: uuid(a), portId: ap },
  target: { componentId: uuid(b), portId: bp },
  cableAssemblyId: null,
});

function demoDocument(): DesignDocument {
  return {
    schemaVersion: 1,
    graph: {
      components: [
        panel(1),
        panel(2),
        panel(3),
        panel(4),
        {
          id: uuid(10),
          kind: 'inverter',
          kindVersion: 1,
          catalogProductId: null,
          label: 'INV1',
          properties: {
            inverterType: 'hybrid',
            mpptCount: { value: 1, unit: 'count' },
            maxPvVoltage: { value: 500, unit: 'V' },
          },
        },
      ],
      connections: [
        link(1, 1, 'dc_neg', 2, 'dc_pos'),
        link(2, 2, 'dc_neg', 3, 'dc_pos'),
        link(3, 3, 'dc_neg', 4, 'dc_pos'),
        link(4, 1, 'dc_pos', 10, 'pv1_pos'),
        link(5, 4, 'dc_neg', 10, 'pv1_neg'),
      ],
    },
    layout: {
      schemaVersion: 1,
      viewport: { x: -20, y: 10, zoom: 0.8 },
      nodes: Object.fromEntries([1, 2, 3, 4, 10].map((n) => [uuid(n), { x: n * 200, y: 100 }])),
    },
  };
}

describe('serialization round trip', () => {
  it('document → rows → document is identical', () => {
    const doc = demoDocument();
    const loaded = loadDesignFromRows(JSON.parse(JSON.stringify(toRows(doc))));
    expect(loaded).toEqual({ ok: true, document: doc, findings: [] });
  });

  it('restores the same electrical behaviour (series string still detected)', () => {
    const doc = demoDocument();
    const loaded = loadDesignFromRows(toRows(doc));
    if (!loaded.ok) throw new Error(loaded.error);
    expect(validateGraph(loaded.document.graph)).toEqual(validateGraph(doc.graph));
  });

  it('stores graph and layout separately', () => {
    const rows = toRows(demoDocument());
    expect(rows.components[0]).not.toHaveProperty('x');
    expect(rows.layout).toMatchObject({ nodes: expect.any(Object) });
  });
});

describe('parsing', () => {
  it('accepts the empty document', () => {
    expect(parseDesignDocument(emptyDocument).ok).toBe(true);
  });

  it('rejects documents from a newer schema with a clear message', () => {
    const r = parseDesignDocument({ ...emptyDocument, schemaVersion: 99 });
    expect(r).toEqual({ ok: false, error: expect.stringContaining('newer SolarLab') });
  });

  it('rejects malformed structure', () => {
    const doc = demoDocument();
    const bad = { ...doc, graph: { ...doc.graph, components: [{ ...panel(1), id: 'not-a-uuid' }] } };
    expect(parseDesignDocument(bad).ok).toBe(false);
  });

  it('rejects unexpected keys rather than silently storing them', () => {
    expect(parseDesignDocument({ ...emptyDocument, extra: 1 }).ok).toBe(false);
  });
});

describe('repair on load', () => {
  it('keeps components of unknown kinds with their data', () => {
    const doc = demoDocument();
    const rows = toRows(doc);
    rows.components.push({
      id: uuid(50),
      kind: 'flux_capacitor',
      kind_version: 3,
      catalog_product_id: null,
      label: 'X1',
      properties: { gw: { value: 1.21, unit: 'W' } },
    });
    const loaded = loadDesignFromRows(rows);
    if (!loaded.ok) throw new Error(loaded.error);
    expect(loaded.document.graph.components.find((c) => c.id === uuid(50))?.properties).toEqual({
      gw: { value: 1.21, unit: 'W' },
    });
    expect(validateGraph(loaded.document.graph).map((f) => f.ruleId)).toContain('component.unknown_kind');
  });

  it('removes connections to missing components and reports them', () => {
    const doc = demoDocument();
    const broken = {
      ...doc,
      graph: { ...doc.graph, components: doc.graph.components.filter((c) => c.id !== uuid(4)) },
    };
    const { document, findings } = repairDesign(broken);
    expect(document.graph.connections.map((k) => k.id)).toEqual([uuid(101), uuid(102), uuid(104)]);
    expect(findings.map((f) => f.ruleId)).toEqual(['load.dangling_connection', 'load.dangling_connection']);
  });

  it('places components that have no saved position and drops orphan positions', () => {
    const doc = demoDocument();
    const nodes = { ...doc.layout.nodes, [uuid(77)]: { x: 1, y: 1 } };
    delete nodes[uuid(3)];
    const { document } = repairDesign({ ...doc, layout: { ...doc.layout, nodes } });
    expect(document.layout.nodes[uuid(3)]).toBeDefined();
    expect(document.layout.nodes[uuid(77)]).toBeUndefined();
    const positions = Object.values(document.layout.nodes).map((n) => `${n.x},${n.y}`);
    expect(new Set(positions).size).toBe(positions.length);
  });

  it('resets an unreadable layout without losing the electrical graph', () => {
    const rows = toRows(demoDocument());
    const loaded = loadDesignFromRows({ ...rows, layout: { nonsense: true } });
    if (!loaded.ok) throw new Error(loaded.error);
    expect(loaded.document.graph.components).toHaveLength(5);
    expect(loaded.findings.map((f) => f.ruleId)).toContain('load.layout_reset');
  });

  it('treats a missing layout row as an empty layout', () => {
    const rows = toRows(demoDocument());
    const loaded = loadDesignFromRows({ ...rows, layout: null });
    expect(loaded.ok && Object.keys(loaded.document.layout.nodes)).toHaveLength(5);
  });

  it('fromRows output is plain data', () => {
    expect(JSON.parse(JSON.stringify(fromRows(toRows(demoDocument()))))).toEqual(demoDocument());
  });
});
