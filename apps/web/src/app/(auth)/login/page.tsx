import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/layout/logo';
import { AuthForm } from '@/features/auth/auth-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
        <Logo className="text-lg [&_span_span]:text-primary-foreground/60" />
        <div className="space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight">Design your solar system. Understand how it works.</h1>
          <p className="max-w-md text-primary-foreground/70">
            Draw panels, inverters and batteries as a real electrical schematic. SolarLab checks every connection and
            tells you what it could not verify.
          </p>
        </div>
        <p className="text-xs text-primary-foreground/50">
          Preliminary engineering guidance only. Have final designs reviewed by a qualified electrician.
        </p>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-6">
          <Logo className="text-lg lg:hidden" />
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight">Welcome</h2>
            <p className="text-sm text-muted-foreground">
              {next === '/design/import'
                ? 'Sign in or create an account to keep your design and open it on any device.'
                : 'An account lets you keep designs across devices. You can design without one.'}
            </p>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <AuthForm next={next} />
          <p className="text-center text-sm text-muted-foreground">
            <Link href="/design" className="underline underline-offset-4 hover:text-foreground">
              {next === '/design/import' ? 'Back to the designer' : 'Continue without an account'}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
