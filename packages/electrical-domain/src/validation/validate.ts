import { getKindDefinition } from '../kinds';
import {
  getComponent,
  getPorts,
  samePortRef,
  type ComponentInstance,
  type Connection,
  type ElectricalGraph,
  type PortRef,
} from '../graph';
import type { Port } from '../ports';
import { checkProperty } from '../properties';
import { analyzeSeries, type SeriesChain } from '../series';
import { formatQuantity, type Quantity } from '../units';
import { makeFinding, sortFindings, type Finding } from './findings';

/**
 * Validation never proves a design is safe. It reports what it could check,
 * what failed, and what it could not verify because specs are missing.
 */
export function validateGraph(graph: ElectricalGraph): Finding[] {
  const findings: Finding[] = [];
  const series = analyzeSeries(graph);
  findings.push(...componentFindings(graph));
  findings.push(...seriesFindings(graph, series));
  for (const connection of graph.connections) {
    findings.push(...connectionFindings(graph, connection, series.chains));
  }
  findings.push(...unconnectedFindings(graph));
  return sortFindings(dedupe(findings));
}

function dedupe(findings: Finding[]): Finding[] {
  const seen = new Set<string>();
  return findings.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
}

const label = (c: ComponentInstance | undefined) => c?.label ?? 'unknown component';

function componentFindings(graph: ElectricalGraph): Finding[] {
  const out: Finding[] = [];
  for (const c of graph.components) {
    const def = getKindDefinition(c.kind);
    if (!def) {
      out.push(
        makeFinding({
          ruleId: 'component.unknown_kind',
          ruleVersion: 1,
          severity: 'error',
          componentIds: [c.id],
          connectionIds: [],
          message: `${c.label}: component type "${c.kind}" is not supported by this version of SolarLab.`,
          evidence: { kind: c.kind },
          remediation: 'Replace it with a supported component. Its data has been kept unchanged.',
        }),
      );
      continue;
    }
    const missing: string[] = [];
    for (const prop of def.properties) {
      const issue = checkProperty(prop, c.properties[prop.key]);
      if (!issue) continue;
      if (issue.kind === 'missing') missing.push(prop.label);
      else
        out.push(
          makeFinding({
            ruleId: 'component.property_invalid',
            ruleVersion: 1,
            severity: 'error',
            componentIds: [c.id],
            connectionIds: [],
            message: `${c.label}: ${prop.label} is invalid (${issue.reason}).`,
            evidence: { property: prop.key },
            remediation: 'Correct the value from the equipment datasheet.',
          }),
        );
    }
    if (missing.length > 0) {
      out.push(
        makeFinding({
          ruleId: 'component.spec_missing',
          ruleVersion: 1,
          severity: 'unverified',
          componentIds: [c.id],
          connectionIds: [],
          message: `${c.label}: ${missing.length} specification${missing.length > 1 ? 's' : ''} missing, so related checks cannot be verified.`,
          evidence: { missing: missing.join(', ') },
          remediation: 'Enter the missing values from the manufacturer datasheet.',
        }),
      );
    }
  }
  return out;
}

function seriesFindings(graph: ElectricalGraph, series: ReturnType<typeof analyzeSeries>): Finding[] {
  const out: Finding[] = [];
  if (series.loops.length > 0) {
    out.push(
      makeFinding({
        ruleId: 'series.loop',
        ruleVersion: 1,
        severity: 'critical',
        componentIds: series.loops,
        connectionIds: [],
        message: 'Series connections form a closed loop, which short-circuits the sources.',
        evidence: { members: series.loops.map((id) => label(getComponent(graph, id))).join(', ') },
        remediation: 'Break the loop so the string has one free + end and one free − end.',
      }),
    );
  }
  if (series.branching.length > 0) {
    out.push(
      makeFinding({
        ruleId: 'series.branching',
        ruleVersion: 1,
        severity: 'warning',
        componentIds: series.branching,
        connectionIds: [],
        message: 'A series terminal is wired to more than one module, so the string voltage cannot be determined.',
        evidence: { members: series.branching.map((id) => label(getComponent(graph, id))).join(', ') },
        remediation:
          'Wire each + terminal to exactly one − terminal within a string; parallel strings at the inverter or a combiner.',
      }),
    );
  }
  for (const chain of series.chains) {
    const ports = chain.componentIds.map((id) =>
      getPorts(getComponent(graph, id)!).find((p) => p.polarity === 'positive')!,
    );
    // Only known values are compared; missing specs are already reported as Unverified.
    const distinct = (pick: (p: Port) => Quantity | undefined) =>
      new Set(
        ports
          .map(pick)
          .filter((q): q is Quantity => q !== undefined)
          .map((q) => q.value),
      ).size > 1;
    if (distinct((p) => p.sourceVoltage) || distinct((p) => p.sourceCurrent)) {
      out.push(
        makeFinding({
          ruleId: 'series.mismatch',
          ruleVersion: 1,
          severity: 'warning',
          componentIds: chain.componentIds,
          connectionIds: [],
          message: 'Modules in this series string have different specifications; the weakest module limits the string.',
          evidence: { members: chain.componentIds.map((id) => label(getComponent(graph, id))).join(', ') },
          remediation: 'Use identical modules within one string.',
        }),
      );
    }
  }
  return out;
}

interface SourceView {
  readonly voltage?: Quantity<'V'>;
  readonly operatingVoltage?: Quantity<'V'>;
  readonly current?: Quantity<'A'>;
  readonly description: string;
  readonly chain?: SeriesChain;
}

/** What a terminal presents as a source: a whole series string at its ends, else the port itself. */
function sourceAt(graph: ElectricalGraph, ref: PortRef, port: Port, chains: readonly SeriesChain[]): SourceView {
  const chain = chains.find((c) => samePortRef(c.positiveEnd, ref) || samePortRef(c.negativeEnd, ref));
  const component = getComponent(graph, ref.componentId);
  if (chain) {
    return {
      voltage: chain.sourceVoltage,
      operatingVoltage: chain.operatingVoltage,
      current: chain.sourceCurrent,
      description: `series string of ${chain.componentIds.length} (${chain.componentIds
        .map((id) => label(getComponent(graph, id)))
        .join(', ')})`,
      chain,
    };
  }
  return {
    voltage: port.sourceVoltage,
    operatingVoltage: port.sourceOperatingVoltage,
    current: port.sourceCurrent,
    description: label(component),
  };
}

function connectionFindings(graph: ElectricalGraph, k: Connection, chains: readonly SeriesChain[]): Finding[] {
  const a = getComponent(graph, k.source.componentId);
  const b = getComponent(graph, k.target.componentId);
  const pa = a ? getPorts(a).find((p) => p.id === k.source.portId) : undefined;
  const pb = b ? getPorts(b).find((p) => p.id === k.target.portId) : undefined;
  const ids = { componentIds: [a?.id, b?.id].filter((x): x is string => !!x), connectionIds: [k.id] };
  const name = `${label(a)} ${pa?.name ?? k.source.portId} → ${label(b)} ${pb?.name ?? k.target.portId}`;
  const f = (
    severity: Finding['severity'],
    ruleId: string,
    message: string,
    remediation: string,
    evidence: Record<string, string> = {},
  ) => makeFinding({ ruleId, ruleVersion: 1, severity, ...ids, message: `${name}: ${message}`, evidence, remediation });

  if (!a || !b || !pa || !pb) {
    if ((a && !getKindDefinition(a.kind)) || (b && !getKindDefinition(b.kind))) return [];
    return [
      f(
        'error',
        'connection.dangling',
        'refers to a component or port that does not exist.',
        'Delete this connection and reconnect the components.',
        {
          source: `${k.source.componentId}/${k.source.portId}`,
          target: `${k.target.componentId}/${k.target.portId}`,
        },
      ),
    ];
  }

  if (pa.domain !== pb.domain) {
    return [
      f(
        'error',
        'connection.domain_mismatch',
        `connects a ${pa.domain} port to a ${pb.domain} port.`,
        'DC and AC circuits must be linked through an inverter, never wired directly.',
      ),
    ];
  }

  if (a.id === b.id) {
    const shorted = pa.polarity && pb.polarity && pa.polarity !== pb.polarity;
    return [
      f(
        shorted ? 'critical' : 'error',
        'connection.self',
        shorted ? 'short-circuits the component’s own terminals.' : 'connects a component to itself.',
        'Remove this connection.',
      ),
    ];
  }

  const out: Finding[] = [];
  const stacked =
    (pa.polarity !== pb.polarity && pa.seriesGroup !== undefined && pa.seriesGroup === pb.seriesGroup) ||
    (pa.polarity === pb.polarity && pa.parallelGroup !== undefined && pa.parallelGroup === pb.parallelGroup);

  if (pa.domain === 'DC' && pa.polarity && pb.polarity && pa.polarity !== pb.polarity && !stacked) {
    out.push(
      f(
        'error',
        'connection.polarity',
        'connects a positive terminal to a negative terminal.',
        'Connect + to + and − to −. Only identical sources (modules, battery modules) may be wired + to − in series.',
      ),
    );
  }

  if (!stacked) {
    if (pa.direction === 'output' && pb.direction === 'output') {
      out.push(
        f(
          'warning',
          'connection.direction',
          'connects two outputs.',
          'Connect outputs to inputs, or use components that support being combined.',
        ),
      );
    } else if (pa.direction === 'input' && pb.direction === 'input') {
      out.push(
        f(
          'warning',
          'connection.direction',
          'connects two inputs; nothing supplies energy here.',
          'Connect each input to a source or output.',
        ),
      );
    }
  }

  if (pa.domain === 'AC') out.push(...acChecks(pa, pb, f));
  else if (!stacked) out.push(...dcChecks(graph, k, pa, pb, chains, f));
  return out;
}

type MakeFinding = (
  severity: Finding['severity'],
  ruleId: string,
  message: string,
  remediation: string,
  evidence?: Record<string, string>,
) => Finding;

function acChecks(pa: Port, pb: Port, f: MakeFinding): Finding[] {
  const out: Finding[] = [];
  if (!pa.phases || !pb.phases) {
    out.push(
      f(
        'unverified',
        'connection.ac_phases',
        'phase configuration is not specified on both ends.',
        'Set the phase configuration on both components.',
      ),
    );
  } else if (pa.phases !== pb.phases) {
    out.push(
      f(
        'error',
        'connection.ac_phases',
        `phase configurations differ (${pa.phases} vs ${pb.phases}).`,
        'Use equipment with matching phase configuration.',
      ),
    );
  }
  if (!pa.nominalVoltage || !pb.nominalVoltage) {
    out.push(
      f(
        'unverified',
        'connection.ac_voltage',
        'nominal AC voltage is not specified on both ends.',
        'Enter the nominal AC voltage of both components.',
      ),
    );
  } else if (
    Math.abs(pa.nominalVoltage.value - pb.nominalVoltage.value) >
    0.05 * Math.max(pa.nominalVoltage.value, pb.nominalVoltage.value)
  ) {
    out.push(
      f(
        'error',
        'connection.ac_voltage',
        'nominal AC voltages differ by more than 5%.',
        'Use equipment rated for the same AC voltage.',
        {
          source: formatQuantity(pa.nominalVoltage),
          target: formatQuantity(pb.nominalVoltage),
        },
      ),
    );
  }
  if (!pa.frequency || !pb.frequency) {
    out.push(
      f(
        'unverified',
        'connection.ac_frequency',
        'AC frequency is not specified on both ends.',
        'Enter the rated frequency of both components.',
      ),
    );
  } else if (pa.frequency.value !== pb.frequency.value) {
    out.push(
      f('error', 'connection.ac_frequency', 'AC frequencies differ.', 'Use equipment rated for the same frequency.', {
        source: formatQuantity(pa.frequency),
        target: formatQuantity(pb.frequency),
      }),
    );
  }
  return out;
}

function dcChecks(
  graph: ElectricalGraph,
  k: Connection,
  pa: Port,
  pb: Port,
  chains: readonly SeriesChain[],
  f: MakeFinding,
): Finding[] {
  // Identify which end supplies energy; the other end's limits are checked against it.
  let sourceRef: PortRef, sourcePort: Port, sink: Port;
  if (pa.role === 'source' && pb.role !== 'source') [sourceRef, sourcePort, sink] = [k.source, pa, pb];
  else if (pb.role === 'source' && pa.role !== 'source') [sourceRef, sourcePort, sink] = [k.target, pb, pa];
  else return [];

  const src = sourceAt(graph, sourceRef, sourcePort, chains);
  const out: Finding[] = [];
  const stcNote = 'STC values; cold-temperature Voc rise is not yet included';
  const max = sink.voltageLimits?.max;
  const min = sink.voltageLimits?.min;

  if (!src.voltage || (!max && !min)) {
    out.push(
      f(
        'unverified',
        'connection.dc_voltage',
        'voltage compatibility cannot be verified because specifications are missing.',
        'Enter the source voltage and the input voltage limits from the datasheets.',
        {
          source: src.voltage ? formatQuantity(src.voltage) : 'unknown',
          limit: max ? formatQuantity(max) : 'unknown',
        },
      ),
    );
  } else {
    if (max && src.voltage.value > max.value) {
      out.push(
        f(
          'error',
          'connection.dc_voltage',
          `${src.description} supplies ${formatQuantity(src.voltage)}, above the ${formatQuantity(max)} maximum.`,
          'Reduce the number of modules in series or choose equipment with a higher voltage rating.',
          {
            sourceVoltage: formatQuantity(src.voltage),
            maximum: formatQuantity(max),
            basis: src.chain ? stcNote : 'rated values',
          },
        ),
      );
    } else if (max && src.chain?.group === 'pv' && src.voltage.value > 0.9 * max.value) {
      out.push(
        f(
          'warning',
          'connection.dc_voltage_margin',
          `string Voc ${formatQuantity(src.voltage)} is within 10% of the ${formatQuantity(max)} maximum; cold mornings raise Voc.`,
          'Check the temperature-corrected Voc, or remove a module from the string.',
          {
            sourceVoltage: formatQuantity(src.voltage),
            maximum: formatQuantity(max),
            basis: stcNote,
          },
        ),
      );
    }
    if (min && src.voltage.value < min.value) {
      out.push(
        f(
          'error',
          'connection.dc_voltage',
          `${src.description} supplies ${formatQuantity(src.voltage)}, below the ${formatQuantity(min)} minimum.`,
          'Use a source whose voltage is within the input range.',
          {
            sourceVoltage: formatQuantity(src.voltage),
            minimum: formatQuantity(min),
          },
        ),
      );
    }
  }

  if (sink.mpptRange) {
    const { min: lo, max: hi } = sink.mpptRange;
    if (!src.operatingVoltage || !lo || !hi) {
      out.push(
        f(
          'unverified',
          'connection.mppt_range',
          'MPPT range fit cannot be verified because specifications are missing.',
          'Enter module Vmp and the inverter MPPT range.',
        ),
      );
    } else if (src.operatingVoltage.value < lo.value || src.operatingVoltage.value > hi.value) {
      out.push(
        f(
          'warning',
          'connection.mppt_range',
          `operating voltage ${formatQuantity(src.operatingVoltage)} is outside the MPPT range ${formatQuantity(lo)}–${formatQuantity(hi)}.`,
          'Adjust the number of modules in series so Vmp sits inside the MPPT range.',
          {
            operatingVoltage: formatQuantity(src.operatingVoltage),
            mpptRange: `${formatQuantity(lo)}–${formatQuantity(hi)}`,
          },
        ),
      );
    }
    if (!src.current || !sink.maxCurrent) {
      out.push(
        f(
          'unverified',
          'connection.dc_current',
          'input current cannot be verified because specifications are missing.',
          'Enter module Isc and the inverter maximum input current.',
        ),
      );
    } else if (src.current.value > sink.maxCurrent.value) {
      out.push(
        f(
          'warning',
          'connection.dc_current',
          `source current ${formatQuantity(src.current)} exceeds the ${formatQuantity(sink.maxCurrent)} input limit.`,
          'Check the inverter’s maximum short-circuit input current; split strings across MPPTs if needed.',
          {
            sourceCurrent: formatQuantity(src.current),
            maximum: formatQuantity(sink.maxCurrent),
          },
        ),
      );
    }
  }
  return out;
}

function unconnectedFindings(graph: ElectricalGraph): Finding[] {
  const used = new Set(
    graph.connections.flatMap((k) => [
      `${k.source.componentId}/${k.source.portId}`,
      `${k.target.componentId}/${k.target.portId}`,
    ]),
  );
  const out: Finding[] = [];
  for (const c of graph.components) {
    const open = getPorts(c).filter((p) => p.expectsConnection && !used.has(`${c.id}/${p.id}`));
    if (open.length === 0) continue;
    out.push(
      makeFinding({
        ruleId: 'port.unconnected',
        ruleVersion: 1,
        severity: 'info',
        componentIds: [c.id],
        connectionIds: [],
        message: `${c.label}: ${open.map((p) => p.name).join(', ')} not connected.`,
        evidence: { ports: open.map((p) => p.id).join(', ') },
        remediation: 'Connect the port, or remove the component if it is not needed.',
      }),
    );
  }
  return out;
}
