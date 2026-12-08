import type { EnumPropertyDef } from '../properties';

export const phaseProperty: EnumPropertyDef = {
  key: 'phases',
  label: 'Phase configuration',
  type: 'enum',
  required: true,
  options: [
    { value: '1P2W', label: 'Single phase (L + N)' },
    { value: '3P4W', label: 'Three phase (3L + N)' },
  ],
};
