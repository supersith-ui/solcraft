import { getKindDefinition } from './kinds';
import type { Port } from './ports';
import type { PropertyMap, PropertyValue } from './properties';

export interface ComponentInstance {
  /** UUID, stable across project versions. */
  readonly id: string;
  readonly kind: string;
  readonly kindVersion: number;
  readonly catalogProductId: string | null;
  readonly label: string;
  readonly properties: PropertyMap;
}

export interface PortRef {
  readonly componentId: string;
  readonly portId: string;
}

export interface Connection {
  readonly id: string;
  readonly source: PortRef;
  readonly target: PortRef;
  /** Reserved for the cable milestone. A connection is not a cable. */
  readonly cableAssemblyId: string | null;
}

/** The authoritative electrical topology. Has no notion of position or styling. */
export interface ElectricalGraph {
  readonly components: readonly ComponentInstance[];
  readonly connections: readonly Connection[];
}

export const emptyGraph: ElectricalGraph = { components: [], connections: [] };

export function getComponent(graph: ElectricalGraph, id: string): ComponentInstance | undefined {
  return graph.components.find((c) => c.id === id);
}

/** Ports of a component, derived from its kind and current properties. Unknown kinds have none. */
export function getPorts(component: ComponentInstance): readonly Port[] {
  return getKindDefinition(component.kind)?.ports(component.properties) ?? [];
}

export function getPort(graph: ElectricalGraph, ref: PortRef): Port | undefined {
  const component = getComponent(graph, ref.componentId);
  return component ? getPorts(component).find((p) => p.id === ref.portId) : undefined;
}

export function samePortRef(a: PortRef, b: PortRef): boolean {
  return a.componentId === b.componentId && a.portId === b.portId;
}

/** Next free automatic label for a kind, e.g. PV3 when PV1 and PV2 exist. */
export function nextLabel(graph: ElectricalGraph, kind: string): string {
  const prefix = getKindDefinition(kind)?.labelPrefix ?? 'X';
  const used = new Set(graph.components.map((c) => c.label));
  for (let i = 1; ; i++) {
    const candidate = `${prefix}${i}`;
    if (!used.has(candidate)) return candidate;
  }
}

export function createComponent(graph: ElectricalGraph, kind: string, id: string): ComponentInstance {
  const def = getKindDefinition(kind);
  if (!def) throw new Error(`Unknown component kind: ${kind}`);
  return {
    id,
    kind,
    kindVersion: def.version,
    catalogProductId: null,
    label: nextLabel(graph, kind),
    properties: { ...def.defaults },
  };
}

// ---- Commands. Each returns a new graph and never mutates its input. ----

export function addComponent(graph: ElectricalGraph, component: ComponentInstance): ElectricalGraph {
  if (getComponent(graph, component.id)) throw new Error(`Duplicate component id: ${component.id}`);
  return { ...graph, components: [...graph.components, component] };
}

export function updateComponent(
  graph: ElectricalGraph,
  id: string,
  changes: { label?: string; properties?: Record<string, PropertyValue | undefined> },
): ElectricalGraph {
  return {
    ...graph,
    components: graph.components.map((c) => {
      if (c.id !== id) return c;
      let properties = c.properties;
      if (changes.properties) {
        const next: Record<string, PropertyValue> = { ...c.properties };
        for (const [key, value] of Object.entries(changes.properties)) {
          if (value === undefined) delete next[key];
          else next[key] = value;
        }
        properties = next;
      }
      return { ...c, label: changes.label ?? c.label, properties };
    }),
  };
}

/** Removes components and every connection that touches them. */
export function removeComponents(graph: ElectricalGraph, ids: readonly string[]): ElectricalGraph {
  const remove = new Set(ids);
  return {
    components: graph.components.filter((c) => !remove.has(c.id)),
    connections: graph.connections.filter(
      (k) => !remove.has(k.source.componentId) && !remove.has(k.target.componentId),
    ),
  };
}

export type ConnectResult =
  | { readonly ok: true; readonly graph: ElectricalGraph; readonly connection: Connection }
  | { readonly ok: false; readonly reason: 'same_port' | 'duplicate' | 'unknown_port' };

/**
 * Adds a connection. Electrically incompatible connections are still added:
 * validation reports them as findings so the user sees exactly what they drew.
 * Only connections the graph cannot represent are refused.
 */
export function connect(graph: ElectricalGraph, id: string, source: PortRef, target: PortRef): ConnectResult {
  if (samePortRef(source, target)) return { ok: false, reason: 'same_port' };
  if (!getPort(graph, source) || !getPort(graph, target)) return { ok: false, reason: 'unknown_port' };
  const duplicate = graph.connections.some(
    (k) =>
      (samePortRef(k.source, source) && samePortRef(k.target, target)) ||
      (samePortRef(k.source, target) && samePortRef(k.target, source)),
  );
  if (duplicate) return { ok: false, reason: 'duplicate' };
  const connection: Connection = { id, source, target, cableAssemblyId: null };
  return { ok: true, graph: { ...graph, connections: [...graph.connections, connection] }, connection };
}

export function removeConnections(graph: ElectricalGraph, ids: readonly string[]): ElectricalGraph {
  const remove = new Set(ids);
  return { ...graph, connections: graph.connections.filter((k) => !remove.has(k.id)) };
}

/**
 * Copies components and the connections that run between them.
 * `newId` supplies fresh ids so the function stays deterministic in tests.
 */
export function duplicateComponents(
  graph: ElectricalGraph,
  ids: readonly string[],
  newId: () => string,
): { graph: ElectricalGraph; idMap: ReadonlyMap<string, string> } {
  const idMap = new Map<string, string>();
  let next = graph;
  for (const id of ids) {
    const original = getComponent(graph, id);
    if (!original) continue;
    const copyId = newId();
    idMap.set(id, copyId);
    next = addComponent(next, { ...original, id: copyId, label: nextLabel(next, original.kind) });
  }
  const internal = graph.connections.filter((k) => idMap.has(k.source.componentId) && idMap.has(k.target.componentId));
  next = {
    ...next,
    connections: [
      ...next.connections,
      ...internal.map((k) => ({
        ...k,
        id: newId(),
        source: { ...k.source, componentId: idMap.get(k.source.componentId)! },
        target: { ...k.target, componentId: idMap.get(k.target.componentId)! },
      })),
    ],
  };
  return { graph: next, idMap };
}
