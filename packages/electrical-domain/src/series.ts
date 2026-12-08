import { getComponent, getPorts, type ElectricalGraph, type PortRef } from './graph';
import type { Port, StackingGroup } from './ports';
import { add, type Quantity } from './units';

export interface SeriesChain {
  readonly group: StackingGroup;
  /** Ordered from the positive end to the negative end. */
  readonly componentIds: readonly string[];
  readonly connectionIds: readonly string[];
  readonly positiveEnd: PortRef;
  readonly negativeEnd: PortRef;
  /** Sum of member source voltages; undefined when any member's value is unknown. */
  readonly sourceVoltage?: Quantity<'V'>;
  readonly operatingVoltage?: Quantity<'V'>;
  /** Highest member source current (series current is shared; the worst case is used). */
  readonly sourceCurrent?: Quantity<'A'>;
}

export interface SeriesAnalysis {
  readonly chains: readonly SeriesChain[];
  /** Components with a terminal that has more than one series link. */
  readonly branching: readonly string[];
  /** Components that form a closed + to − loop (a short circuit). */
  readonly loops: readonly string[];
}

interface Terminals {
  pos?: Port;
  neg?: Port;
}

function stackTerminals(ports: readonly Port[]): Terminals {
  return {
    pos: ports.find((p) => p.seriesGroup && p.polarity === 'positive'),
    neg: ports.find((p) => p.seriesGroup && p.polarity === 'negative'),
  };
}

function sum<U extends 'V'>(values: (Quantity<U> | undefined)[]): Quantity<U> | undefined {
  if (values.length === 0 || values.some((v) => v === undefined)) return undefined;
  return (values as Quantity<U>[]).reduce((a, b) => add(a, b));
}

/**
 * Finds series chains: components of the same stacking group wired + to −.
 * Only chains with two or more members are returned.
 */
export function analyzeSeries(graph: ElectricalGraph): SeriesAnalysis {
  const terminals = new Map<string, Terminals>();
  for (const c of graph.components) {
    const t = stackTerminals(getPorts(c));
    if (t.pos && t.neg && t.pos.seriesGroup === t.neg.seriesGroup) terminals.set(c.id, t);
  }

  // neg terminal of `from` is wired to pos terminal of `to`.
  const nextOf = new Map<string, { to: string; connectionId: string }[]>();
  const prevOf = new Map<string, string[]>();
  for (const k of graph.connections) {
    for (const [a, b] of [
      [k.source, k.target],
      [k.target, k.source],
    ] as const) {
      if (a.componentId === b.componentId) continue;
      const ta = terminals.get(a.componentId);
      const tb = terminals.get(b.componentId);
      if (!ta || !tb || ta.neg?.seriesGroup !== tb.pos?.seriesGroup) continue;
      if (a.portId === ta.neg?.id && b.portId === tb.pos?.id) {
        nextOf.set(a.componentId, [...(nextOf.get(a.componentId) ?? []), { to: b.componentId, connectionId: k.id }]);
        prevOf.set(b.componentId, [...(prevOf.get(b.componentId) ?? []), a.componentId]);
      }
    }
  }

  const branching = [...terminals.keys()].filter(
    (id) => (nextOf.get(id)?.length ?? 0) > 1 || (prevOf.get(id)?.length ?? 0) > 1,
  );
  const branchingSet = new Set(branching);

  const chains: SeriesChain[] = [];
  const visited = new Set<string>();
  for (const start of terminals.keys()) {
    if ((prevOf.get(start)?.length ?? 0) > 0 || !nextOf.has(start)) continue;
    const ids = [start];
    const connectionIds: string[] = [];
    let current = start;
    let broken = branchingSet.has(start);
    while (nextOf.get(current)?.length === 1 && !visited.has(current)) {
      visited.add(current);
      const link = nextOf.get(current)![0]!;
      connectionIds.push(link.connectionId);
      current = link.to;
      ids.push(current);
      if (branchingSet.has(current)) broken = true;
    }
    visited.add(current);
    if (broken || ids.length < 2) continue;
    const first = terminals.get(ids[0]!)!;
    const last = terminals.get(ids[ids.length - 1]!)!;
    const members = ids.map((id) => terminals.get(id)!.pos!);
    const currents = members.map((p) => p.sourceCurrent);
    chains.push({
      group: first.pos!.seriesGroup!,
      componentIds: ids,
      connectionIds,
      positiveEnd: { componentId: ids[0]!, portId: first.pos!.id },
      negativeEnd: { componentId: ids[ids.length - 1]!, portId: last.neg!.id },
      sourceVoltage: sum(members.map((p) => p.sourceVoltage)),
      operatingVoltage: sum(members.map((p) => p.sourceOperatingVoltage)),
      sourceCurrent: currents.some((c) => c === undefined)
        ? undefined
        : (currents as Quantity<'A'>[]).reduce((a, b) => (b.value > a.value ? b : a)),
    });
  }

  // Anything still linked but never reached from a chain start sits on a closed loop.
  const loops = [...nextOf.keys()].filter((id) => !visited.has(id) && !branchingSet.has(id));
  return { chains, branching, loops: loops.filter((id) => getComponent(graph, id)) };
}
