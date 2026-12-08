export const SEVERITIES = ['critical', 'error', 'warning', 'unverified', 'info'] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface Finding {
  /** Deterministic: same design, same findings, same ids. */
  readonly id: string;
  readonly ruleId: string;
  readonly ruleVersion: number;
  readonly severity: Severity;
  readonly componentIds: readonly string[];
  readonly connectionIds: readonly string[];
  readonly message: string;
  /** The values the rule compared, already formatted with units. */
  readonly evidence: Readonly<Record<string, string>>;
  readonly remediation: string;
  readonly source?: string;
}

export function makeFinding(f: Omit<Finding, 'id'>): Finding {
  const scope = [...f.componentIds, ...f.connectionIds].sort().join(',');
  return { ...f, id: `${f.ruleId}:${scope}:${f.message}` };
}

const order: Record<Severity, number> = { critical: 0, error: 1, warning: 2, unverified: 3, info: 4 };

export function sortFindings(findings: readonly Finding[]): Finding[] {
  return [...findings].sort((a, b) => order[a.severity] - order[b.severity] || a.message.localeCompare(b.message));
}
