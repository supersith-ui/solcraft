import { describe, expect, it } from 'vitest';
import { add, checkProperty, compare, formatQuantity, q, type QuantityPropertyDef } from '../src';

describe('units', () => {
  it('adds quantities of the same unit', () => {
    expect(add(q(49.6, 'V'), q(49.6, 'V'))).toEqual({ value: 99.2, unit: 'V' });
  });

  it('refuses to combine different units instead of converting', () => {
    expect(() => compare(q(1, 'V') as never, q(1, 'A') as never)).toThrow(/Unit mismatch/);
  });

  it('formats without false precision', () => {
    expect(formatQuantity(q(198.39999999, 'V'))).toBe('198.4 V');
  });
});

describe('property checks', () => {
  const voc: QuantityPropertyDef = {
    key: 'voc',
    label: 'Voc',
    type: 'quantity',
    unit: 'V',
    min: 0.1,
    max: 200,
    required: true,
  };

  it('reports a missing required spec', () => {
    expect(checkProperty(voc, undefined)).toEqual({ key: 'voc', kind: 'missing' });
  });

  it('rejects a value in the wrong unit without converting it', () => {
    expect(checkProperty(voc, q(49.6, 'A'))).toMatchObject({ kind: 'invalid', reason: 'expected unit V, found A' });
  });

  it('rejects out-of-range values', () => {
    expect(checkProperty(voc, q(500, 'V'))).toMatchObject({ kind: 'invalid' });
  });

  it('accepts a valid value', () => {
    expect(checkProperty(voc, q(49.6, 'V'))).toBeNull();
  });
});
