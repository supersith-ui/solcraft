import { FolderOpen, Lock, Globe } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { NewProjectDialog } from '@/features/projects/new-project-dialog';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Projects' };

const dateFormat = new Intl.DateTimeFormat('en-LK', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Colombo',
});

export default async function ProjectsPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: projects, error } = await supabase
    .from('projects')
    .select('id, name, description, visibility, updated_at')
    .eq('owner_id', auth.user!.id)
    .order('updated_at', { ascending: false });

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your projects</h1>
          <p className="text-sm text-muted-foreground">Each project holds one solar system design.</p>
        </div>
        <NewProjectDialog />
      </header>

      {error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Projects could not be loaded. Check your Supabase connection and try again.
        </p>
      ) : !projects || projects.length === 0 ? (
        <Card className="items-center py-14 text-center">
          <FolderOpen className="size-10 text-muted-foreground" />
          <CardHeader className="items-center">
            <CardTitle>No projects yet</CardTitle>
            <CardDescription>Create a project to open the electrical designer.</CardDescription>
          </CardHeader>
          <CardContent>
            <NewProjectDialog trigger={<Button variant="solar">Create your first project</Button>} />
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/projects/${p.id}`} className="block h-full">
                <Card className="h-full transition hover:border-solar hover:shadow-sm">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="truncate">{p.name}</CardTitle>
                      <Badge variant="secondary">
                        {p.visibility === 'public' ? <Globe /> : <Lock />}
                        {p.visibility === 'public' ? 'Public' : 'Private'}
                      </Badge>
                    </div>
                    <CardDescription className="line-clamp-2 min-h-10">
                      {p.description || 'No description'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    Updated {dateFormat.format(new Date(p.updated_at))}
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
