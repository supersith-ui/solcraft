import type { PhaseConfiguration } from '../ports';
import { readEnum, readQuantity } from '../properties';
import { phaseProperty } from './common';
import type { ComponentKindDefinition } from './types';

export const householdLoad: ComponentKindDefinition = {
  kind: 'household_load',
  version: 1,
  label: 'Household load',
  description: 'The AC loads of the home, represented as one consumer.',
  category: 'load',
  labelPrefix: 'LOAD',
  properties: [
    { key: 'ratedPower', label: 'Rated power', type: 'quantity', unit: 'W', min: 1, max: 100000, required: true },
    { key: 'nominalVoltage', label: 'Nominal voltage', type: 'quantity', unit: 'V', min: 1, max: 1000, required: true },
    { key: 'frequency', label: 'Frequency', type: 'quantity', unit: 'Hz', min: 1, max: 100, required: true },
    phaseProperty,
  ],
  defaults: {},
  ports: (p) => [
    {
      id: 'ac_in',
      name: 'AC in',
      domain: 'AC',
      direction: 'input',
      expectsConnection: true,
      phases: readEnum(p, 'phases') as PhaseConfiguration | undefined,
      nominalVoltage: readQuantity(p, 'nominalVoltage', 'V'),
      frequency: readQuantity(p, 'frequency', 'Hz'),
    },
  ],
};
