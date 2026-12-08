'use client';

import type { Finding } from '@solarlab/electrical-domain';
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type NodeChangeset,
  type EdgeChangeset,
  type Viewport,
} from '@xyflow/react';
import { useCallback, useMemo, useState, type DragEvent } from 'react';
import { toFlowEdges, toFlowNodes, type ComponentNode, type ConnectionEdge } from '../flow';
import { ComponentNodeComponent } from '../nodes/component-node';
import { useEditor } from '../store';

export const DRAG_MIME = 'application/x-solarlab-kind';
const nodeTypes = { component: ComponentNodeComponent };

function applySelect(current: readonly string[], changes: { id: string; selected: boolean }[]): string[] {
  const next = new Set(current);
  for (const c of changes) {
    if (c.selected) next.add(c.id);
    else next.delete(c.id);
  }
  return [...next];
}

export function Canvas({ findings }: { findings: readonly Finding[] }) {
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const { screenToFlowPosition } = useReactFlow();

  const builtNodes = useMemo(() => toFlowNodes(doc, selection, findings), [doc, selection, findings]);
  const edges = useMemo(() => toFlowEdges(doc, selection, findings), [doc, selection, findings]);

  // Local copy only so React Flow can keep measured sizes and live drag positions.
  // Re-derived whenever the document changes (React's "adjust state while rendering" pattern).
  const [nodes, setNodes] = useState<ComponentNode[]>(builtNodes);
  const [derivedFrom, setDerivedFrom] = useState(builtNodes);
  if (derivedFrom !== builtNodes) {
    setDerivedFrom(builtNodes);
    const previous = new Map(nodes.map((n) => [n.id, n]));
    setNodes(
      builtNodes.map((n) => {
        const p = previous.get(n.id);
        return p?.measured ? { ...n, measured: p.measured } : n;
      }),
    );
  }

  const onNodesChange = useCallback((changes: NodeChangeset<ComponentNode>) => {
    // Removals go through onDelete and selection through the store; neither is applied locally.
    const select = changes.getByType('select');
    if (select.length > 0) {
      const { selection: current, setSelection } = useEditor.getState();
      setSelection({ ...current, componentIds: applySelect(current.componentIds, select) });
    }
    for (const c of changes.toArray()) if (c.type === 'remove' || c.type === 'select') changes.remove(c);
    setNodes((current) => changes.applyTo(current));
    const finished: Record<string, { x: number; y: number }> = {};
    for (const c of changes.getByType('position')) {
      if (c.dragging === false && c.position)
        finished[c.id] = { x: Math.round(c.position.x), y: Math.round(c.position.y) };
    }
    if (Object.keys(finished).length > 0) useEditor.getState().moveComponents(finished);
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChangeset<ConnectionEdge>) => {
    const select = changes.getByType('select');
    if (select.length === 0) return;
    const { selection: current, setSelection } = useEditor.getState();
    setSelection({ ...current, connectionIds: applySelect(current.connectionIds, select) });
  }, []);

  const onDelete = useCallback(({ nodes: n, edges: e }: { nodes: ComponentNode[]; edges: ConnectionEdge[] }) => {
    const store = useEditor.getState();
    store.setSelection({ componentIds: n.map((x) => x.id), connectionIds: e.map((x) => x.id) });
    store.deleteSelection();
  }, []);

  const onConnect = useCallback((c: Connection) => {
    if (!c.sourceHandle || !c.targetHandle) return;
    useEditor
      .getState()
      .connect({ componentId: c.source, portId: c.sourceHandle }, { componentId: c.target, portId: c.targetHandle });
  }, []);

  const onMoveEnd = useCallback((_e: unknown, viewport: Viewport) => {
    useEditor.getState().setViewport({ x: viewport.x, y: viewport.y, zoom: viewport.zoom });
  }, []);

  const onDragOver = useCallback((event: DragEvent) => {
    if (event.dataTransfer.types.includes(DRAG_MIME)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    }
  }, []);

  const onDrop = useCallback(
    (event: DragEvent) => {
      const kind = event.dataTransfer.getData(DRAG_MIME);
      if (!kind) return;
      event.preventDefault();
      const p = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      useEditor.getState().addComponent(kind, { x: Math.round(p.x - 88), y: Math.round(p.y - 48) });
    },
    [screenToFlowPosition],
  );

  const [defaultViewport] = useState(() => useEditor.getState().doc.layout.viewport);

  return (
    <div className="h-full w-full" onDragOver={onDragOver} onDrop={onDrop} data-testid="design-canvas">
      <ReactFlow<ComponentNode, ConnectionEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onDelete={onDelete}
        onConnect={onConnect}
        onMoveEnd={onMoveEnd}
        defaultViewport={defaultViewport}
        connectionMode={ConnectionMode.Loose}
        connectionLineType={ConnectionLineType.SmoothStep}
        deleteKeyCode={['Delete', 'Backspace']}
        multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
        snapToGrid
        snapGrid={[10, 10]}
        minZoom={0.2}
        maxZoom={2.5}
        proOptions={{ hideAttribution: false }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} />
        <Controls position="bottom-left" />
        <MiniMap position="bottom-right" pannable zoomable className="!hidden md:!block" />
      </ReactFlow>
    </div>
  );
}
