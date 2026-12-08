import { battery } from './battery';
import { gridConnection } from './grid-connection';
import { householdLoad } from './household-load';
import { inverter } from './inverter';
import { pvString } from './pv-string';
import { solarPanel } from './solar-panel';
import type { ComponentKindDefinition } from './types';

export type { ComponentCategory, ComponentKindDefinition } from './types';

export const COMPONENT_KINDS = [solarPanel, pvString, inverter, battery, householdLoad, gridConnection] as const;

export type ComponentKind = (typeof COMPONENT_KINDS)[number]['kind'];

const byKind = new Map<string, ComponentKindDefinition>(COMPONENT_KINDS.map((d) => [d.kind, d]));

/** Returns undefined for kinds this version of SolarLab does not know. */
export function getKindDefinition(kind: string): ComponentKindDefinition | undefined {
  return byKind.get(kind);
}
