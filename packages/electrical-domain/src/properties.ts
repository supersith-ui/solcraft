import { isQuantity, type Quantity, type Unit } from './units';

/**
 * A stored property value. Quantities keep their unit. The unit is typed as a
 * plain string because stored data may carry units this version does not know;
 * `checkProperty` and `readQuantity` reject those instead of guessing.
 */
export type StoredQuantity = { readonly value: number; readonly unit: string };
export type PropertyValue = StoredQuantity | string | boolean;
export type PropertyMap = Readonly<Record<string, PropertyValue>>;

interface PropertyDefBase {
  readonly key: string;
  readonly label: string;
  readonly description?: string;
  /** Required specs that are missing produce an Unverified finding. */
  readonly required: boolean;
}

export interface QuantityPropertyDef extends PropertyDefBase {
  readonly type: 'quantity';
  readonly unit: Unit;
  readonly min?: number;
  readonly max?: number;
  readonly integer?: boolean;
}

export interface EnumPropertyDef extends PropertyDefBase {
  readonly type: 'enum';
  readonly options: readonly { readonly value: string; readonly label: string }[];
}

export interface TextPropertyDef extends PropertyDefBase {
  readonly type: 'text';
  readonly maxLength: number;
}

export type PropertyDef = QuantityPropertyDef | EnumPropertyDef | TextPropertyDef;

export type PropertyIssue =
  | { readonly key: string; readonly kind: 'missing' }
  | { readonly key: string; readonly kind: 'invalid'; readonly reason: string };

/** Checks stored values against their definitions. Never coerces or converts. */
export function checkProperty(def: PropertyDef, value: PropertyValue | undefined): PropertyIssue | null {
  if (value === undefined || value === '') {
    return def.required ? { key: def.key, kind: 'missing' } : null;
  }
  switch (def.type) {
    case 'quantity': {
      if (!isQuantity(value)) return { key: def.key, kind: 'invalid', reason: 'expected a number with a unit' };
      if (value.unit !== def.unit) {
        return { key: def.key, kind: 'invalid', reason: `expected unit ${def.unit}, found ${value.unit}` };
      }
      if (def.integer && !Number.isInteger(value.value)) {
        return { key: def.key, kind: 'invalid', reason: 'expected a whole number' };
      }
      if (def.min !== undefined && value.value < def.min) {
        return { key: def.key, kind: 'invalid', reason: `must be at least ${def.min}` };
      }
      if (def.max !== undefined && value.value > def.max) {
        return { key: def.key, kind: 'invalid', reason: `must be at most ${def.max}` };
      }
      return null;
    }
    case 'enum':
      if (typeof value !== 'string' || !def.options.some((o) => o.value === value)) {
        return { key: def.key, kind: 'invalid', reason: 'not one of the allowed options' };
      }
      return null;
    case 'text':
      if (typeof value !== 'string') return { key: def.key, kind: 'invalid', reason: 'expected text' };
      if (value.length > def.maxLength) {
        return { key: def.key, kind: 'invalid', reason: `longer than ${def.maxLength} characters` };
      }
      return null;
  }
}

/** Reads a quantity only if it is present, valid and in the expected unit. */
export function readQuantity<U extends Unit>(props: PropertyMap, key: string, unit: U): Quantity<U> | undefined {
  const value = props[key];
  if (!isQuantity(value) || value.unit !== unit) return undefined;
  return value as Quantity<U>;
}

export function readEnum(props: PropertyMap, key: string): string | undefined {
  const value = props[key];
  return typeof value === 'string' && value !== '' ? value : undefined;
}
