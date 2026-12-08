'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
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
