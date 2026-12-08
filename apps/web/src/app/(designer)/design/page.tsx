import type { Metadata } from 'next';
import { GuestDesigner } from '@/features/designer/components/guest-designer';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Designer' };

/**
 * The designer with no sign-in step. The design is kept in this browser;
 * signing in is only needed to save it to an account.
 */
export default async function GuestDesignPage() {
  const signedIn = isSupabaseConfigured() ? Boolean(await getUser()) : false;
  return <GuestDesigner signedIn={signedIn} accountsAvailable={isSupabaseConfigured()} />;
}
