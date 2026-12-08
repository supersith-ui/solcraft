-- RLS tests for projects, versions and design tables.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(47);

-- ---------- helpers (live only inside this transaction) ----------
create function pg_temp.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function pg_temp.anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
end $$;

create function pg_temp.affected(p_sql text) returns integer language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

create function pg_temp.admin() returns void language plpgsql as $$
begin
  execute 'reset role';
end $$;

-- ---------- fixtures ----------
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@example.test', '{"display_name":"Alice"}', 'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bob@example.test', '{}', 'authenticated', 'authenticated');

select is((select display_name from public.profiles where id = '11111111-1111-4111-8111-111111111111'), 'Alice', 'profile created from sign-up metadata');
select is((select display_name from public.profiles where id = '22222222-2222-4222-8222-222222222222'), 'bob', 'profile falls back to email name');

-- Alice creates a private and a public project.
select pg_temp.login('11111111-1111-4111-8111-111111111111');

select lives_ok(
  $$ insert into public.projects (id, owner_id, name) values ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Alice private') $$,
  'a user can create their own project'
);
select lives_ok(
  $$ insert into public.projects (id, owner_id, name, visibility) values ('aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Alice public', 'public') $$,
  'a user can create a public project'
);
select throws_ok(
  $$ insert into public.projects (owner_id, name) values ('22222222-2222-4222-8222-222222222222', 'Forged') $$,
  '42501', null, 'a user cannot create a project owned by someone else'
);
select is((select count(*)::int from public.project_versions where project_id = 'aaaaaaaa-0000-4000-8000-000000000001' and status = 'draft'), 1, 'a draft version is created with the project');
select isnt((select draft_version_id from public.projects where id = 'aaaaaaaa-0000-4000-8000-000000000001'), null, 'project points at its draft');

-- Save a small design into Alice's private draft.
select is(
  public.save_draft(
    'aaaaaaaa-0000-4000-8000-000000000001', 0,
    '[{"id":"c0000000-0000-4000-8000-000000000001","kind":"solar_panel","kind_version":1,"catalog_product_id":null,"label":"PV1","properties":{"voc":{"value":49.6,"unit":"V"}}},
      {"id":"c0000000-0000-4000-8000-000000000002","kind":"solar_panel","kind_version":1,"catalog_product_id":null,"label":"PV2","properties":{}}]',
    '[{"id":"d0000000-0000-4000-8000-000000000001","source_component_id":"c0000000-0000-4000-8000-000000000001","source_port_id":"dc_neg","target_component_id":"c0000000-0000-4000-8000-000000000002","target_port_id":"dc_pos","cable_assembly_id":null}]',
    '{"schemaVersion":1,"viewport":{"x":0,"y":0,"zoom":1},"nodes":{}}'
  ),
  1, 'owner saves the draft and gets revision 1'
);
select throws_ok(
  $$ select public.save_draft('aaaaaaaa-0000-4000-8000-000000000001', 0, '[]', '[]', '{}') $$,
  'PT409', null, 'a stale revision is rejected'
);
select is((select count(*)::int from public.design_components), 2, 'owner reads own components');
select is((select count(*)::int from public.design_connections), 1, 'owner reads own connections');
select is((select (properties -> 'voc' ->> 'value')::numeric from public.design_components where label = 'PV1'), 49.6, 'component properties keep value');
select is((select properties -> 'voc' ->> 'unit' from public.design_components where label = 'PV1'), 'V', 'component properties keep unit');

-- Save into the public project too, then publish it.
select public.save_draft(
  'aaaaaaaa-0000-4000-8000-000000000002', 0,
  '[{"id":"c0000000-0000-4000-8000-000000000009","kind":"battery","kind_version":1,"catalog_product_id":null,"label":"BAT1","properties":{}}]',
  '[]', '{"schemaVersion":1,"viewport":{"x":0,"y":0,"zoom":1},"nodes":{}}'
);
select isnt(public.create_snapshot('aaaaaaaa-0000-4000-8000-000000000002', 'v1', true), null, 'owner publishes a snapshot');
select isnt(public.create_snapshot('aaaaaaaa-0000-4000-8000-000000000001', 'private snapshot', false), null, 'owner takes a private snapshot');

-- Immutability for the owner.
select is(
  pg_temp.affected($q$update public.design_components set label = 'HACK'
     where version_id in (select id from public.project_versions where status <> 'draft')$q$),
  0, 'owner cannot edit components of a frozen version'
);
select throws_ok(
  $$ update public.project_versions set label = 'renamed' where status = 'published' $$,
  'PT403', null, 'owner cannot change a published version'
);
select throws_ok(
  $$ update public.project_versions set status = 'snapshot' where status = 'draft' $$,
  'PT403', null, 'a draft cannot be turned into a snapshot by update'
);
select throws_ok(
  $$ insert into public.project_versions (project_id, version_number, status, created_by) values ('aaaaaaaa-0000-4000-8000-000000000001', 99, 'published', '11111111-1111-4111-8111-111111111111') $$,
  '42501', null, 'versions cannot be inserted directly'
);
select throws_ok(
  $$ update public.projects set owner_id = '22222222-2222-4222-8222-222222222222' where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  null, null, 'owner cannot hand a project to someone else'
);
select is(
  pg_temp.affected($q$delete from public.project_versions where status = 'draft' and project_id = 'aaaaaaaa-0000-4000-8000-000000000001'$q$),
  0, 'the draft cannot be deleted'
);

-- ---------- Bob: another signed-in user ----------
select pg_temp.login('22222222-2222-4222-8222-222222222222');

select is((select count(*)::int from public.projects where id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0, 'other user cannot read a private project by id');
select is((select count(*)::int from public.projects where id = 'aaaaaaaa-0000-4000-8000-000000000002'), 1, 'other user can read a public project');
select is((select count(*)::int from public.project_versions where project_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0, 'other user sees no versions of a private project');
select is((select count(*)::int from public.project_versions where project_id = 'aaaaaaaa-0000-4000-8000-000000000002'), 1, 'other user sees only the published version of a public project');
select is((select status::text from public.project_versions where project_id = 'aaaaaaaa-0000-4000-8000-000000000002'), 'published', '... and it is the published one, not the draft');
select is((select count(*)::int from public.design_components where label like 'PV%'), 0, 'other user cannot read private components');
select is((select count(*)::int from public.design_components where label = 'BAT1'), 1, 'other user reads components of the published version only');
select is((select count(*)::int from public.design_connections), 0, 'other user cannot read private connections');

select is(
  pg_temp.affected($q$update public.projects set name = 'pwned' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$q$),
  0, 'other user cannot update a private project'
);
select is(
  pg_temp.affected($q$update public.projects set name = 'pwned' where id = 'aaaaaaaa-0000-4000-8000-000000000002'$q$),
  0, 'other user cannot update a public project'
);
select is(
  pg_temp.affected($q$delete from public.projects where id = 'aaaaaaaa-0000-4000-8000-000000000002'$q$),
  0, 'other user cannot delete a public project'
);
select throws_ok(
  $$ select public.save_draft('aaaaaaaa-0000-4000-8000-000000000001', 1, '[]', '[]', '{}') $$,
  'PT404', null, 'other user cannot save into a private draft'
);
select throws_ok(
  $$ select public.save_draft('aaaaaaaa-0000-4000-8000-000000000002', 1, '[]', '[]', '{}') $$,
  'PT404', null, 'other user cannot save into a public project''s draft'
);
select throws_ok(
  $$ select public.create_snapshot('aaaaaaaa-0000-4000-8000-000000000001') $$,
  'PT404', null, 'other user cannot snapshot a private project'
);
select throws_ok(
  $$ insert into public.design_components (version_id, id, kind, kind_version, label)
     select draft_version_id, gen_random_uuid(), 'battery', 1, 'X' from public.projects where id = 'aaaaaaaa-0000-4000-8000-000000000002' $$,
  '42501', null, 'other user cannot insert components into someone else''s draft'
);
select is(
  pg_temp.affected($q$update public.profiles set display_name = 'Mallory' where id = '11111111-1111-4111-8111-111111111111'$q$),
  0, 'other user cannot edit someone else''s profile'
);

-- ---------- anonymous visitor ----------
select pg_temp.anon();

select is((select count(*)::int from public.projects), 1, 'anonymous visitor sees only the public project');
select is((select count(*)::int from public.project_versions), 1, 'anonymous visitor sees only the published version');
select is((select count(*)::int from public.design_components), 1, 'anonymous visitor sees only published components');
select throws_ok(
  $$ insert into public.projects (owner_id, name) values ('11111111-1111-4111-8111-111111111111', 'anon') $$,
  '42501', null, 'anonymous visitor cannot create projects'
);
select throws_ok(
  $$ select public.save_draft('aaaaaaaa-0000-4000-8000-000000000002', 1, '[]', '[]', '{}') $$,
  '42501', null, 'anonymous visitor cannot call save_draft'
);

-- ---------- unpublish ----------
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select lives_ok(
  $$ update public.project_versions set status = 'snapshot', published_at = null where status = 'published' $$,
  'owner can unpublish a version'
);
select pg_temp.anon();
select is((select count(*)::int from public.project_versions), 0, 'unpublished version is hidden from the public');

select pg_temp.login('11111111-1111-4111-8111-111111111111');
update public.projects set visibility = 'private' where id = 'aaaaaaaa-0000-4000-8000-000000000002';
select pg_temp.anon();
select is((select count(*)::int from public.projects), 0, 'a project switched to private disappears from the public');

-- ---------- deleting a project removes everything ----------
select pg_temp.login('11111111-1111-4111-8111-111111111111');
select lives_ok($$ delete from public.projects where id = 'aaaaaaaa-0000-4000-8000-000000000001' $$, 'owner deletes a project with snapshots');
select pg_temp.admin();
select is((select count(*)::int from public.design_components where version_id not in (select id from public.project_versions)), 0, 'no orphaned components remain');

select * from finish();
rollback;
