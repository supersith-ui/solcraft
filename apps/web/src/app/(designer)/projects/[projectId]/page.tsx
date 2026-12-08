import { loadDesignFromRows } from '@solarlab/design-schema';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { Designer } from '@/features/designer/components/designer';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Designer' };

export default async function DesignerPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  if (!z.uuid().safeParse(projectId).success) notFound();

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/login?next=/projects/${projectId}`);

  // RLS returns nothing for projects the user may not read; editing is owner-only in milestone 1.
  const { data: project } = await supabase
    .from('projects')
    .select('id, name, owner_id, draft_version_id')
    .eq('id', projectId)
    .maybeSingle();
  if (!project || project.owner_id !== auth.user.id || !project.draft_version_id) notFound();

  const versionId = project.draft_version_id;
  const [version, components, connections, layout] = await Promise.all([
    supabase.from('project_versions').select('revision').eq('id', versionId).single(),
    supabase
      .from('design_components')
      .select('id, kind, kind_version, catalog_product_id, label, properties')
      .eq('version_id', versionId),
    supabase
      .from('design_connections')
      .select('id, source_component_id, source_port_id, target_component_id, target_port_id, cable_assembly_id')
      .eq('version_id', versionId),
    supabase.from('visual_layouts').select('layout').eq('version_id', versionId).maybeSingle(),
  ]);
  const failed = [version, components, connections, layout].find((r) => r.error);
  if (failed?.error || !version.data) {
    return <LoadError message="The design could not be loaded from the database. Refresh to try again." />;
  }

  const loaded = loadDesignFromRows({
    components: components.data ?? [],
    connections: connections.data ?? [],
    layout: layout.data?.layout ?? null,
  });
  if (!loaded.ok) {
    // Nothing is overwritten: the stored data stays as it is until the problem is fixed.
    return <LoadError message={`This design could not be opened safely: ${loaded.error}`} />;
  }

  return (
    <Designer
      key={project.id}
      projectId={project.id}
      projectName={project.name}
      revision={version.data.revision}
      document={loaded.document}
      loadFindings={loaded.findings}
    />
  );
}

function LoadError({ message }: { message: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 p-6">
      <h1 className="text-xl font-semibold">Design unavailable</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link href="/projects" className="text-sm underline">
        Back to projects
      </Link>
    </main>
  );
}
