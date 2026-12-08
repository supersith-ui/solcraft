import { emptyDocument, type DesignDocument } from '@solarlab/design-schema';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  LOCAL_DESIGN_KEY,
  clearLocalDesign,
  readLocalDesign,
  setAsideUnreadableDesign,
  writeLocalDesign,
  type KeyValueStorage,
} from './local-design';
import { useEditor } from './store';

class MemoryStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
});

function demoDocument(): DesignDocument {
  const s = useEditor.getState;
  s().initialize({
    saveTarget: 'local',
    projectId: '',
    projectName: 'x',
    revision: 0,
    doc: emptyDocument,
    loadFindings: [],
  });
  const pv1 = s().addComponent('solar_panel', { x: 0, y: 0 });
  const pv2 = s().addComponent('solar_panel', { x: 220, y: 0 });
  s().updateComponent(pv1, { properties: { voc: { value: 49.6, unit: 'V' } } });
  s().connect({ componentId: pv1, portId: 'dc_neg' }, { componentId: pv2, portId: 'dc_pos' });
  return s().doc;
}

describe('guest design in browser storage', () => {
  it('returns null when nothing is stored', () => {
    expect(readLocalDesign(storage)).toBeNull();
  });

  it('round-trips a design with its name, graph, layout and properties', () => {
    const doc = demoDocument();
    const saved = writeLocalDesign(storage, 0, 'Roof test', doc);
    expect(saved).toEqual({ ok: true, revision: 1 });

    const loaded = readLocalDesign(storage);
    expect(loaded?.ok).toBe(true);
    if (!loaded?.ok) return;
    expect(loaded.name).toBe('Roof test');
    expect(loaded.revision).toBe(1);
    expect(loaded.document.graph).toEqual(doc.graph);
    expect(loaded.document.layout.nodes).toEqual(doc.layout.nodes);
  });

  it('refuses a write from a stale tab instead of overwriting newer work', () => {
    const doc = demoDocument();
    expect(writeLocalDesign(storage, 0, 'A', doc).ok).toBe(true);
    expect(writeLocalDesign(storage, 1, 'A', doc).ok).toBe(true);
    const stale = writeLocalDesign(storage, 1, 'A', emptyDocument);
    expect(stale).toMatchObject({ ok: false, code: 'conflict' });
    const loaded = readLocalDesign(storage);
    expect(loaded?.ok && loaded.document.graph.components).toHaveLength(2);
  });

  it('rejects a structurally invalid document without writing it', () => {
    const result = writeLocalDesign(storage, 0, 'A', { schemaVersion: 1 } as unknown as DesignDocument);
    expect(result).toMatchObject({ ok: false, code: 'invalid' });
    expect(storage.getItem(LOCAL_DESIGN_KEY)).toBeNull();
  });

  it('reports storage failures (quota or blocked) as a save error', () => {
    const full: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(writeLocalDesign(full, 0, 'A', emptyDocument)).toMatchObject({ ok: false, code: 'failed' });
  });

  it.each([
    ['not JSON', '{oops'],
    ['an unknown format', JSON.stringify({ format: 'other', formatVersion: 1 })],
    [
      'a newer schema',
      JSON.stringify({
        format: 'solarlab.guest-design',
        formatVersion: 1,
        revision: 1,
        document: { schemaVersion: 99 },
      }),
    ],
  ])('reports unreadable data (%s) instead of opening an empty design', (_label, raw) => {
    storage.setItem(LOCAL_DESIGN_KEY, raw);
    expect(readLocalDesign(storage)).toMatchObject({ ok: false });
  });

  it('keeps a backup of unreadable data when starting over', () => {
    storage.setItem(LOCAL_DESIGN_KEY, '{oops');
    setAsideUnreadableDesign(storage);
    expect(readLocalDesign(storage)).toBeNull();
    expect([...storage.data.values()]).toContain('{oops');
  });

  it('clears the design after it is copied to an account', () => {
    writeLocalDesign(storage, 0, 'A', emptyDocument);
    clearLocalDesign(storage);
    expect(readLocalDesign(storage)).toBeNull();
  });
});
