import { designDocumentSchema, CURRENT_SCHEMA_VERSION, type DesignDocument } from './schema';

export type ParseResult =
  { readonly ok: true; readonly document: DesignDocument } | { readonly ok: false; readonly error: string };

/**
 * Upgrades older documents one schema version at a time. Version 1 is the
 * first format, so there are no steps yet; each future version adds one.
 */
const migrations: Record<number, (doc: Record<string, unknown>) => Record<string, unknown>> = {};

export function migrateDesignDocument(raw: unknown): { ok: true; value: unknown } | { ok: false; error: string } {
  if (typeof raw !== 'object' || raw === null) return { ok: false, error: 'Design data is not an object.' };
  let doc = raw as Record<string, unknown>;
  const declared = doc.schemaVersion;
  if (typeof declared !== 'number' || !Number.isInteger(declared) || declared < 1) {
    return { ok: false, error: 'Design data has no valid schema version.' };
  }
  let version: number = declared;
  if (version > CURRENT_SCHEMA_VERSION) {
    return { ok: false, error: `Design was saved by a newer SolarLab (schema ${version}). Update the app to open it.` };
  }
  while (version < CURRENT_SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) return { ok: false, error: `No migration from schema version ${version}.` };
    doc = step(doc);
    version = doc.schemaVersion as number;
  }
  return { ok: true, value: doc };
}

/** Structural validation only. Semantic problems are handled by `repairDesign`. */
export function parseDesignDocument(raw: unknown): ParseResult {
  const migrated = migrateDesignDocument(raw);
  if (!migrated.ok) return migrated;
  const result = designDocumentSchema.safeParse(migrated.value);
  if (!result.success) {
    const issue = result.error.issues[0];
    return {
      ok: false,
      error: `Invalid design data at ${issue?.path.join('.') || 'root'}: ${issue?.message ?? 'unknown error'}`,
    };
  }
  return { ok: true, document: result.data };
}
