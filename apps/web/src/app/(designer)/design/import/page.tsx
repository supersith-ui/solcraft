import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ImportGuestDesign } from '@/features/projects/import-guest-design';
import { getUser } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Save design to your account' };

export default async function ImportGuestDesignPage() {
  if (!(await getUser())) redirect('/login?next=/design/import');
  return <ImportGuestDesign />;
}
