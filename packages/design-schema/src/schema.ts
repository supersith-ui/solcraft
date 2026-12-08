import type { ElectricalGraph } from '@solarlab/electrical-domain';
import { z } from 'zod';

/** Limits sized for residential designs (~100 components) with generous headroom. */
export const LIMITS = { components: 500, connections: 2000, properties: 64 } as const;

export const CURRENT_SCHEMA_VERSION = 1;
export const CURRENT_LAYOUT_VERSION = 1;

const id = z.uuid();
const portId = z.string().regex(/^[a-z0-9_]{1,64}$/);

// Units are kept as free strings here so unknown or wrong units survive loading;
// the electrical domain reports them instead of the parser discarding user data.
export const quantitySchema = z.object({ value: z.number().finite(), unit: z.string().min(1).max(16) }).strict();
export const propertyValueSchema = z.union([quantitySchema, z.string().max(2000), z.boolean()]);

export const componentSchema = z
  .object({
    id,
    kind: z.string().regex(/^[a-z][a-z0-9_]{0,63}$/),
    kindVersion: z.number().int().min(1),
    catalogProductId: id.nullable(),
    label: z.string().trim().min(1).max(40),
    properties: z
      .record(z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/), propertyValueSchema)
      .refine((p) => Object.keys(p).length <= LIMITS.properties, 'too many properties'),
  })
  .strict();

export const portRefSchema = z.object({ componentId: id, portId }).strict();

export const connectionSchema = z
  .object({ id, source: portRefSchema, target: portRefSchema, cableAssemblyId: id.nullable() })
  .strict();

export const graphSchema = z
  .object({
    components: z.array(componentSchema).max(LIMITS.components),
    connections: z.array(connectionSchema).max(LIMITS.connections),
  })
  .strict();

const finite = z.number().finite();

export const layoutSchema = z
  .object({
    schemaVersion: z.literal(CURRENT_LAYOUT_VERSION),
    viewport: z.object({ x: finite, y: finite, zoom: z.number().min(0.05).max(8) }).strict(),
    nodes: z.record(id, z.object({ x: finite, y: finite }).strict()),
  })
  .strict();

export const designDocumentSchema = z
  .object({
    schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
    graph: graphSchema,
    layout: layoutSchema,
  })
  .strict();

/**
 * The parsed document. The graph uses the domain's (read-only) types; the
 * check below guarantees the Zod schema always produces something assignable.
 */
export interface DesignDocument {
  readonly schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  readonly graph: ElectricalGraph;
  readonly layout: VisualLayout;
}
type _SchemaMatchesType = z.infer<typeof designDocumentSchema> extends DesignDocument ? true : never;
export const _schemaMatchesType: _SchemaMatchesType = true;
export type VisualLayout = z.infer<typeof layoutSchema>;
export type NodePosition = VisualLayout['nodes'][string];

export const emptyLayout: VisualLayout = {
  schemaVersion: CURRENT_LAYOUT_VERSION,
  viewport: { x: 0, y: 0, zoom: 1 },
  nodes: {},
};

export const emptyDocument: DesignDocument = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  graph: { components: [], connections: [] },
  layout: emptyLayout,
};
