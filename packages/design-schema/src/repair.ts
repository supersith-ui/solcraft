import { getComponent, makeFinding, type Finding } from '@solarlab/electrical-domain';
import type { DesignDocument, VisualLayout } from './schema';

const GRID = { columns: 6, dx: 220, dy: 180, x0: 40, y0: 40 };

/** Finds a free grid slot so auto-placed nodes do not stack on top of each other. */
export function freeSlot(nodes: VisualLayout['nodes'], seed = 0): { x: number; y: number } {
  const taken = Object.values(nodes);
  for (let i = seed; ; i++) {
    const x = GRID.x0 + (i % GRID.columns) * GRID.dx;
    const y = GRID.y0 + Math.floor(i / GRID.columns) * GRID.dy;
    if (!taken.some((n) => Math.abs(n.x - x) < GRID.dx / 2 && Math.abs(n.y - y) < GRID.dy / 2)) return { x, y };
  }
}

/**
 * Makes a structurally valid document safe to load. It keeps user data that can
 * still be shown (unknown kinds, invalid values, connections to missing ports are
 * left for validation to report) and removes only what cannot be represented.
 */
export function repairDesign(doc: DesignDocument): { document: DesignDocument; findings: Finding[] } {
  const findings: Finding[] = [];

  const seen = new Set<string>();
  const components = doc.graph.components.filter((c) => {
    if (seen.has(c.id)) {
      findings.push(
        makeFinding({
          ruleId: 'load.duplicate_component',
          ruleVersion: 1,
          severity: 'error',
          componentIds: [c.id],
          connectionIds: [],
          message: `${c.label}: a second component with the same id was found and skipped.`,
          evidence: { id: c.id },
          remediation: 'Re-add the component if it is missing.',
        }),
      );
      return false;
    }
    seen.add(c.id);
    return true;
  });
  const graphSoFar = { components, connections: [] };

  const seenConnections = new Set<string>();
  const connections = doc.graph.connections.filter((k) => {
    const missing = [k.source.componentId, k.target.componentId].filter((id) => !getComponent(graphSoFar, id));
    if (missing.length > 0) {
      findings.push(
        makeFinding({
          ruleId: 'load.dangling_connection',
          ruleVersion: 1,
          severity: 'error',
          componentIds: [],
          connectionIds: [k.id],
          message: 'A saved connection referred to a component that no longer exists and was removed.',
          evidence: { missingComponents: missing.join(', ') },
          remediation: 'Reconnect the affected components.',
        }),
      );
      return false;
    }
    if (seenConnections.has(k.id)) return false;
    seenConnections.add(k.id);
    return true;
  });

  const nodes: Record<string, { x: number; y: number }> = {};
  for (const c of components) {
    const pos = doc.layout.nodes[c.id];
    if (pos) nodes[c.id] = pos;
  }
  for (const c of components) {
    if (!nodes[c.id]) nodes[c.id] = freeSlot(nodes);
  }

  return {
    document: { ...doc, graph: { components, connections }, layout: { ...doc.layout, nodes } },
    findings,
  };
}
