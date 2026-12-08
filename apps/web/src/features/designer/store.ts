import {
  addComponent as addToGraph,
  connect as connectInGraph,
  createComponent,
  duplicateComponents,
  removeComponents,
  removeConnections,
  updateComponent as updateInGraph,
  type Finding,
  type PortRef,
  type PropertyValue,
} from '@solarlab/electrical-domain';
import type { DesignDocument, NodePosition, VisualLayout } from '@solarlab/design-schema';
import { create } from 'zustand';
import type { SaveTarget } from './save-result';

/**
 * Editor state. The DesignDocument (electrical graph + layout) is the source
 * of truth; React Flow nodes and edges are derived from it in flow.ts.
 * Every change goes through a command here, which calls the pure domain
 * functions, so no electrical logic lives in React components.
 */

export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error' | 'conflict';

export interface Selection {
  readonly componentIds: readonly string[];
  readonly connectionIds: readonly string[];
}

const emptySelection: Selection = { componentIds: [], connectionIds: [] };
const HISTORY_LIMIT = 100;

export interface EditorState {
  /** 'local' for a design made without an account, kept in this browser. */
  saveTarget: SaveTarget;
  projectId: string;
  projectName: string;
  revision: number;
  doc: DesignDocument;
  past: DesignDocument[];
  future: DesignDocument[];
  selection: Selection;
  loadFindings: Finding[];
  saveStatus: SaveStatus;
  saveMessage?: string;
  savedDoc: DesignDocument;
  lastSavedAt?: number;
  notice?: string;

  initialize(input: {
    saveTarget?: SaveTarget;
    projectId: string;
    projectName: string;
    revision: number;
    doc: DesignDocument;
    loadFindings: Finding[];
  }): void;
  addComponent(kind: string, position: NodePosition): string;
  moveComponents(positions: Readonly<Record<string, NodePosition>>): void;
  updateComponent(
    id: string,
    changes: { label?: string; properties?: Record<string, PropertyValue | undefined> },
  ): void;
  connect(source: PortRef, target: PortRef): void;
  deleteSelection(): void;
  deleteConnections(ids: readonly string[]): void;
  duplicateSelection(): void;
  setSelection(selection: Selection): void;
  setViewport(viewport: VisualLayout['viewport']): void;
  undo(): void;
  redo(): void;
  clearNotice(): void;
  markSaving(): void;
  markSaved(revision: number, savedDoc: DesignDocument): void;
  markSaveFailed(message: string, conflict: boolean): void;
}

function isDirty(doc: DesignDocument, saved: DesignDocument): boolean {
  return doc.graph !== saved.graph || doc.layout.nodes !== saved.layout.nodes;
}

const newId = () => crypto.randomUUID();

export const useEditor = create<EditorState>()((set, get) => {
  /** Applies a document change as one undoable step. */
  const commit = (next: DesignDocument, extra: Partial<EditorState> = {}) => {
    const { doc, past, savedDoc, saveStatus } = get();
    if (next === doc) return;
    set({
      doc: next,
      past: [...past.slice(-(HISTORY_LIMIT - 1)), doc],
      future: [],
      saveStatus:
        saveStatus === 'saving' || saveStatus === 'conflict'
          ? saveStatus
          : isDirty(next, savedDoc)
            ? 'unsaved'
            : 'saved',
      ...extra,
    });
  };

  const restore = (doc: DesignDocument, past: DesignDocument[], future: DesignDocument[]) => {
    const { savedDoc, saveStatus } = get();
    set({
      doc,
      past,
      future,
      selection: emptySelection,
      saveStatus:
        saveStatus === 'saving' || saveStatus === 'conflict'
          ? saveStatus
          : isDirty(doc, savedDoc)
            ? 'unsaved'
            : 'saved',
    });
  };

  return {
    saveTarget: 'cloud',
    projectId: '',
    projectName: '',
    revision: 0,
    doc: {
      schemaVersion: 1,
      graph: { components: [], connections: [] },
      layout: { schemaVersion: 1, viewport: { x: 0, y: 0, zoom: 1 }, nodes: {} },
    },
    past: [],
    future: [],
    selection: emptySelection,
    loadFindings: [],
    saveStatus: 'saved',
    savedDoc: {
      schemaVersion: 1,
      graph: { components: [], connections: [] },
      layout: { schemaVersion: 1, viewport: { x: 0, y: 0, zoom: 1 }, nodes: {} },
    },

    initialize: ({ saveTarget = 'cloud', projectId, projectName, revision, doc, loadFindings }) =>
      set({
        saveTarget,
        projectId,
        projectName,
        revision,
        doc,
        savedDoc: doc,
        past: [],
        future: [],
        selection: emptySelection,
        loadFindings,
        saveStatus: 'saved',
        saveMessage: undefined,
        notice: undefined,
      }),

    addComponent: (kind, position) => {
      const { doc } = get();
      const component = createComponent(doc.graph, kind, newId());
      commit(
        {
          ...doc,
          graph: addToGraph(doc.graph, component),
          layout: { ...doc.layout, nodes: { ...doc.layout.nodes, [component.id]: position } },
        },
        { selection: { componentIds: [component.id], connectionIds: [] } },
      );
      return component.id;
    },

    moveComponents: (positions) => {
      const { doc } = get();
      const changed = Object.entries(positions).some(([id, p]) => {
        const old = doc.layout.nodes[id];
        return !old || old.x !== p.x || old.y !== p.y;
      });
      if (!changed) return;
      commit({ ...doc, layout: { ...doc.layout, nodes: { ...doc.layout.nodes, ...positions } } });
    },

    updateComponent: (id, changes) => {
      const { doc } = get();
      commit({ ...doc, graph: updateInGraph(doc.graph, id, changes) });
    },

    connect: (source, target) => {
      const { doc } = get();
      const result = connectInGraph(doc.graph, newId(), source, target);
      if (!result.ok) {
        const reasons = {
          same_port: 'A port cannot be connected to itself.',
          duplicate: 'These ports are already connected.',
          unknown_port: 'That port does not exist on the component.',
        } as const;
        set({ notice: reasons[result.reason] });
        return;
      }
      commit(
        { ...doc, graph: result.graph },
        { selection: { componentIds: [], connectionIds: [result.connection.id] } },
      );
    },

    deleteSelection: () => {
      const { doc, selection } = get();
      if (selection.componentIds.length === 0 && selection.connectionIds.length === 0) return;
      let graph = removeConnections(doc.graph, selection.connectionIds);
      graph = removeComponents(graph, selection.componentIds);
      const nodes = { ...doc.layout.nodes };
      for (const id of selection.componentIds) delete nodes[id];
      commit({ ...doc, graph, layout: { ...doc.layout, nodes } }, { selection: emptySelection });
    },

    deleteConnections: (ids) => {
      const { doc } = get();
      if (ids.length === 0) return;
      commit({ ...doc, graph: removeConnections(doc.graph, ids) }, { selection: emptySelection });
    },

    duplicateSelection: () => {
      const { doc, selection } = get();
      if (selection.componentIds.length === 0) return;
      const { graph, idMap } = duplicateComponents(doc.graph, selection.componentIds, newId);
      const nodes = { ...doc.layout.nodes };
      for (const [from, to] of idMap) {
        const p = doc.layout.nodes[from] ?? { x: 0, y: 0 };
        nodes[to] = { x: p.x + 40, y: p.y + 40 };
      }
      commit(
        { ...doc, graph, layout: { ...doc.layout, nodes } },
        { selection: { componentIds: [...idMap.values()], connectionIds: [] } },
      );
    },

    setSelection: (selection) => set({ selection }),

    // Viewport is saved with the layout but is not an undoable or "unsaved" change.
    setViewport: (viewport) => {
      const { doc, savedDoc } = get();
      set({
        doc: { ...doc, layout: { ...doc.layout, viewport } },
        savedDoc: { ...savedDoc, layout: { ...savedDoc.layout, viewport } },
      });
    },

    undo: () => {
      const { past, doc, future } = get();
      const previous = past[past.length - 1];
      if (!previous) return;
      restore({ ...previous, layout: { ...previous.layout, viewport: doc.layout.viewport } }, past.slice(0, -1), [
        doc,
        ...future,
      ]);
    },

    redo: () => {
      const { past, doc, future } = get();
      const next = future[0];
      if (!next) return;
      restore({ ...next, layout: { ...next.layout, viewport: doc.layout.viewport } }, [...past, doc], future.slice(1));
    },

    clearNotice: () => set({ notice: undefined }),

    markSaving: () => set({ saveStatus: 'saving', saveMessage: undefined }),

    markSaved: (revision, savedDoc) => {
      const { doc } = get();
      set({
        revision,
        savedDoc,
        lastSavedAt: Date.now(),
        saveStatus: isDirty(doc, savedDoc) ? 'unsaved' : 'saved',
        saveMessage: undefined,
      });
    },

    markSaveFailed: (message, conflict) => set({ saveStatus: conflict ? 'conflict' : 'error', saveMessage: message }),
  };
});
