import { Logo } from '@/components/layout/logo';

export default function SetupPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-6">
      <Logo className="text-lg" />
      <h1 className="text-2xl font-semibold">Connect SolarLab to Supabase</h1>
      <p className="text-muted-foreground">
        SolarLab needs a Supabase project. Create <code className="rounded bg-secondary px-1">apps/web/.env.local</code>{' '}
        with your project URL and publishable key, then restart the dev server.
      </p>
      <pre className="overflow-x-auto rounded-lg bg-primary p-4 text-sm text-primary-foreground">
        {`NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable or anon key>`}
      </pre>
      <p className="text-sm text-muted-foreground">
        Full steps, including applying the database migrations, are in <code>docs/setup/supabase.md</code>. Never put
        the service-role key in this file.
      </p>
    </main>
  );
}
