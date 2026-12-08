-- Profiles: public display information for each auth user.
-- Email and other personal data stay in auth.users and are never copied here.

create extension if not exists moddatetime schema extensions;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Public profile per auth user. Contains no email or private data.';

create trigger profiles_updated_at before update on public.profiles
  for each row execute function extensions.moddatetime (updated_at);

-- Create a profile when a user signs up. SECURITY DEFINER because the new user
-- cannot insert rows yet; search_path is pinned so the function cannot be hijacked.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'SolarLab user'), 80)
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

create policy "Profiles are readable by everyone"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Users update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Inserts happen only through the trigger; deletes cascade from auth.users.
revoke insert, delete, truncate on public.profiles from anon, authenticated;
revoke update on public.profiles from anon;
