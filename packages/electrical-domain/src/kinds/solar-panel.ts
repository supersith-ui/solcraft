import { readQuantity } from '../properties';
import type { ComponentKindDefinition } from './types';

export const solarPanel: ComponentKindDefinition = {
  kind: 'solar_panel',
  version: 1,
  label: 'Solar panel',
  description: 'A single PV module. Wire modules + to − to form a series string.',
  category: 'generation',
  labelPrefix: 'PV',
  properties: [
    { key: 'pmax', label: 'Maximum power (Pmax, STC)', type: 'quantity', unit: 'W', min: 1, max: 1000, required: true },
    {
      key: 'voc',
      label: 'Open-circuit voltage (Voc, STC)',
      type: 'quantity',
      unit: 'V',
      min: 0.1,
      max: 200,
      required: true,
    },
    {
      key: 'vmp',
      label: 'Voltage at max power (Vmp, STC)',
      type: 'quantity',
      unit: 'V',
      min: 0.1,
      max: 200,
      required: true,
    },
    {
      key: 'isc',
      label: 'Short-circuit current (Isc, STC)',
      type: 'quantity',
      unit: 'A',
      min: 0.1,
      max: 50,
      required: true,
    },
    {
      key: 'imp',
      label: 'Current at max power (Imp, STC)',
      type: 'quantity',
      unit: 'A',
      min: 0.1,
      max: 50,
      required: true,
    },
    {
      key: 'tempCoeffVoc',
      label: 'Temperature coefficient of Voc',
      type: 'quantity',
      unit: '%/°C',
      min: -1,
      max: 0,
      required: false,
    },
    {
      key: 'maxSystemVoltage',
      label: 'Maximum system voltage',
      type: 'quantity',
      unit: 'V',
      min: 1,
      max: 2000,
      required: false,
    },
  ],
  defaults: {},
  ports: (p) => {
    const shared = {
      domain: 'DC',
      role: 'source',
      direction: 'output',
      seriesGroup: 'pv',
      parallelGroup: 'pv',
      expectsConnection: true,
      voltageLimits: { max: readQuantity(p, 'maxSystemVoltage', 'V') },
      sourceVoltage: readQuantity(p, 'voc', 'V'),
      sourceOperatingVoltage: readQuantity(p, 'vmp', 'V'),
      sourceCurrent: readQuantity(p, 'isc', 'A'),
    } as const;
    return [
      { ...shared, id: 'dc_pos', name: '+', polarity: 'positive' },
      { ...shared, id: 'dc_neg', name: '−', polarity: 'negative' },
    ];
  },
};
