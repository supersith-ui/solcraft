import type { Port, PhaseConfiguration } from '../ports';
import { readEnum, readQuantity } from '../properties';
import { phaseProperty } from './common';
import type { ComponentKindDefinition } from './types';

export const inverter: ComponentKindDefinition = {
  kind: 'inverter',
  version: 1,
  label: 'Inverter',
  description: 'Converts PV and battery DC to AC. Ports depend on the inverter type and MPPT count.',
  category: 'conversion',
  labelPrefix: 'INV',
  properties: [
    {
      key: 'inverterType',
      label: 'Inverter type',
      type: 'enum',
      required: true,
      options: [
        { value: 'grid_tie', label: 'Grid-tie (string)' },
        { value: 'hybrid', label: 'Hybrid' },
        { value: 'off_grid', label: 'Off-grid' },
      ],
    },
    {
      key: 'mpptCount',
      label: 'Number of MPPT inputs',
      type: 'quantity',
      unit: 'count',
      min: 1,
      max: 4,
      integer: true,
      required: true,
    },
    {
      key: 'maxPvVoltage',
      label: 'Maximum PV input voltage',
      type: 'quantity',
      unit: 'V',
      min: 1,
      max: 1500,
      required: true,
    },
    {
      key: 'mpptMinVoltage',
      label: 'MPPT range minimum',
      type: 'quantity',
      unit: 'V',
      min: 1,
      max: 1500,
      required: true,
    },
    {
      key: 'mpptMaxVoltage',
      label: 'MPPT range maximum',
      type: 'quantity',
      unit: 'V',
      min: 1,
      max: 1500,
      required: true,
    },
    {
      key: 'mpptMaxCurrent',
      label: 'Maximum input current per MPPT',
      type: 'quantity',
      unit: 'A',
      min: 0.1,
      max: 100,
      required: true,
    },
    {
      key: 'batteryVoltageMin',
      label: 'Battery voltage range minimum',
      type: 'quantity',
      unit: 'V',
      min: 1,
      max: 1000,
      required: false,
    },
    {
      key: 'batteryVoltageMax',
      label: 'Battery voltage range maximum',
      type: 'quantity',
      unit: 'V',
      min: 1,
      max: 1000,
      required: false,
    },
    {
      key: 'batteryMaxCurrent',
      label: 'Maximum battery current',
      type: 'quantity',
      unit: 'A',
      min: 0.1,
      max: 500,
      required: false,
    },
    {
      key: 'acRatedPower',
      label: 'Rated AC output power',
      type: 'quantity',
      unit: 'W',
      min: 1,
      max: 100000,
      required: true,
    },
    {
      key: 'acNominalVoltage',
      label: 'AC nominal voltage',
      type: 'quantity',
      unit: 'V',
      min: 1,
      max: 1000,
      required: true,
    },
    { key: 'acFrequency', label: 'AC frequency', type: 'quantity', unit: 'Hz', min: 1, max: 100, required: true },
    phaseProperty,
  ],
  defaults: { inverterType: 'hybrid', mpptCount: { value: 1, unit: 'count' } },
  ports: (p) => {
    const type = readEnum(p, 'inverterType') ?? 'hybrid';
    const mpptCount = Math.max(1, Math.min(4, Math.trunc(readQuantity(p, 'mpptCount', 'count')?.value ?? 1)));
    const pv = {
      domain: 'DC',
      direction: 'input',
      expectsConnection: true,
      voltageLimits: { max: readQuantity(p, 'maxPvVoltage', 'V') },
      mpptRange: { min: readQuantity(p, 'mpptMinVoltage', 'V'), max: readQuantity(p, 'mpptMaxVoltage', 'V') },
      maxCurrent: readQuantity(p, 'mpptMaxCurrent', 'A'),
    } as const;
    const ports: Port[] = [];
    for (let i = 1; i <= mpptCount; i++) {
      ports.push({ ...pv, id: `pv${i}_pos`, name: `PV${i} +`, polarity: 'positive' });
      ports.push({ ...pv, id: `pv${i}_neg`, name: `PV${i} −`, polarity: 'negative' });
    }
    if (type === 'hybrid' || type === 'off_grid') {
      const bat = {
        domain: 'DC',
        direction: 'bidirectional',
        expectsConnection: true,
        voltageLimits: {
          min: readQuantity(p, 'batteryVoltageMin', 'V'),
          max: readQuantity(p, 'batteryVoltageMax', 'V'),
        },
        maxCurrent: readQuantity(p, 'batteryMaxCurrent', 'A'),
      } as const;
      ports.push({ ...bat, id: 'bat_pos', name: 'BAT +', polarity: 'positive' });
      ports.push({ ...bat, id: 'bat_neg', name: 'BAT −', polarity: 'negative' });
    }
    const ac = {
      domain: 'AC',
      phases: readEnum(p, 'phases') as PhaseConfiguration | undefined,
      nominalVoltage: readQuantity(p, 'acNominalVoltage', 'V'),
      frequency: readQuantity(p, 'acFrequency', 'Hz'),
    } as const;
    if (type === 'grid_tie' || type === 'hybrid') {
      ports.push({ ...ac, id: 'ac_grid', name: 'AC grid', direction: 'bidirectional', expectsConnection: true });
    }
    if (type === 'hybrid' || type === 'off_grid') {
      ports.push({
        ...ac,
        id: 'ac_load',
        name: 'AC load',
        direction: 'output',
        expectsConnection: type === 'off_grid',
      });
    }
    return ports;
  },
};
