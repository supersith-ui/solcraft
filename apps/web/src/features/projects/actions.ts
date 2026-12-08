'use server';

import { parseDesignDocument, toRows } from '@solarlab/design-schema';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { Json } from '@/lib/supabase/database.types';
import { createClient } from '@/lib/supabase/server';

export type CreateProjectState = { error?: string } | undefined;

const projectInput = z.object({
  name: z.string().trim().min(1, 'Give your project a name.').max(120, 'Keep the name under 120 characters.'),
  description: z.string().trim().max(2000).default(''),
});

export async function createProject(_prev: CreateProjectState, formData: FormData): Promise<CreateProjectState> {
  const parsed = projectInput.safeParse({ name: formData.get('name'), description: formData.get('description') ?? '' });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');

  // RLS only allows owner_id = auth.uid(); the database creates the draft version.
  const { data, error } = await supabase
    .from('projects')
    .insert({ owner_id: auth.user.id, name: parsed.data.name, description: parsed.data.description })
    .select('id')
    .single();
  if (error) return { error: 'Could not create the project. Please try again.' };

  revalidatePath('/projects');
  redirect(`/projects/${data.id}`);
}

export async function deleteProject(projectId: string): Promise<void> {
  if (!z.uuid().safeParse(projectId).success) return;
  const supabase = await createClient();
  await supabase.from('projects').delete().eq('id', projectId);
  revalidatePath('/projects');
}

export type ImportGuestResult = { ok: true; projectId: string } | { ok: false; error: string; signIn?: boolean };

/**
 * Copies a design made without an account (kept in the browser) into a new
 * project owned by the signed-in user. The document is validated on the server;
 * RLS limits the insert and the draft save to the caller's own project.
 */
export async function importGuestDesign(name: string, document: unknown): Promise<ImportGuestResult> {
  const parsedName = projectInput.shape.name.safeParse(name);
  if (!parsedName.success) return { ok: false, error: parsedName.error.issues[0]?.message ?? 'Invalid name.' };
  const parsed = parseDesignDocument(document);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: 'Sign in to save this design to your account.', signIn: true };

  const { data: project, error } = await supabase
    .from('projects')
    .insert({ owner_id: auth.user.id, name: parsedName.data, description: '' })
    .select('id')
    .single();
  if (error) return { ok: false, error: 'Could not create the project. Please try again.' };

  const rows = toRows(parsed.document);
  // A new project's draft (created by the insert trigger) starts at revision 0.
  const { error: saveError } = await supabase.rpc('save_draft', {
    p_project_id: project.id,
    p_expected_revision: 0,
    p_components: rows.components as unknown as Json,
    p_connections: rows.connections as unknown as Json,
    p_layout: rows.layout as Json,
  });
  if (saveError) {
    console.error('save_draft failed during guest import', saveError.code, saveError.message);
    // Do not leave an empty project behind; the design is still in the browser.
    await supabase.from('projects').delete().eq('id', project.id);
    return { ok: false, error: 'Saving the design failed. It is still in this browser; try again.' };
  }

  revalidatePath('/projects');
  return { ok: true, projectId: project.id };
}
