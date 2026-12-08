import type { PhaseConfiguration } from '../ports';
import { readEnum, readQuantity } from '../properties';
import { phaseProperty } from './common';
import type { ComponentKindDefinition } from './types';

export const gridConnection: ComponentKindDefinition = {
  kind: 'grid_connection',
  version: 1,
  label: 'Grid connection',
  description: 'The utility supply point (CEB or LECO in Sri Lanka).',
  category: 'grid',
  labelPrefix: 'GRID',
  properties: [
    {
      key: 'utility',
      label: 'Utility',
      type: 'enum',
      required: true,
      options: [
        { value: 'CEB', label: 'Ceylon Electricity Board (CEB)' },
        { value: 'LECO', label: 'Lanka Electricity Company (LECO)' },
        { value: 'other', label: 'Other' },
      ],
    },
    { key: 'nominalVoltage', label: 'Nominal voltage', type: 'quantity', unit: 'V', min: 1, max: 1000, required: true },
    { key: 'frequency', label: 'Frequency', type: 'quantity', unit: 'Hz', min: 1, max: 100, required: true },
    phaseProperty,
  ],
  // Sri Lanka's public low-voltage supply standard, shown and editable, not an equipment spec.
  defaults: {
    nominalVoltage: { value: 230, unit: 'V' },
    frequency: { value: 50, unit: 'Hz' },
  },
  ports: (p) => [
    {
      id: 'ac_grid',
      name: 'AC',
      domain: 'AC',
      direction: 'bidirectional',
      expectsConnection: true,
      phases: readEnum(p, 'phases') as PhaseConfiguration | undefined,
      nominalVoltage: readQuantity(p, 'nominalVoltage', 'V'),
      frequency: readQuantity(p, 'frequency', 'Hz'),
    },
  ],
};
