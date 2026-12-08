'use client';

import { SEVERITIES, type Finding, type Severity } from '@solarlab/electrical-domain';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useEditor } from '../store';

export const severityMeta: Record<
  Severity,
  { label: string; variant: 'destructive' | 'warning' | 'unverified' | 'info' }
> = {
  critical: { label: 'Critical', variant: 'destructive' },
  error: { label: 'Error', variant: 'destructive' },
  warning: { label: 'Warning', variant: 'warning' },
  unverified: { label: 'Unverified', variant: 'unverified' },
  info: { label: 'Info', variant: 'info' },
};

export function FindingsPanel({ findings }: { findings: readonly Finding[] }) {
  const [open, setOpen] = useState(true);
  const [expanded, setExpanded] = useState<string>();
  const counts = SEVERITIES.map((s) => [s, findings.filter((f) => f.severity === s).length] as const).filter(
    ([, n]) => n > 0,
  );

  return (
    <div className="flex h-full flex-col" data-testid="findings-panel">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-3 border-b px-3 py-2 text-left"
        aria-expanded={open}
      >
        <h2 className="text-sm font-semibold">Validation findings</h2>
        <div className="flex flex-wrap gap-1.5">
          {counts.length === 0 ? (
            <Badge variant="success">No findings</Badge>
          ) : (
            counts.map(([s, n]) => (
              <Badge key={s} variant={severityMeta[s].variant}>
                {n} {severityMeta[s].label}
              </Badge>
            ))
          )}
        </div>
        <span className="ml-auto text-muted-foreground">
          {open ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
        </span>
      </button>
      {open && (
        <div className="flex-1 overflow-y-auto">
          {findings.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">Add components to see checks here.</p>
          ) : (
            <ul className="divide-y">
              {findings.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className="flex w-full items-start gap-2 px-3 py-1.5 text-left text-sm hover:bg-secondary"
                    onClick={() => {
                      setExpanded((e) => (e === f.id ? undefined : f.id));
                      useEditor
                        .getState()
                        .setSelection({ componentIds: f.componentIds, connectionIds: f.connectionIds });
                    }}
                  >
                    <Badge variant={severityMeta[f.severity].variant} className="mt-0.5 w-20">
                      {severityMeta[f.severity].label}
                    </Badge>
                    <span className="flex-1">
                      {f.message}
                      {expanded === f.id && (
                        <span className="mt-1 block space-y-0.5 text-xs text-muted-foreground">
                          <span className="block">→ {f.remediation}</span>
                          {Object.entries(f.evidence).map(([k, v]) => (
                            <span key={k} className="block font-mono">
                              {k}: {v}
                            </span>
                          ))}
                          <span className={cn('block font-mono text-[10px]')}>
                            {f.ruleId} v{f.ruleVersion}
                          </span>
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="px-3 py-2 text-[11px] text-muted-foreground">
            Checks are preliminary guidance, not proof that an installation is safe or compliant. Have final designs
            reviewed by a qualified professional.
          </p>
        </div>
      )}
    </div>
  );
}
