import { makeFinding, type Finding } from '@solarlab/electrical-domain';
import { parseDesignDocument } from './parse';
import { repairDesign } from './repair';
import { fromRows, type DesignRows } from './rows';
import { emptyLayout, layoutSchema, type DesignDocument } from './schema';

export type LoadResult =
  | { readonly ok: true; readonly document: DesignDocument; readonly findings: Finding[] }
  | { readonly ok: false; readonly error: string };

/**
 * Database rows → validated, repaired document ready for the editor.
 * A broken layout never blocks opening the electrical design: it is reset and reported.
 */
export function loadDesignFromRows(rows: DesignRows): LoadResult {
  const findings: Finding[] = [];
  let layout = rows.layout;
  if (layout !== null && layout !== undefined && !layoutSchema.safeParse(layout).success) {
    layout = emptyLayout;
    findings.push(
      makeFinding({
        ruleId: 'load.layout_reset',
        ruleVersion: 1,
        severity: 'warning',
        componentIds: [],
        connectionIds: [],
        message: 'The saved diagram layout could not be read, so components were re-arranged automatically.',
        evidence: {},
        remediation: 'Arrange the components and save again.',
      }),
    );
  }
  const parsed = parseDesignDocument(fromRows({ ...rows, layout }));
  if (!parsed.ok) return parsed;
  const repaired = repairDesign(parsed.document);
  return { ok: true, document: repaired.document, findings: [...findings, ...repaired.findings] };
}
