import { readQuantity, type PropertyMap } from '../properties';
import { scale, type Quantity, type Unit } from '../units';
import type { ComponentKindDefinition } from './types';

function times<U extends Unit>(p: PropertyMap, key: string, unit: U): Quantity<U> | undefined {
  const n = readQuantity(p, 'modulesInSeries', 'count');
  const each = readQuantity(p, key, unit);
  return n && each ? scale(each, n.value) : undefined;
}

export const pvString: ComponentKindDefinition = {
  kind: 'pv_string',
  version: 1,
  label: 'PV string',
  description: 'A compact symbol for identical modules wired in series.',
  category: 'generation',
  labelPrefix: 'STR',
  properties: [
    {
      key: 'modulesInSeries',
      label: 'Modules in series',
      type: 'quantity',
      unit: 'count',
      min: 1,
      max: 60,
      integer: true,
      required: true,
    },
    { key: 'modulePmax', label: 'Module Pmax (STC)', type: 'quantity', unit: 'W', min: 1, max: 1000, required: true },
    { key: 'moduleVoc', label: 'Module Voc (STC)', type: 'quantity', unit: 'V', min: 0.1, max: 200, required: true },
    { key: 'moduleVmp', label: 'Module Vmp (STC)', type: 'quantity', unit: 'V', min: 0.1, max: 200, required: true },
    { key: 'moduleIsc', label: 'Module Isc (STC)', type: 'quantity', unit: 'A', min: 0.1, max: 50, required: true },
    { key: 'moduleImp', label: 'Module Imp (STC)', type: 'quantity', unit: 'A', min: 0.1, max: 50, required: true },
  ],
  defaults: {},
  ports: (p) => {
    const shared = {
      domain: 'DC',
      role: 'source',
      direction: 'output',
      parallelGroup: 'pv',
      expectsConnection: true,
      sourceVoltage: times(p, 'moduleVoc', 'V'),
      sourceOperatingVoltage: times(p, 'moduleVmp', 'V'),
      sourceCurrent: readQuantity(p, 'moduleIsc', 'A'),
    } as const;
    return [
      { ...shared, id: 'dc_pos', name: '+', polarity: 'positive' },
      { ...shared, id: 'dc_neg', name: '−', polarity: 'negative' },
    ];
  },
};
