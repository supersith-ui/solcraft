-- save_draft: replaces the draft's graph and layout in one transaction.
-- SECURITY INVOKER: it runs with the caller's rights, so RLS applies to every
-- statement inside it. Optimistic concurrency: the caller sends the revision it
-- loaded; a stale revision is rejected (HTTP 409 through PostgREST).
create function public.save_draft(
  p_project_id uuid,
  p_expected_revision integer,
  p_components jsonb,
  p_connections jsonb,
  p_layout jsonb
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_version_id uuid;
  v_revision integer;
begin
  if jsonb_typeof(p_components) <> 'array' or jsonb_typeof(p_connections) <> 'array' or jsonb_typeof(p_layout) <> 'object' then
    raise exception 'Invalid design payload' using errcode = '22023';
  end if;
  if jsonb_array_length(p_components) > 500 or jsonb_array_length(p_connections) > 2000 then
    raise exception 'Design exceeds size limits' using errcode = '22023';
  end if;

  select v.id, v.revision into v_version_id, v_revision
  from public.project_versions v
  where v.project_id = p_project_id and v.status = 'draft'
  for update;

  if v_version_id is null or not public.can_edit_version(v_version_id) then
    raise exception 'Project not found' using errcode = 'PT404';
  end if;
  if v_revision <> p_expected_revision then
    raise exception 'The design was changed elsewhere (revision % expected, % stored)', p_expected_revision, v_revision
      using errcode = 'PT409';
  end if;

  delete from public.design_connections where version_id = v_version_id;
  delete from public.design_components where version_id = v_version_id;

  insert into public.design_components (version_id, id, kind, kind_version, catalog_product_id, label, properties)
  select v_version_id, x.id, x.kind, x.kind_version, x.catalog_product_id, x.label, coalesce(x.properties, '{}'::jsonb)
  from jsonb_to_recordset(p_components)
    as x(id uuid, kind text, kind_version integer, catalog_product_id uuid, label text, properties jsonb);

  insert into public.design_connections (version_id, id, source_component_id, source_port_id, target_component_id, target_port_id, cable_assembly_id)
  select v_version_id, x.id, x.source_component_id, x.source_port_id, x.target_component_id, x.target_port_id, x.cable_assembly_id
  from jsonb_to_recordset(p_connections)
    as x(id uuid, source_component_id uuid, source_port_id text, target_component_id uuid, target_port_id text, cable_assembly_id uuid);

  insert into public.visual_layouts (version_id, schema_version, layout)
  values (v_version_id, coalesce((p_layout ->> 'schemaVersion')::integer, 1), p_layout)
  on conflict (version_id) do update set schema_version = excluded.schema_version, layout = excluded.layout;

  update public.project_versions set revision = revision + 1 where id = v_version_id
  returning revision into v_revision;
  update public.projects set updated_at = now() where id = p_project_id;

  return v_revision;
end;
$$;

revoke execute on function public.save_draft(uuid, integer, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_draft(uuid, integer, jsonb, jsonb, jsonb) to authenticated;

-- create_snapshot: freezes a copy of the draft as a new immutable version.
-- SECURITY DEFINER because frozen versions cannot be written by API roles;
-- ownership is therefore checked explicitly before anything is copied.
create function public.create_snapshot(p_project_id uuid, p_label text default null, p_publish boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_draft public.project_versions;
  v_new_id uuid;
  v_number integer;
begin
  if (select auth.uid()) is null or not public.is_project_owner(p_project_id) then
    raise exception 'Project not found' using errcode = 'PT404';
  end if;

  select * into v_draft from public.project_versions
  where project_id = p_project_id and status = 'draft'
  for update;
  if v_draft.id is null then
    raise exception 'Project has no draft' using errcode = 'PT404';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_number
  from public.project_versions where project_id = p_project_id;

  insert into public.project_versions (project_id, version_number, status, revision, schema_version, label, created_by, published_at)
  values (
    p_project_id, v_number,
    case when p_publish then 'published'::public.version_status else 'snapshot'::public.version_status end,
    v_draft.revision, v_draft.schema_version, nullif(trim(p_label), ''), (select auth.uid()),
    case when p_publish then now() end
  )
  returning id into v_new_id;

  insert into public.design_components (version_id, id, kind, kind_version, catalog_product_id, label, properties)
  select v_new_id, id, kind, kind_version, catalog_product_id, label, properties
  from public.design_components where version_id = v_draft.id;

  insert into public.design_connections (version_id, id, source_component_id, source_port_id, target_component_id, target_port_id, cable_assembly_id)
  select v_new_id, id, source_component_id, source_port_id, target_component_id, target_port_id, cable_assembly_id
  from public.design_connections where version_id = v_draft.id;

  insert into public.visual_layouts (version_id, schema_version, layout)
  select v_new_id, schema_version, layout from public.visual_layouts where version_id = v_draft.id;

  return v_new_id;
end;
$$;

revoke execute on function public.create_snapshot(uuid, text, boolean) from public, anon;
grant execute on function public.create_snapshot(uuid, text, boolean) to authenticated;
