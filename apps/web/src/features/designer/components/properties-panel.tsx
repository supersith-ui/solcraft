'use client';

import { checkProperty, getComponent, getKindDefinition, getPorts, type Finding } from '@solarlab/electrical-domain';
import { Copy, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useEditor } from '../store';
import { PropertyField, propertyFieldKey } from './property-field';

function fmtLimit(q?: { value: number; unit: string }) {
  return q ? `${q.value} ${q.unit}` : '—';
}

export function PropertiesPanel({ findings }: { findings: readonly Finding[] }) {
  const graph = useEditor((s) => s.doc.graph);
  const selection = useEditor((s) => s.selection);
  const update = useEditor((s) => s.updateComponent);

  const component = selection.componentIds.length === 1 ? getComponent(graph, selection.componentIds[0]!) : undefined;

  if (!component) {
    const connection =
      selection.connectionIds.length === 1
        ? graph.connections.find((k) => k.id === selection.connectionIds[0])
        : undefined;
    if (connection) {
      const a = getComponent(graph, connection.source.componentId);
      const b = getComponent(graph, connection.target.componentId);
      const related = findings.filter((f) => f.connectionIds.includes(connection.id));
      return (
        <PanelShell title="Connection">
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">From</dt>
              <dd className="font-mono">{`${a?.label ?? '?'} · ${connection.source.portId}`}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">To</dt>
              <dd className="font-mono">{`${b?.label ?? '?'} · ${connection.target.portId}`}</dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">
            A connection is an electrical relationship between two ports. Cable sizing arrives in a later milestone.
          </p>
          {related.length > 0 && (
            <ul className="space-y-1 text-xs">
              {related.map((f) => (
                <li key={f.id} className="rounded bg-secondary p-2">
                  {f.message}
                </li>
              ))}
            </ul>
          )}
          <Button variant="outline" size="sm" onClick={() => useEditor.getState().deleteSelection()}>
            <Trash2 /> Delete connection
          </Button>
        </PanelShell>
      );
    }
    return (
      <PanelShell title="Properties">
        <p className="text-sm text-muted-foreground">
          {selection.componentIds.length > 1
            ? `${selection.componentIds.length} components selected.`
            : 'Select a component to edit its specifications.'}
        </p>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="text-muted-foreground">Components</dt>
          <dd className="text-right font-mono">{graph.components.length}</dd>
          <dt className="text-muted-foreground">Connections</dt>
          <dd className="text-right font-mono">{graph.connections.length}</dd>
        </dl>
      </PanelShell>
    );
  }

  const def = getKindDefinition(component.kind);
  const ports = getPorts(component);

  return (
    <PanelShell title={def?.label ?? 'Unknown component'}>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => useEditor.getState().duplicateSelection()}>
          <Copy /> Duplicate
        </Button>
        <Button variant="outline" size="sm" onClick={() => useEditor.getState().deleteSelection()}>
          <Trash2 /> Delete
        </Button>
      </div>
      <LabelField
        key={`${component.id}:${component.label}`}
        label={component.label}
        onCommit={(label) => update(component.id, { label })}
      />
      {def ? (
        <div className="space-y-3">
          <h3 className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Specifications</h3>
          {def.properties.map((p) => (
            <PropertyField
              key={propertyFieldKey(component.id, p.key, component.properties[p.key])}
              def={p}
              value={component.properties[p.key]}
              issue={checkProperty(p, component.properties[p.key])}
              onCommit={(value) => update(component.id, { properties: { [p.key]: value } })}
            />
          ))}
          <p className="text-[11px] text-muted-foreground">
            Enter values from the manufacturer datasheet. Missing values are reported as unverified, never assumed.
          </p>
        </div>
      ) : (
        <pre className="overflow-x-auto rounded bg-secondary p-2 text-[11px]">
          {JSON.stringify(component.properties, null, 2)}
        </pre>
      )}
      {ports.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Electrical ports</h3>
          <table className="w-full text-[11px]">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="font-normal">Port</th>
                <th className="font-normal">Type</th>
                <th className="text-right font-normal">Limit</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {ports.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="py-1">{p.name}</td>
                  <td>
                    {p.domain} {p.direction === 'bidirectional' ? '↔' : p.direction === 'input' ? 'in' : 'out'}
                  </td>
                  <td className="text-right">
                    {p.domain === 'AC'
                      ? fmtLimit(p.nominalVoltage)
                      : p.role === 'source'
                        ? fmtLimit(p.sourceVoltage)
                        : `≤ ${fmtLimit(p.voltageLimits?.max)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PanelShell>
  );
}

function LabelField({ label, onCommit }: { label: string; onCommit: (label: string) => void }) {
  const [draft, setDraft] = useState(label);
  return (
    <div className="space-y-1">
      <Label htmlFor="component-label" className="text-xs font-normal text-muted-foreground">
        Label
      </Label>
      <Input
        id="component-label"
        value={draft}
        maxLength={40}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const next = draft.trim();
          if (next && next !== label) onCommit(next);
          else setDraft(label);
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="font-mono"
      />
    </div>
  );
}

function PanelShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-3 py-2.5">
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-3">{children}</div>
    </div>
  );
}
