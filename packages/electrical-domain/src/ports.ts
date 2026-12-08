import type { Quantity } from './units';

export type ElectricalDomain = 'DC' | 'AC';
export type PortDirection = 'input' | 'output' | 'bidirectional';
export type Polarity = 'positive' | 'negative';
export type PhaseConfiguration = '1P2W' | '3P4W';

/** Components whose terminals may be stacked in series or parallel with each other. */
export type StackingGroup = 'pv' | 'battery';

export interface Port {
  /** Stable within a component kind, e.g. "dc_pos", "pv1_pos", "ac_grid". */
  readonly id: string;
  readonly name: string;
  readonly domain: ElectricalDomain;
  readonly direction: PortDirection;
  /** DC terminals only. */
  readonly polarity?: Polarity;
  /** AC ports only. Single-line representation: one port carries all conductors. */
  readonly phases?: PhaseConfiguration;
  /** Voltage range this port accepts or withstands. Undefined bounds are unknown, never zero. */
  readonly voltageLimits?: { readonly min?: Quantity<'V'>; readonly max?: Quantity<'V'> };
  /** MPPT operating window for PV inputs. */
  readonly mpptRange?: { readonly min?: Quantity<'V'>; readonly max?: Quantity<'V'> };
  /** Maximum current this port accepts. */
  readonly maxCurrent?: Quantity<'A'>;
  /** Highest voltage this port presents when it acts as a source (e.g. module Voc, battery nominal). */
  readonly sourceVoltage?: Quantity<'V'>;
  /** Voltage at maximum power when this port is a PV source (Vmp). */
  readonly sourceOperatingVoltage?: Quantity<'V'>;
  /** Highest current this port can deliver as a source (e.g. module Isc). */
  readonly sourceCurrent?: Quantity<'A'>;
  /** AC nominal voltage. */
  readonly nominalVoltage?: Quantity<'V'>;
  readonly frequency?: Quantity<'Hz'>;
  /** Explicit permission to connect + to − (series) or like-to-like (parallel) with the same group. */
  readonly seriesGroup?: StackingGroup;
  readonly parallelGroup?: StackingGroup;
  /** Set on ports that supply energy (modules, strings, batteries). */
  readonly role?: 'source';
  /** Ports that should normally be connected; unconnected ones produce an Information finding. */
  readonly expectsConnection?: boolean;
}
