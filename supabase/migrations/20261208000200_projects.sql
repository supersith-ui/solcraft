-- Projects and their versions.
-- Each project has exactly one editable draft version. Snapshots and published
-- versions are immutable copies of the draft taken at a point in time.

create type public.project_visibility as enum ('private', 'public');
create type public.version_status as enum ('draft', 'snapshot', 'published');

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  visibility public.project_visibility not null default 'private',
  country_code text not null default 'LK' check (country_code ~ '^[A-Z]{2}$'),
  draft_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_owner_updated_idx on public.projects (owner_id, updated_at desc);
create index projects_public_idx on public.projects (updated_at desc) where visibility = 'public';

create table public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  status public.version_status not null,
  -- Increases on every save of a draft; used for optimistic concurrency.
  revision integer not null default 0 check (revision >= 0),
  schema_version integer not null default 1 check (schema_version >= 1),
  label text check (label is null or char_length(label) between 1 and 120),
  created_by uuid not null references public.profiles (id),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, version_number),
  constraint published_has_timestamp check ((status = 'published') = (published_at is not null))
);

create unique index project_versions_one_draft_idx on public.project_versions (project_id) where status = 'draft';
create index project_versions_project_idx on public.project_versions (project_id, version_number desc);

alter table public.projects
  add constraint projects_draft_version_fk
  foreign key (draft_version_id) references public.project_versions (id) on delete set null
  deferrable initially deferred;

create trigger projects_updated_at before update on public.projects
  for each row execute function extensions.moddatetime (updated_at);
create trigger project_versions_updated_at before update on public.project_versions
  for each row execute function extensions.moddatetime (updated_at);

-- ---------------------------------------------------------------------------
-- Authorization helpers. SECURITY DEFINER so policies on one table can look at
-- another without recursive RLS evaluation; each checks auth.uid() itself.
-- ---------------------------------------------------------------------------

create function public.is_project_owner(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.owner_id = (select auth.uid())
  );
$$;

create function public.can_read_version(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_versions v
    join public.projects p on p.id = v.project_id
    where v.id = p_version_id
      and (
        p.owner_id = (select auth.uid())
        or (v.status = 'published' and p.visibility = 'public')
      )
  );
$$;

create function public.can_edit_version(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_versions v
    join public.projects p on p.id = v.project_id
    where v.id = p_version_id
      and v.status = 'draft'
      and p.owner_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_project_owner(uuid), public.can_read_version(uuid), public.can_edit_version(uuid) from public;
grant execute on function public.is_project_owner(uuid), public.can_read_version(uuid), public.can_edit_version(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Integrity rules that hold for API users (anon, authenticated) no matter
-- which client they use. Trusted database functions and administrators run as
-- other roles and are not restricted here.
-- ---------------------------------------------------------------------------

create function public.guard_project_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and new.owner_id is distinct from old.owner_id then
    raise exception 'Project ownership cannot be changed' using errcode = 'PT403';
  end if;
  if new.draft_version_id is distinct from old.draft_version_id and current_user in ('anon', 'authenticated') then
    raise exception 'The draft version is managed by SolarLab' using errcode = 'PT403';
  end if;
  return new;
end;
$$;

create trigger projects_guard before update on public.projects
  for each row execute function public.guard_project_changes();

create function public.guard_version_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    if old.status = 'draft' then
      raise exception 'The draft version cannot be deleted' using errcode = 'PT403';
    elsif old.status = 'published' then
      raise exception 'Unpublish this version before deleting it' using errcode = 'PT403';
    end if;
    return old;
  end if;

  if new.project_id <> old.project_id or new.version_number <> old.version_number
     or new.created_by <> old.created_by or new.schema_version <> old.schema_version then
    raise exception 'Version identity cannot be changed' using errcode = 'PT403';
  end if;

  if old.status = 'draft' then
    if new.status <> 'draft' then
      raise exception 'A draft is frozen by creating a snapshot, not by changing its status' using errcode = 'PT403';
    end if;
    return new;
  end if;

  -- Frozen versions: the only allowed change is unpublishing (published -> snapshot).
  if old.status = 'published' and new.status = 'snapshot' and new.published_at is null
     and new.revision = old.revision and new.label is not distinct from old.label then
    return new;
  end if;
  raise exception 'Snapshots and published versions are immutable' using errcode = 'PT403';
end;
$$;

create trigger project_versions_guard before update or delete on public.project_versions
  for each row execute function public.guard_version_changes();

-- Versions are created only through create_project / create_snapshot.
create function public.guard_version_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    raise exception 'Versions are created through create_project or create_snapshot' using errcode = 'PT403';
  end if;
  return new;
end;
$$;

create trigger project_versions_insert_guard before insert on public.project_versions
  for each row execute function public.guard_version_insert();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.projects enable row level security;
alter table public.project_versions enable row level security;

create policy "Owners and the public read projects"
  on public.projects for select
  to anon, authenticated
  using (owner_id = (select auth.uid()) or visibility = 'public');

create policy "Users create their own projects"
  on public.projects for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Owners update their projects"
  on public.projects for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners delete their projects"
  on public.projects for delete
  to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners read all versions; the public reads published versions of public projects"
  on public.project_versions for select
  to anon, authenticated
  using (public.can_read_version(id));

create policy "Owners update their versions"
  on public.project_versions for update
  to authenticated
  using (public.is_project_owner(project_id))
  with check (public.is_project_owner(project_id));

create policy "Owners delete their unpublished snapshots"
  on public.project_versions for delete
  to authenticated
  using (public.is_project_owner(project_id) and status = 'snapshot');

revoke insert, update, delete, truncate on public.projects, public.project_versions from anon;
revoke insert, truncate on public.project_versions from authenticated;

-- Every project gets its draft version at creation, so a plain insert is enough.
create function public.create_initial_draft()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version_id uuid;
begin
  insert into public.project_versions (project_id, version_number, status, created_by)
  values (new.id, 1, 'draft', new.owner_id)
  returning id into v_version_id;
  update public.projects set draft_version_id = v_version_id where id = new.id;
  return new;
end;
$$;

revoke execute on function public.create_initial_draft() from public, anon, authenticated;

create trigger projects_create_draft after insert on public.projects
  for each row execute function public.create_initial_draft();
