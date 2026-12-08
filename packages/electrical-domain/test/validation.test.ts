import { describe, expect, it } from 'vitest';
import { analyzeSeries, emptyGraph, validateGraph, type Finding } from '../src';
import { add, batterySpec, demoSystem, hybridInverterSpec, loadSpec, p, panelSpec, wire } from './fixtures';

const rules = (findings: Finding[]) => findings.map((f) => `${f.severity}:${f.ruleId}`);

describe('series detection', () => {
  it('finds four panels wired + to − as one string with summed voltage', () => {
    const { chains, branching, loops } = analyzeSeries(demoSystem());
    expect(branching).toEqual([]);
    expect(loops).toEqual([]);
    expect(chains).toHaveLength(1);
    expect(chains[0]!.componentIds).toEqual(['pv1', 'pv2', 'pv3', 'pv4']);
    expect(chains[0]!.sourceVoltage?.value).toBeCloseTo(198.4);
    expect(chains[0]!.operatingVoltage?.value).toBeCloseTo(166.8);
    expect(chains[0]!.positiveEnd).toEqual(p('pv1', 'dc_pos'));
    expect(chains[0]!.negativeEnd).toEqual(p('pv4', 'dc_neg'));
  });

  it('detects a closed loop as critical', () => {
    let g = add(emptyGraph, 'solar_panel', 'a', panelSpec);
    g = add(g, 'solar_panel', 'b', panelSpec);
    g = wire(g, 'k1', p('a', 'dc_neg'), p('b', 'dc_pos'));
    g = wire(g, 'k2', p('b', 'dc_neg'), p('a', 'dc_pos'));
    expect([...analyzeSeries(g).loops].sort()).toEqual(['a', 'b']);
    expect(rules(validateGraph(g))).toContain('critical:series.loop');
  });
});

describe('port compatibility', () => {
  it('accepts the complete demo system with no errors or unverified findings', () => {
    const findings = validateGraph(demoSystem());
    expect(findings.filter((f) => f.severity !== 'info')).toEqual([]);
  });

  it('allows + to − between two panels (series wiring)', () => {
    let g = add(emptyGraph, 'solar_panel', 'a', panelSpec);
    g = add(g, 'solar_panel', 'b', panelSpec);
    g = wire(g, 'k', p('a', 'dc_neg'), p('b', 'dc_pos'));
    expect(rules(validateGraph(g))).not.toContain('error:connection.polarity');
    expect(rules(validateGraph(g))).not.toContain('warning:connection.direction');
  });

  it('flags DC positive to DC negative between a panel and an inverter', () => {
    let g = add(emptyGraph, 'solar_panel', 'a', panelSpec);
    g = add(g, 'inverter', 'inv', hybridInverterSpec);
    g = wire(g, 'k', p('a', 'dc_pos'), p('inv', 'pv1_neg'));
    expect(rules(validateGraph(g))).toContain('error:connection.polarity');
  });

  it('flags + to − on the same component as a critical short circuit', () => {
    let g = add(emptyGraph, 'battery', 'b', batterySpec);
    g = wire(g, 'k', p('b', 'dc_pos'), p('b', 'dc_neg'));
    expect(rules(validateGraph(g))).toContain('critical:connection.self');
  });

  it('flags DC to AC as an error', () => {
    let g = add(emptyGraph, 'solar_panel', 'a', panelSpec);
    g = add(g, 'household_load', 'l', loadSpec);
    g = wire(g, 'k', p('a', 'dc_pos'), p('l', 'ac_in'));
    expect(rules(validateGraph(g))).toContain('error:connection.domain_mismatch');
  });

  it('flags output to output unless the ports explicitly support it', () => {
    let g = add(emptyGraph, 'inverter', 'inv1', hybridInverterSpec);
    g = add(g, 'inverter', 'inv2', hybridInverterSpec);
    g = wire(g, 'k', p('inv1', 'ac_load'), p('inv2', 'ac_load'));
    expect(rules(validateGraph(g))).toContain('warning:connection.direction');

    // PV strings may be paralleled like-to-like.
    let h = add(emptyGraph, 'solar_panel', 'a', panelSpec);
    h = add(h, 'solar_panel', 'b', panelSpec);
    h = wire(h, 'k', p('a', 'dc_pos'), p('b', 'dc_pos'));
    expect(rules(validateGraph(h))).not.toContain('warning:connection.direction');
  });

  it('flags a string whose Voc exceeds the inverter maximum', () => {
    const findings = validateGraph(demoSystem(11));
    const over = findings.find((f) => f.ruleId === 'connection.dc_voltage' && f.severity === 'error');
    expect(over?.evidence).toMatchObject({ sourceVoltage: '545.6 V', maximum: '500 V' });
  });

  it('warns when the string Voc is within 10% of the maximum', () => {
    expect(rules(validateGraph(demoSystem(10)))).toContain('warning:connection.dc_voltage_margin');
  });

  it('warns when Vmp falls outside the MPPT range', () => {
    expect(rules(validateGraph(demoSystem(2)))).toContain('warning:connection.mppt_range');
  });

  it('produces Unverified findings instead of passing when specs are missing', () => {
    let g = add(emptyGraph, 'solar_panel', 'a');
    g = add(g, 'inverter', 'inv');
    g = wire(g, 'k', p('a', 'dc_pos'), p('inv', 'pv1_pos'));
    const r = rules(validateGraph(g));
    expect(r).toContain('unverified:component.spec_missing');
    expect(r).toContain('unverified:connection.dc_voltage');
    expect(r).not.toContain('error:connection.dc_voltage');
  });

  it('flags battery voltage outside the inverter battery range', () => {
    let g = add(emptyGraph, 'battery', 'b', { ...batterySpec, nominalVoltage: { value: 12.8, unit: 'V' } });
    g = add(g, 'inverter', 'inv', hybridInverterSpec);
    g = wire(g, 'k', p('b', 'dc_pos'), p('inv', 'bat_pos'));
    expect(validateGraph(g).some((f) => f.ruleId === 'connection.dc_voltage' && f.message.includes('below'))).toBe(
      true,
    );
  });

  it('flags AC phase mismatch', () => {
    let g = add(emptyGraph, 'household_load', 'l', { ...loadSpec, phases: '3P4W' });
    g = add(g, 'grid_connection', 'grid', { utility: 'CEB', phases: '1P2W' });
    g = wire(g, 'k', p('grid', 'ac_grid'), p('l', 'ac_in'));
    expect(rules(validateGraph(g))).toContain('error:connection.ac_phases');
  });

  it('reports a connection whose port no longer exists after a property change', () => {
    let g = demoSystem();
    g = {
      ...g,
      components: g.components.map((c) =>
        c.id === 'inv' ? { ...c, properties: { ...c.properties, inverterType: 'grid_tie' } } : c,
      ),
    };
    expect(rules(validateGraph(g))).toContain('error:connection.dangling');
  });

  it('keeps unknown component kinds and reports them', () => {
    const g = {
      components: [
        { id: 'x', kind: 'flux_capacitor', kindVersion: 1, catalogProductId: null, label: 'X1', properties: {} },
      ],
      connections: [],
    };
    expect(rules(validateGraph(g))).toEqual(['error:component.unknown_kind']);
  });

  it('is deterministic', () => {
    expect(validateGraph(demoSystem(11))).toEqual(validateGraph(demoSystem(11)));
  });
});

describe('series mismatch', () => {
  it('warns when modules in one string have different known specs', () => {
    const g = demoSystem(4);
    const changed = {
      ...g,
      components: g.components.map((c) =>
        c.id === 'pv2' ? { ...c, properties: { ...c.properties, voc: { value: 45, unit: 'V' } } } : c,
      ),
    };
    expect(validateGraph(changed).map((f) => f.ruleId)).toContain('series.mismatch');
  });

  it('does not treat a missing spec as a mismatch', () => {
    const g = demoSystem(4);
    const missing = { ...g, components: g.components.map((c) => (c.id === 'pv2' ? { ...c, properties: {} } : c)) };
    expect(validateGraph(missing).map((f) => f.ruleId)).not.toContain('series.mismatch');
  });
});
