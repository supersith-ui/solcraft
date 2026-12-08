import { redirect } from 'next/navigation';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { createClient } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', data.user.id).maybeSingle();

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <AppSidebar displayName={profile?.display_name ?? data.user.email ?? 'Signed in'} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
