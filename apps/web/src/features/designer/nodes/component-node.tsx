'use client';

import type { Port } from '@solarlab/electrical-domain';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import { cn } from '@/lib/utils';
import { portSide, type ComponentNode, type Side } from '../flow';
import { ComponentSymbol } from '../symbols';

const positions: Record<Side, Position> = {
  left: Position.Left,
  right: Position.Right,
  top: Position.Top,
  bottom: Position.Bottom,
};

const severityRing: Record<string, string> = {
  critical: 'ring-2 ring-destructive',
  error: 'ring-2 ring-destructive/70',
  warning: 'ring-2 ring-amber-400',
  unverified: 'ring-1 ring-violet-300',
};

type HandleSpec = { id: string; label: string; side: Side; className: string; title: string };

function handleClass(port: Port | undefined): string {
  if (!port) return '!border-destructive !bg-destructive/20';
  if (port.domain === 'AC') return '!border-ac !bg-card';
  return port.polarity === 'positive' ? '!border-dc-positive !bg-card' : '!border-dc-negative !bg-card';
}

function describe(port: Port): string {
  const parts = [port.domain, port.direction, port.polarity, port.phases].filter(Boolean);
  return `${port.name} (${parts.join(', ')})`;
}

function ComponentNodeView({ data, selected }: NodeProps<ComponentNode>) {
  const { component, ports, orphanPortIds, kindLabel, severity, summary, known } = data;
  const handles: HandleSpec[] = [
    ...ports.map((p) => ({
      id: p.id,
      label: p.name,
      side: portSide(component.kind, p),
      className: handleClass(p),
      title: describe(p),
    })),
    ...orphanPortIds.map((id) => ({
      id,
      label: `${id}?`,
      side: 'left' as Side,
      className: handleClass(undefined),
      title: `Missing port "${id}"`,
    })),
  ];
  const bySide = (side: Side) => handles.filter((h) => h.side === side);
  const vertical = Math.max(bySide('left').length, bySide('right').length);
  const minHeight = Math.max(96, 28 + vertical * 22);

  return (
    <div
      className={cn(
        'relative w-44 rounded-lg border bg-card text-card-foreground shadow-sm transition-shadow',
        selected && 'border-solar shadow-md',
        severity && severityRing[severity],
        !known && 'border-dashed',
      )}
      style={{ minHeight }}
      data-testid={`node-${component.label}`}
    >
      <div className="flex items-center justify-between gap-2 border-b px-2.5 py-1.5">
        <span className="truncate font-mono text-xs font-semibold">{component.label}</span>
        <span className="truncate text-[10px] tracking-wide text-muted-foreground uppercase">{kindLabel}</span>
      </div>
      <div className="flex flex-col items-center px-6 pt-1.5 pb-2">
        <ComponentSymbol kind={component.kind} className="h-10 w-16 text-foreground/80" />
        <span className="mt-1 max-w-full truncate text-center text-[11px] text-muted-foreground">{summary}</span>
      </div>
      {(['left', 'right', 'top', 'bottom'] as const).map((side) =>
        bySide(side).map((h, i, list) => {
          const offset = `${((i + 1) / (list.length + 1)) * 100}%`;
          const horizontal = side === 'left' || side === 'right';
          return (
            <Handle
              key={h.id}
              id={h.id}
              type="source"
              position={positions[side]}
              className={h.className}
              style={horizontal ? { top: offset } : { left: offset }}
              title={h.title}
              data-testid={`port-${component.label}-${h.id}`}
            >
              <span
                className={cn(
                  'pointer-events-none absolute text-[9px] leading-none font-medium whitespace-nowrap text-muted-foreground',
                  side === 'left' && 'top-1/2 left-3 -translate-y-1/2',
                  side === 'right' && 'top-1/2 right-3 -translate-y-1/2',
                  side === 'top' && 'bottom-3 left-1/2 -translate-x-1/2',
                  side === 'bottom' && 'top-3 left-1/2 -translate-x-1/2',
                )}
              >
                {h.label}
              </span>
            </Handle>
          );
        }),
      )}
    </div>
  );
}

export const ComponentNodeComponent = memo(ComponentNodeView);
