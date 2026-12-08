# SolarLab

SolarLab is a community-driven solar system design and simulation platform, initially for DIY homeowners and solar enthusiasts in Sri Lanka.

> Design your solar system. Understand how it works. Simulate what it produces. Know what it costs.

Milestone 1 delivers the foundation and a working visual electrical designer: sign in, create a project, draw panels, inverters, batteries, loads and grid connections as a schematic, get live electrical validation findings, and save and reload the design from Supabase.

SolarLab gives preliminary engineering guidance only. It is not a substitute for a qualified electrician, regulatory approval or certification.

## Repository layout

```
apps/web/                     Next.js 16 app (App Router)
packages/electrical-domain/   Framework-free electrical model: units, components, ports, graph, validation
packages/design-schema/       Versioned design file format (Zod), migrate, repair, DB row mapping
supabase/migrations/          SQL migrations (schema, RLS, functions)
supabase/tests/               pgTAP Row Level Security tests
docs/                         Architecture and setup guides
```

See [docs/architecture/overview.md](docs/architecture/overview.md) for the design and its trade-offs.

## Local development

Requirements: Node.js 22+, pnpm 10, Docker (for the local Supabase stack).

```bash
pnpm install
pnpm db:start                      # starts local Supabase and applies migrations
cp apps/web/.env.example apps/web/.env.local
# put API_URL and PUBLISHABLE_KEY from the db:start output into .env.local
pnpm dev                           # http://localhost:3000
```

Opening the app goes straight to the designer, with no sign-in. Guest designs are kept in the browser. To keep a design in an account, use "Sign in to save" (local Supabase does not require email confirmation); signed-in users can also create projects from the projects page. The designer also works with no Supabase configured at all, as a browser-only tool.

To use a hosted Supabase project instead, follow [docs/setup/supabase.md](docs/setup/supabase.md).

## Checks

| Command                      | What it runs                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `pnpm typecheck`             | TypeScript (strict) in every workspace                                                          |
| `pnpm lint`                  | ESLint, including the rule that keeps domain packages free of React, Next.js and Supabase       |
| `pnpm format:check`          | Prettier                                                                                        |
| `pnpm test`                  | Vitest unit tests (domain rules, serialization, editor store, React Flow mapping)               |
| `pnpm db:test`               | pgTAP RLS tests against the local database (`pnpm db:start` first)                              |
| `pnpm --filter web test:e2e` | Playwright: the full first-demo script in a browser against local Supabase (`pnpm build` first) |
| `pnpm db:types`              | Regenerates `apps/web/src/lib/supabase/database.types.ts` from the local database               |

## Known limitations (milestone 1)

- Validation uses STC values. Cold-temperature Voc correction, cable sizing, protection devices and earthing are not modelled yet; a string within 10% of the inverter limit gets a warning instead.
- No equipment catalog yet: specifications are typed in by hand and shown as user-entered. `catalog_product_id` and `cable_assembly_id` are reserved columns.
- Only the owner can open a project. Publishing exists in the database (versions, RLS, `create_snapshot`) but there is no public gallery or publish button yet.
- "Save version" creates an immutable snapshot, but there is no UI to browse or restore snapshots yet.
- One editor at a time: a save from a second tab is rejected with a "changed elsewhere" message rather than merged.
- AC is drawn single-line (one port per AC connection with a phase configuration), not as separate L/N/PE terminals.
- Desktop is the primary target. On small screens the side panels open as overlays.

## Recommended next milestone

Equipment catalog and string sizing: catalog tables with verification status and provenance, picking real modules, inverters and batteries in the designer, temperature-corrected string Voc/Vmp checks using Sri Lankan site temperatures, and DC/AC protection components (fuses, breakers, isolators, SPDs). This builds directly on the port model and validation engine, and is needed before simulation results can be trusted.
