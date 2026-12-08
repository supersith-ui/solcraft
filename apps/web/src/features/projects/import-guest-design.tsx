'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Logo } from '@/components/layout/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useIsClient } from '@/hooks/use-is-client';
import { clearLocalDesign, readLocalDesign, type LocalLoadResult } from '@/features/designer/local-design';
import { importGuestDesign } from './actions';

/** Copies the design kept in this browser into a new project in the signed-in user's account. */
export function ImportGuestDesign() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <Logo className="text-lg" />
      {useIsClient() ? (
        <ImportForm />
      ) : (
        <p className="text-sm text-muted-foreground">Reading the design saved in this browser…</p>
      )}
    </main>
  );
}

function readSafely(): LocalLoadResult | null {
  try {
    return readLocalDesign(window.localStorage);
  } catch {
    return { ok: false, error: 'This browser blocks local storage.' };
  }
}

function ImportForm() {
  const router = useRouter();
  const [design] = useState(readSafely);
  const [name, setName] = useState(design?.ok ? design.name : '');
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!design?.ok) return;
    setPending(true);
    setError(undefined);
    const result = await importGuestDesign(name, design.document).catch(() => ({
      ok: false as const,
      error: 'Network error. The design is still in this browser; try again.',
    }));
    if (result.ok) {
      clearLocalDesign(window.localStorage);
      router.replace(`/projects/${result.projectId}`);
      return;
    }
    setError(result.error);
    setPending(false);
  };

  return (
    <>
      {design === null || (design.ok && design.document.graph.components.length === 0) ? (
        <div className="space-y-3">
          <h1 className="text-xl font-semibold">Nothing to save</h1>
          <p className="text-sm text-muted-foreground">There is no design with components in this browser.</p>
          <div className="flex gap-3 text-sm">
            <Link href="/design" className="underline">
              Open the designer
            </Link>
            <Link href="/projects" className="underline">
              Your projects
            </Link>
          </div>
        </div>
      ) : !design.ok ? (
        <div className="space-y-3">
          <h1 className="text-xl font-semibold">The design could not be read</h1>
          <p className="text-sm text-muted-foreground">{design.error}</p>
          <Link href="/design" className="text-sm underline">
            Back to the designer
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold">Save this design to your account</h1>
            <p className="text-sm text-muted-foreground">
              {design.document.graph.components.length} components and {design.document.graph.connections.length}{' '}
              connections will be copied into a new private project. You can then open it on any device.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Project name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex items-center gap-3">
            <Button type="submit" variant="solar" disabled={pending}>
              {pending ? 'Saving…' : 'Save to my projects'}
            </Button>
            <Link href="/design" className="text-sm text-muted-foreground underline">
              Keep designing first
            </Link>
          </div>
        </form>
      )}
    </>
  );
}
