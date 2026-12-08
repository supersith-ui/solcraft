import type { Port } from '../ports';
import type { PropertyDef, PropertyMap } from '../properties';

export type ComponentCategory = 'generation' | 'conversion' | 'storage' | 'load' | 'grid';

export interface ComponentKindDefinition {
  readonly kind: string;
  /** Bumped when port ids or property keys change, so stored designs can be migrated. */
  readonly version: number;
  readonly label: string;
  readonly description: string;
  readonly category: ComponentCategory;
  /** Prefix for automatic labels, e.g. "PV" gives PV1, PV2. */
  readonly labelPrefix: string;
  readonly properties: readonly PropertyDef[];
  /** Values for new instances. Only user choices and standards, never equipment specs. */
  readonly defaults: PropertyMap;
  /** Ports are derived from properties, so they can never disagree with the specs. */
  readonly ports: (props: PropertyMap) => readonly Port[];
}
