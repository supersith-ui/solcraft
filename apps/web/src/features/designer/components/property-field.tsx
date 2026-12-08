'use client';

import type { PropertyDef, PropertyIssue, PropertyValue } from '@solarlab/electrical-domain';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

interface Props {
  def: PropertyDef;
  value: PropertyValue | undefined;
  issue: PropertyIssue | null;
  onCommit: (value: PropertyValue | undefined) => void;
}

function displayValue(value: PropertyValue | undefined): string {
  if (value === undefined) return '';
  if (typeof value === 'object') return String(value.value);
  return String(value);
}

/** Key for PropertyField so its draft resets when the stored value changes (undo, load). */
export function propertyFieldKey(componentId: string, key: string, value: PropertyValue | undefined): string {
  return `${componentId}:${key}:${JSON.stringify(value ?? null)}`;
}

/**
 * Edits one property. Numbers are committed on blur or Enter, not per keystroke,
 * so each edit is one undo step. Units are fixed by the definition and shown,
 * never converted.
 */
export function PropertyField({ def, value, issue, onCommit }: Props) {
  const [draft, setDraft] = useState(displayValue(value));
  const [localError, setLocalError] = useState<string>();

  const id = `prop-${def.key}`;
  const problem = localError ?? (issue?.kind === 'invalid' ? issue.reason : undefined);

  const commitQuantity = () => {
    if (def.type !== 'quantity') return;
    const text = draft.trim();
    if (text === '') {
      setLocalError(undefined);
      if (value !== undefined) onCommit(undefined);
      return;
    }
    const number = Number(text);
    if (!Number.isFinite(number)) {
      setLocalError('Enter a number');
      return;
    }
    setLocalError(undefined);
    if (typeof value !== 'object' || value.value !== number || value.unit !== def.unit)
      onCommit({ value: number, unit: def.unit });
  };

  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {def.label}
        {def.required && value === undefined && (
          <span className="text-violet-600" title="Required for verification">
            •
          </span>
        )}
      </Label>
      {def.type === 'enum' ? (
        <NativeSelect
          id={id}
          value={typeof value === 'string' ? value : ''}
          aria-invalid={Boolean(problem)}
          onChange={(e) => onCommit(e.target.value === '' ? undefined : e.target.value)}
        >
          <option value="">Not specified</option>
          {def.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </NativeSelect>
      ) : def.type === 'quantity' ? (
        <div className="relative">
          <Input
            id={id}
            inputMode="decimal"
            value={draft}
            placeholder="Not specified"
            aria-invalid={Boolean(problem)}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitQuantity}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
            className="pr-12 font-mono"
          />
          {def.unit !== 'count' && (
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-xs text-muted-foreground">
              {def.unit}
            </span>
          )}
        </div>
      ) : (
        <Input
          id={id}
          value={draft}
          maxLength={def.maxLength}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => draft !== displayValue(value) && onCommit(draft === '' ? undefined : draft)}
        />
      )}
      {problem && <p className="text-xs text-destructive">{problem}</p>}
    </div>
  );
}
