# Supabase setup

SolarLab uses Supabase for Postgres, authentication and Row Level Security. The web app only ever uses the project URL and the publishable (anon) key. The service-role key is not needed and must never be added to the app.

## Option A: local Supabase (recommended for development)

1. Install Docker and start it.
2. From the repository root: `pnpm db:start`. This runs the Supabase CLI, starts the local stack and applies every file in `supabase/migrations`.
3. Copy `API_URL` and `PUBLISHABLE_KEY` from the output into `apps/web/.env.local` (see `apps/web/.env.example`).
4. `pnpm dev` and open http://localhost:3000.

Useful commands:

- `pnpm db:reset` re-creates the local database from the migrations.
- `pnpm db:test` runs the pgTAP RLS tests in `supabase/tests`.
- `pnpm db:types` regenerates TypeScript types after a schema change.
- Emails sent locally (for example password resets) appear in Mailpit at http://127.0.0.1:54324.

If image pulls from `public.ecr.aws` are blocked on your network, set `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io` before `pnpm db:start`.

## Option B: hosted Supabase project

1. Create a project at https://supabase.com/dashboard. Pick a region close to Sri Lanka (for example Singapore, `ap-southeast-1`).
2. Link the repository and push the migrations:

   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```

   `db push` applies the files in `supabase/migrations` in order. Do not create or change tables in the dashboard: every schema change must be a migration in Git.

3. In the dashboard, open **Project Settings → API** and copy the **Project URL** and the **publishable** key (older projects call it the **anon** key). Put them in `apps/web/.env.local`:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

4. In **Authentication → URL Configuration**, set the Site URL to where the app runs (for example `http://localhost:3000`) and add `http://localhost:3000/auth/confirm` to the redirect URLs.
5. Hosted projects require email confirmation by default. Sign up in the app, click the link in the email, then sign in. To change the confirmation email to use the token-hash link that `/auth/confirm` expects, edit the **Confirm signup** template so the link is:

   ```
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
   ```

6. Optional: run the RLS tests against the hosted database with `npx supabase test db --linked`. The tests run inside a transaction and roll back.

## What the migrations create

| Migration                    | Contents                                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `…0100_profiles.sql`         | `profiles` table, sign-up trigger, RLS                                                                         |
| `…0200_projects.sql`         | `projects`, `project_versions`, authorization helper functions, integrity guards, RLS, automatic draft version |
| `…0300_design.sql`           | `design_components`, `design_connections`, `visual_layouts`, RLS                                               |
| `…0400_design_functions.sql` | `save_draft` (transactional save with revision check) and `create_snapshot`                                    |

## Security notes

- Row Level Security is enabled on every table. A user can only read and change their own private projects; published versions of public projects are readable by anyone; drafts are never public.
- Snapshots and published versions are immutable for every API user.
- `save_draft` runs with the caller's permissions, so RLS applies inside it. `create_snapshot` runs with elevated permissions and checks ownership explicitly.
