import { emptyDocument, loadDesignFromRows, toRows } from '@solarlab/design-schema';
import { beforeEach, describe, expect, it } from 'vitest';
import { useEditor } from './store';

const s = () => useEditor.getState();

function buildDemo() {
  const pv = [0, 1, 2, 3].map((i) => s().addComponent('solar_panel', { x: i * 220, y: 0 }));
  const inv = s().addComponent('inverter', { x: 300, y: 240 });
  const bat = s().addComponent('battery', { x: 300, y: 440 });
  const load = s().addComponent('household_load', { x: 640, y: 240 });
  for (let i = 0; i < 3; i++)
    s().connect({ componentId: pv[i]!, portId: 'dc_neg' }, { componentId: pv[i + 1]!, portId: 'dc_pos' });
  s().connect({ componentId: pv[0]!, portId: 'dc_pos' }, { componentId: inv, portId: 'pv1_pos' });
  s().connect({ componentId: pv[3]!, portId: 'dc_neg' }, { componentId: inv, portId: 'pv1_neg' });
  s().connect({ componentId: bat, portId: 'dc_pos' }, { componentId: inv, portId: 'bat_pos' });
  s().connect({ componentId: bat, portId: 'dc_neg' }, { componentId: inv, portId: 'bat_neg' });
  s().connect({ componentId: inv, portId: 'ac_load' }, { componentId: load, portId: 'ac_in' });
  return { pv, inv, bat, load };
}

beforeEach(() => {
  s().initialize({
    projectId: '00000000-0000-4000-8000-000000000000',
    projectName: 'Test',
    revision: 0,
    doc: emptyDocument,
    loadFindings: [],
  });
});

describe('editor store', () => {
  it('builds the demo design through commands', () => {
    buildDemo();
    expect(s().doc.graph.components).toHaveLength(7);
    expect(s().doc.graph.connections).toHaveLength(8);
    expect(Object.keys(s().doc.layout.nodes)).toHaveLength(7);
    expect(s().saveStatus).toBe('unsaved');
  });

  it('keeps graph and layout separate', () => {
    buildDemo();
    expect(JSON.stringify(s().doc.graph)).not.toContain('"x"');
  });

  it('undoes and redoes one command at a time', () => {
    const id = s().addComponent('battery', { x: 0, y: 0 });
    s().updateComponent(id, { properties: { nominalVoltage: { value: 51.2, unit: 'V' } } });
    s().undo();
    expect(s().doc.graph.components[0]!.properties.nominalVoltage).toBeUndefined();
    s().undo();
    expect(s().doc.graph.components).toHaveLength(0);
    expect(s().saveStatus).toBe('saved');
    s().redo();
    expect(s().doc.graph.components).toHaveLength(1);
  });

  it('refuses duplicate connections with a notice instead of adding them', () => {
    const a = s().addComponent('solar_panel', { x: 0, y: 0 });
    const b = s().addComponent('solar_panel', { x: 200, y: 0 });
    s().connect({ componentId: a, portId: 'dc_neg' }, { componentId: b, portId: 'dc_pos' });
    s().connect({ componentId: b, portId: 'dc_pos' }, { componentId: a, portId: 'dc_neg' });
    expect(s().doc.graph.connections).toHaveLength(1);
    expect(s().notice).toMatch(/already connected/);
  });

  it('deletes components with their connections and layout', () => {
    const { inv } = buildDemo();
    s().setSelection({ componentIds: [inv], connectionIds: [] });
    s().deleteSelection();
    expect(s().doc.graph.components).toHaveLength(6);
    expect(s().doc.graph.connections).toHaveLength(3);
    expect(s().doc.layout.nodes[inv]).toBeUndefined();
  });

  it('duplicates the selection with offset positions and selects the copies', () => {
    const { pv } = buildDemo();
    s().setSelection({ componentIds: [pv[0]!, pv[1]!], connectionIds: [] });
    s().duplicateSelection();
    expect(s().doc.graph.components).toHaveLength(9);
    const copies = s().selection.componentIds;
    expect(copies).toHaveLength(2);
    expect(s().doc.layout.nodes[copies[0]!]).toEqual({ x: 40, y: 40 });
  });

  it('tracks save state: saved → unsaved → saving → saved, and edits during a save stay unsaved', () => {
    s().addComponent('battery', { x: 0, y: 0 });
    expect(s().saveStatus).toBe('unsaved');
    const snapshot = s().doc;
    s().markSaving();
    s().addComponent('battery', { x: 100, y: 0 });
    s().markSaved(1, snapshot);
    expect(s().saveStatus).toBe('unsaved');
    expect(s().revision).toBe(1);
    s().markSaving();
    s().markSaved(2, s().doc);
    expect(s().saveStatus).toBe('saved');
  });

  it('does not mark viewport changes as unsaved', () => {
    s().setViewport({ x: 10, y: 20, zoom: 1.5 });
    expect(s().saveStatus).toBe('saved');
    expect(s().doc.layout.viewport).toEqual({ x: 10, y: 20, zoom: 1.5 });
  });

  it('serializes and restores the editor document exactly', () => {
    buildDemo();
    const loaded = loadDesignFromRows(JSON.parse(JSON.stringify(toRows(s().doc))));
    expect(loaded.ok && loaded.document).toEqual(s().doc);
  });
});
