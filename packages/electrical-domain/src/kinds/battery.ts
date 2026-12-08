import { readQuantity } from '../properties';
import type { ComponentKindDefinition } from './types';

export const battery: ComponentKindDefinition = {
  kind: 'battery',
  version: 1,
  label: 'Battery',
  description: 'A battery module or pack. Wire modules + to − for series, like-to-like for parallel.',
  category: 'storage',
  labelPrefix: 'BAT',
  properties: [
    {
      key: 'chemistry',
      label: 'Chemistry',
      type: 'enum',
      required: true,
      options: [
        { value: 'lfp', label: 'Lithium iron phosphate (LFP)' },
        { value: 'nmc', label: 'Lithium NMC' },
        { value: 'lead_acid', label: 'Lead-acid' },
      ],
    },
    { key: 'nominalVoltage', label: 'Nominal voltage', type: 'quantity', unit: 'V', min: 1, max: 1000, required: true },
    { key: 'capacity', label: 'Capacity', type: 'quantity', unit: 'Ah', min: 0.1, max: 10000, required: true },
    {
      key: 'maxChargeCurrent',
      label: 'Maximum charge current',
      type: 'quantity',
      unit: 'A',
      min: 0.1,
      max: 1000,
      required: true,
    },
    {
      key: 'maxDischargeCurrent',
      label: 'Maximum discharge current',
      type: 'quantity',
      unit: 'A',
      min: 0.1,
      max: 1000,
      required: true,
    },
  ],
  defaults: {},
  ports: (p) => {
    const shared = {
      domain: 'DC',
      role: 'source',
      direction: 'bidirectional',
      seriesGroup: 'battery',
      parallelGroup: 'battery',
      expectsConnection: true,
      sourceVoltage: readQuantity(p, 'nominalVoltage', 'V'),
      maxCurrent: readQuantity(p, 'maxDischargeCurrent', 'A'),
    } as const;
    return [
      { ...shared, id: 'dc_pos', name: '+', polarity: 'positive' },
      { ...shared, id: 'dc_neg', name: '−', polarity: 'negative' },
    ];
  },
};
