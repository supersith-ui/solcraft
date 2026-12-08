-- The electrical graph (components and connections) and the visual layout of
-- each project version. Graph and layout are stored separately: the layout is
-- presentation only and never needed to understand the electrical system.
-- Ports are not stored; they are derived from the component kind and properties
-- by the electrical-domain package, which also validates port references.

create table public.design_components (
  version_id uuid not null references public.project_versions (id) on delete cascade,
  id uuid not null,
  kind text not null check (kind ~ '^[a-z][a-z0-9_]{0,63}$'),
  kind_version integer not null check (kind_version >= 1),
  -- Foreign key added when the equipment catalog tables exist.
  catalog_product_id uuid,
  label text not null check (char_length(trim(label)) between 1 and 40),
  properties jsonb not null default '{}'::jsonb check (jsonb_typeof(properties) = 'object'),
  created_at timestamptz not null default now(),
  primary key (version_id, id)
);

create table public.design_connections (
  version_id uuid not null references public.project_versions (id) on delete cascade,
  id uuid not null,
  source_component_id uuid not null,
  source_port_id text not null check (source_port_id ~ '^[a-z0-9_]{1,64}$'),
  target_component_id uuid not null,
  target_port_id text not null check (target_port_id ~ '^[a-z0-9_]{1,64}$'),
  -- Foreign key added when cable assemblies exist. A connection is not a cable.
  cable_assembly_id uuid,
  created_at timestamptz not null default now(),
  primary key (version_id, id),
  foreign key (version_id, source_component_id) references public.design_components (version_id, id) on delete cascade,
  foreign key (version_id, target_component_id) references public.design_components (version_id, id) on delete cascade,
  constraint connection_not_to_same_port check (
    source_component_id <> target_component_id or source_port_id <> target_port_id
  )
);

create index design_connections_source_idx on public.design_connections (version_id, source_component_id);
create index design_connections_target_idx on public.design_connections (version_id, target_component_id);

create table public.visual_layouts (
  version_id uuid primary key references public.project_versions (id) on delete cascade,
  schema_version integer not null default 1 check (schema_version >= 1),
  layout jsonb not null check (jsonb_typeof(layout) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger visual_layouts_updated_at before update on public.visual_layouts
  for each row execute function extensions.moddatetime (updated_at);

alter table public.design_components enable row level security;
alter table public.design_connections enable row level security;
alter table public.visual_layouts enable row level security;

-- Same rules for all three tables: read if you can read the version; write only
-- the draft version of a project you own. Snapshots and published versions are
-- therefore read-only for every API user.
do $$
declare
  t text;
begin
  foreach t in array array['design_components', 'design_connections', 'visual_layouts'] loop
    execute format('create policy "Readable with the version" on public.%I for select to anon, authenticated using (public.can_read_version(version_id))', t);
    execute format('create policy "Owners insert into drafts" on public.%I for insert to authenticated with check (public.can_edit_version(version_id))', t);
    execute format('create policy "Owners update drafts" on public.%I for update to authenticated using (public.can_edit_version(version_id)) with check (public.can_edit_version(version_id))', t);
    execute format('create policy "Owners delete from drafts" on public.%I for delete to authenticated using (public.can_edit_version(version_id))', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon', t);
  end loop;
end;
$$;
