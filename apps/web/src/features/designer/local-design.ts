import { parseDesignDocument, repairDesign, type DesignDocument } from '@solarlab/design-schema';
import type { Finding } from '@solarlab/electrical-domain';
import type { SaveResult } from './save-result';

/**
 * Guest designs live in the browser (localStorage), so the editor works with no
 * account. The stored envelope carries its own format version and a revision
 * counter: a write from a stale tab is refused as a conflict instead of silently
 * overwriting newer work, the same rule the database draft follows.
 */

export const LOCAL_DESIGN_KEY = 'solarlab.guestDesign.v1';
const BACKUP_KEY = `${LOCAL_DESIGN_KEY}.unreadable`;
export const DEFAULT_GUEST_NAME = 'My solar design';

/** The subset of the Web Storage API this module needs, so tests can pass a fake. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface Envelope {
  format: 'solarlab.guest-design';
  formatVersion: 1;
  name: string;
  revision: number;
  savedAt: string;
  document: DesignDocument;
}

export type LocalLoadResult =
  | { ok: true; name: string; revision: number; document: DesignDocument; findings: Finding[] }
  | { ok: false; error: string };

/** Returns null when nothing is stored yet. */
export function readLocalDesign(storage: KeyValueStorage): LocalLoadResult | null {
  const raw = storage.getItem(LOCAL_DESIGN_KEY);
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'The design saved in this browser is not valid JSON.' };
  }
  if (typeof value !== 'object' || value === null) {
    return { ok: false, error: 'The design saved in this browser is not readable.' };
  }
  const env = value as Partial<Envelope>;
  if (env.format !== 'solarlab.guest-design' || env.formatVersion !== 1) {
    return { ok: false, error: 'The design saved in this browser uses an unknown format.' };
  }
  if (typeof env.revision !== 'number' || !Number.isInteger(env.revision) || env.revision < 0) {
    return { ok: false, error: 'The design saved in this browser has no valid revision.' };
  }
  const parsed = parseDesignDocument(env.document);
  if (!parsed.ok) return parsed;
  const repaired = repairDesign(parsed.document);
  const name = typeof env.name === 'string' && env.name.trim() ? env.name.trim().slice(0, 120) : DEFAULT_GUEST_NAME;
  return { ok: true, name, revision: env.revision, document: repaired.document, findings: repaired.findings };
}

function storedRevision(storage: KeyValueStorage): number | 'unreadable' {
  const raw = storage.getItem(LOCAL_DESIGN_KEY);
  if (raw === null) return 0;
  try {
    const rev = (JSON.parse(raw) as Partial<Envelope>).revision;
    return typeof rev === 'number' ? rev : 'unreadable';
  } catch {
    return 'unreadable';
  }
}

export function writeLocalDesign(
  storage: KeyValueStorage,
  expectedRevision: number,
  name: string,
  document: DesignDocument,
): SaveResult {
  const parsed = parseDesignDocument(document);
  if (!parsed.ok) return { ok: false, code: 'invalid', message: parsed.error };
  const current = storedRevision(storage);
  if (current !== expectedRevision) {
    return {
      ok: false,
      code: 'conflict',
      message: 'This design was changed in another tab. Reload to get the latest version.',
    };
  }
  const envelope: Envelope = {
    format: 'solarlab.guest-design',
    formatVersion: 1,
    name,
    revision: expectedRevision + 1,
    savedAt: new Date().toISOString(),
    document: parsed.document,
  };
  try {
    storage.setItem(LOCAL_DESIGN_KEY, JSON.stringify(envelope));
  } catch {
    return {
      ok: false,
      code: 'failed',
      message:
        'This browser refused to store the design (storage full or blocked). Sign in to save it to your account.',
    };
  }
  return { ok: true, revision: envelope.revision };
}

/**
 * Starts over when the stored design cannot be read. The unreadable data is kept
 * under a backup key rather than deleted, so nothing is lost silently.
 */
export function setAsideUnreadableDesign(storage: KeyValueStorage): void {
  const raw = storage.getItem(LOCAL_DESIGN_KEY);
  if (raw !== null) storage.setItem(BACKUP_KEY, raw);
  storage.removeItem(LOCAL_DESIGN_KEY);
}

/** Called after the design has been copied into the user's account. */
export function clearLocalDesign(storage: KeyValueStorage): void {
  storage.removeItem(LOCAL_DESIGN_KEY);
}
