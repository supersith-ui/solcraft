import type { DesignDocument } from './schema';
import { CURRENT_SCHEMA_VERSION } from './schema';

/**
 * Row shapes for the design tables. They mirror the generated Supabase types
 * structurally, so the web app passes generated rows straight in.
 */
export interface DesignComponentRow {
  id: string;
  kind: string;
  kind_version: number;
  catalog_product_id: string | null;
  label: string;
  properties: unknown;
}

export interface DesignConnectionRow {
  id: string;
  source_component_id: string;
  source_port_id: string;
  target_component_id: string;
  target_port_id: string;
  cable_assembly_id: string | null;
}

export interface DesignRows {
  components: DesignComponentRow[];
  connections: DesignConnectionRow[];
  layout: unknown;
}

export function toRows(doc: DesignDocument): DesignRows {
  return {
    components: doc.graph.components.map((c) => ({
      id: c.id,
      kind: c.kind,
      kind_version: c.kindVersion,
      catalog_product_id: c.catalogProductId,
      label: c.label,
      properties: c.properties,
    })),
    connections: doc.graph.connections.map((k) => ({
      id: k.id,
      source_component_id: k.source.componentId,
      source_port_id: k.source.portId,
      target_component_id: k.target.componentId,
      target_port_id: k.target.portId,
      cable_assembly_id: k.cableAssemblyId,
    })),
    layout: doc.layout,
  };
}

/** Rebuilds an unvalidated document; pass the result through parseDesignDocument. */
export function fromRows(rows: DesignRows): unknown {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    graph: {
      components: rows.components.map((r) => ({
        id: r.id,
        kind: r.kind,
        kindVersion: r.kind_version,
        catalogProductId: r.catalog_product_id,
        label: r.label,
        properties: r.properties,
      })),
      connections: rows.connections.map((r) => ({
        id: r.id,
        source: { componentId: r.source_component_id, portId: r.source_port_id },
        target: { componentId: r.target_component_id, portId: r.target_port_id },
        cableAssemblyId: r.cable_assembly_id,
      })),
    },
    layout: rows.layout ?? { schemaVersion: 1, viewport: { x: 0, y: 0, zoom: 1 }, nodes: {} },
  };
}
