'use client';

import { COMPONENT_KINDS, type ComponentCategory } from '@solarlab/electrical-domain';
import { useReactFlow } from '@xyflow/react';
import { Plus } from 'lucide-react';
import { useEditor } from '../store';
import { ComponentSymbol } from '../symbols';
import { DRAG_MIME } from './canvas';

const categoryLabels: Record<ComponentCategory, string> = {
  generation: 'Generation',
  conversion: 'Conversion',
  storage: 'Storage',
  load: 'Loads',
  grid: 'Grid',
};

export function LibraryPanel({ onAdded }: { onAdded?: () => void }) {
  const { screenToFlowPosition } = useReactFlow();

  const addAtCenter = (kind: string) => {
    const canvas = document.querySelector('[data-testid="design-canvas"]')?.getBoundingClientRect();
    const center = canvas
      ? screenToFlowPosition({ x: canvas.left + canvas.width / 2, y: canvas.top + canvas.height / 2 })
      : { x: 0, y: 0 };
    // Nudge each new component so repeated clicks do not stack exactly.
    const count = useEditor.getState().doc.graph.components.length;
    const offset = (count % 6) * 24;
    useEditor
      .getState()
      .addComponent(kind, { x: Math.round(center.x - 88 + offset), y: Math.round(center.y - 48 + offset) });
    onAdded?.();
  };

  const categories = [...new Set(COMPONENT_KINDS.map((k) => k.category))];

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-3 py-2.5">
        <h2 className="text-sm font-semibold">Components</h2>
        <p className="text-xs text-muted-foreground">Click to add, or drag onto the canvas.</p>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {categories.map((category) => (
          <section key={category} className="space-y-1.5">
            <h3 className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              {categoryLabels[category]}
            </h3>
            {COMPONENT_KINDS.filter((k) => k.category === category).map((k) => (
              <button
                key={k.kind}
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(DRAG_MIME, k.kind);
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onClick={() => addAtCenter(k.kind)}
                className="group flex w-full items-center gap-2.5 rounded-md border bg-card p-2 text-left transition hover:border-solar hover:shadow-xs"
                title={k.description}
                aria-label={`Add ${k.label}`}
              >
                <ComponentSymbol kind={k.kind} className="h-7 w-11 shrink-0 text-foreground/70" />
                <span className="flex-1 text-sm">{k.label}</span>
                <Plus className="size-3.5 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
