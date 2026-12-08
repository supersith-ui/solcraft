/**
 * Unit-aware quantities. Values always carry their unit; nothing in the
 * domain converts units implicitly. A comparison between two quantities of
 * different units is a programming error and throws.
 */
export const UNITS = ['V', 'A', 'W', 'Wh', 'kWh', 'Ah', 'Hz', '%', '%/°C', 'count'] as const;
export type Unit = (typeof UNITS)[number];

export type Quantity<U extends Unit = Unit> = { readonly value: number; readonly unit: U };

export function q<U extends Unit>(value: number, unit: U): Quantity<U> {
  return { value, unit };
}

export function isUnit(value: unknown): value is Unit {
  return typeof value === 'string' && (UNITS as readonly string[]).includes(value);
}

export function isQuantity(value: unknown): value is Quantity {
  return (
    typeof value === 'object' &&
    value !== null &&
    'value' in value &&
    'unit' in value &&
    typeof (value as { value: unknown }).value === 'number' &&
    Number.isFinite((value as { value: number }).value) &&
    isUnit((value as { unit: unknown }).unit)
  );
}

function assertSameUnit(a: Quantity, b: Quantity): void {
  if (a.unit !== b.unit) {
    throw new Error(`Unit mismatch: cannot combine ${a.unit} with ${b.unit}`);
  }
}

export function add<U extends Unit>(a: Quantity<U>, b: Quantity<U>): Quantity<U> {
  assertSameUnit(a, b);
  return { value: a.value + b.value, unit: a.unit };
}

export function scale<U extends Unit>(a: Quantity<U>, factor: number): Quantity<U> {
  return { value: a.value * factor, unit: a.unit };
}

export function compare<U extends Unit>(a: Quantity<U>, b: Quantity<U>): number {
  assertSameUnit(a, b);
  return a.value - b.value;
}

/** Formats a quantity for messages, e.g. "49.6 V". Avoids false precision. */
export function formatQuantity(quantity: Quantity): string {
  const rounded = Math.round(quantity.value * 100) / 100;
  if (quantity.unit === 'count') return String(rounded);
  return `${rounded} ${quantity.unit}`;
}
