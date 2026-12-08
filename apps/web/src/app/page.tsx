import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getUser } from '@/lib/supabase/server';

/** Signed-in users land on their projects; everyone else goes straight to the designer. */
export default async function Home() {
  const signedIn = isSupabaseConfigured() && Boolean(await getUser());
  redirect(signedIn ? '/projects' : '/design');
}
