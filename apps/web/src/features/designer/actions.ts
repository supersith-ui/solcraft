'use server';

import { parseDesignDocument, toRows } from '@solarlab/design-schema';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import type { Json } from '@/lib/supabase/database.types';

export type SaveResult =
  | { ok: true; revision: number }
  | { ok: false; code: 'invalid' | 'conflict' | 'not_found' | 'unauthenticated' | 'failed'; message: string };

const input = z.object({ projectId: z.uuid(), expectedRevision: z.number().int().min(0) });

/**
 * Saves the draft. The document is validated again on the server with the same
 * schema the editor uses; the database then enforces ownership (RLS), foreign
 * keys and the revision check inside save_draft.
 */
export async function saveDesign(projectId: string, expectedRevision: number, document: unknown): Promise<SaveResult> {
  const ids = input.safeParse({ projectId, expectedRevision });
  if (!ids.success) return { ok: false, code: 'invalid', message: 'Invalid project reference.' };
  const parsed = parseDesignDocument(document);
  if (!parsed.ok) return { ok: false, code: 'invalid', message: parsed.error };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, code: 'unauthenticated', message: 'Your session has expired. Sign in again.' };

  const rows = toRows(parsed.document);
  const { data, error } = await supabase.rpc('save_draft', {
    p_project_id: projectId,
    p_expected_revision: expectedRevision,
    p_components: rows.components as unknown as Json,
    p_connections: rows.connections as unknown as Json,
    p_layout: rows.layout as Json,
  });
  if (error) {
    if (error.code === 'PT409') {
      return {
        ok: false,
        code: 'conflict',
        message: 'This design was saved from another tab or device. Reload to get the latest version.',
      };
    }
    if (error.code === 'PT404') return { ok: false, code: 'not_found', message: 'Project not found.' };
    console.error('save_draft failed', error.code, error.message);
    return { ok: false, code: 'failed', message: 'Saving failed. Your changes are still here; try again.' };
  }
  return { ok: true, revision: data };
}

export async function createSnapshot(projectId: string, label: string): Promise<{ ok: boolean; message: string }> {
  if (!z.uuid().safeParse(projectId).success) return { ok: false, message: 'Invalid project reference.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('create_snapshot', {
    p_project_id: projectId,
    p_label: label.trim().slice(0, 120) || undefined,
    p_publish: false,
  });
  if (error) return { ok: false, message: 'Could not create the version.' };
  return { ok: true, message: 'Version saved.' };
}
