import {
  getKindDefinition,
  getPorts,
  type ComponentInstance,
  type Finding,
  type Port,
  type Severity,
} from '@solarlab/electrical-domain';
import type { DesignDocument } from '@solarlab/design-schema';
import type { Edge, Node } from '@xyflow/react';
import type { Selection } from './store';

/**
 * Maps the DesignDocument to React Flow nodes and edges. React Flow objects are
 * a disposable view: they are rebuilt from the document and never saved.
 */

export type Side = 'left' | 'right' | 'top' | 'bottom';

export interface ComponentNodeData extends Record<string, unknown> {
  component: ComponentInstance;
  kindLabel: string;
  known: boolean;
  ports: readonly Port[];
  /** Port ids referenced by connections but not offered by the component (e.g. after a type change). */
  orphanPortIds: readonly string[];
  severity?: Severity;
  summary: string;
}

export type ComponentNode = Node<ComponentNodeData, 'component'>;

export interface ConnectionEdgeData extends Record<string, unknown> {
  severity?: Severity;
}

export type ConnectionEdge = Edge<ConnectionEdgeData>;

const severityRank: Record<Severity, number> = { critical: 0, error: 1, warning: 2, unverified: 3, info: 4 };

function worst(a: Severity | undefined, b: Severity): Severity {
  return a === undefined || severityRank[b] < severityRank[a] ? b : a;
}

export function indexFindings(findings: readonly Finding[]) {
  const byComponent = new Map<string, Severity>();
  const byConnection = new Map<string, Severity>();
  for (const f of findings) {
    if (f.severity === 'info') continue;
    for (const id of f.componentIds) byComponent.set(id, worst(byComponent.get(id), f.severity));
    for (const id of f.connectionIds) byConnection.set(id, worst(byConnection.get(id), f.severity));
  }
  return { byComponent, byConnection };
}

/** Which side of the symbol each port sits on, chosen to keep schematics readable. */
export function portSide(kind: string, port: Pick<Port, 'id' | 'domain'>): Side {
  switch (kind) {
    case 'solar_panel':
    case 'pv_string':
      return port.id === 'dc_pos' ? 'left' : 'right';
    case 'inverter':
      if (port.id.startsWith('pv')) return 'left';
      if (port.id.startsWith('bat')) return 'bottom';
      return 'right';
    case 'battery':
      return 'top';
    default:
      return 'left';
  }
}

function fmt(c: ComponentInstance, key: string, prefix = ''): string | undefined {
  const v = c.properties[key];
  return v && typeof v === 'object'
    ? `${prefix}${Math.round(v.value * 100) / 100}${v.unit === 'count' ? '' : ` ${v.unit}`}`
    : undefined;
}

/** One-line spec summary shown on the node, e.g. "550 W · Voc 49.6 V". */
export function summarize(c: ComponentInstance): string {
  const parts: (string | undefined)[] = (() => {
    switch (c.kind) {
      case 'solar_panel':
        return [fmt(c, 'pmax'), fmt(c, 'voc', 'Voc ')];
      case 'pv_string':
        return [fmt(c, 'modulesInSeries', '× '), fmt(c, 'modulePmax')];
      case 'inverter':
        return [
          fmt(c, 'acRatedPower'),
          typeof c.properties.inverterType === 'string' ? c.properties.inverterType.replace('_', '-') : undefined,
        ];
      case 'battery':
        return [fmt(c, 'nominalVoltage'), fmt(c, 'capacity')];
      case 'household_load':
        return [fmt(c, 'ratedPower')];
      case 'grid_connection':
        return [typeof c.properties.utility === 'string' ? c.properties.utility : undefined, fmt(c, 'nominalVoltage')];
      default:
        return [];
    }
  })();
  const text = parts.filter(Boolean).join(' · ');
  return text || 'Specs not entered';
}

export function toFlowNodes(doc: DesignDocument, selection: Selection, findings: readonly Finding[]): ComponentNode[] {
  const { byComponent } = indexFindings(findings);
  const selected = new Set(selection.componentIds);
  const referenced = new Map<string, Set<string>>();
  for (const k of doc.graph.connections) {
    for (const end of [k.source, k.target]) {
      if (!referenced.has(end.componentId)) referenced.set(end.componentId, new Set());
      referenced.get(end.componentId)!.add(end.portId);
    }
  }
  return doc.graph.components.map((c) => {
    const def = getKindDefinition(c.kind);
    const ports = getPorts(c);
    const portIds = new Set(ports.map((p) => p.id));
    const orphanPortIds = [...(referenced.get(c.id) ?? [])].filter((id) => !portIds.has(id));
    return {
      id: c.id,
      type: 'component',
      position: doc.layout.nodes[c.id] ?? { x: 0, y: 0 },
      selected: selected.has(c.id),
      data: {
        component: c,
        kindLabel: def?.label ?? `Unknown (${c.kind})`,
        known: def !== undefined,
        ports,
        orphanPortIds,
        severity: byComponent.get(c.id),
        summary: summarize(c),
      },
    };
  });
}

const severityStroke: Partial<Record<Severity, string>> = {
  critical: 'var(--destructive)',
  error: 'var(--destructive)',
};

export function toFlowEdges(doc: DesignDocument, selection: Selection, findings: readonly Finding[]): ConnectionEdge[] {
  const { byConnection } = indexFindings(findings);
  const selected = new Set(selection.connectionIds);
  const components = new Map(doc.graph.components.map((c) => [c.id, c]));
  return doc.graph.connections.map((k) => {
    const sourceComponent = components.get(k.source.componentId);
    const port = sourceComponent ? getPorts(sourceComponent).find((p) => p.id === k.source.portId) : undefined;
    const severity = byConnection.get(k.id);
    const base =
      port?.domain === 'AC'
        ? 'var(--ac)'
        : port?.polarity === 'positive'
          ? 'var(--dc-positive)'
          : port?.polarity === 'negative'
            ? 'var(--dc-negative)'
            : 'var(--muted-foreground)';
    const broken = severity === 'critical' || severity === 'error';
    return {
      id: k.id,
      source: k.source.componentId,
      sourceHandle: k.source.portId,
      target: k.target.componentId,
      targetHandle: k.target.portId,
      type: 'smoothstep',
      selected: selected.has(k.id),
      data: { severity },
      style: {
        stroke: severityStroke[severity ?? 'info'] ?? base,
        strokeWidth: 2.25,
        strokeDasharray: broken ? '6 4' : undefined,
      },
    };
  });
}
