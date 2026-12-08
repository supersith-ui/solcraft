# SolarLab architecture (milestone 1)

SolarLab is a modular monolith: one Next.js app, two framework-free TypeScript packages, and Supabase (Postgres, Auth, RLS). The electrical graph is the source of truth; the React Flow canvas only draws it.

## Modules

```mermaid
flowchart LR
  subgraph Browser
    RF[React Flow canvas] -- gestures --> CMD[Editor store commands]
    PANELS[Library / Properties / Findings] -- edits --> CMD
    CMD --> STORE[(Zustand: DesignDocument, history, save state)]
    STORE -- toFlowNodes / toFlowEdges --> RF
    STORE -- validateGraph --> PANELS
  end
  CMD -. pure functions .-> DOM[packages/electrical-domain]
  STORE -. parse / toRows .-> SCH[packages/design-schema]
  STORE -- saveDesign server action --> SA[Zod parse on server]
  SA -- user session --> RPC[save_draft RPC, SECURITY INVOKER]
  RPC --> DB[(Postgres + RLS)]
  RSC[Server components] -- user session --> DB
```

| Module                                            | Responsibility                                                                                                    | May import                                      |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `packages/electrical-domain`                      | Units, property definitions, component kinds, port derivation, graph commands, series detection, validation rules | nothing framework-specific (enforced by ESLint) |
| `packages/design-schema`                          | `DesignDocument` v1 format, Zod schemas, migrations, repair on load, row mapping                                  | `electrical-domain`, `zod`                      |
| `apps/web/src/features/designer`                  | Editor store, React Flow mapping, nodes, panels, save                                                             | packages, React Flow, Zustand                   |
| `apps/web/src/features/projects`, `features/auth` | Dashboard, project creation, sign-in                                                                              | Supabase server client                          |
| `supabase/migrations`                             | Schema, constraints, RLS, guards, RPCs                                                                            | —                                               |

## Electrical model

- **Component instance**: `id`, `kind`, `kindVersion`, optional `catalogProductId`, `label`, `properties`.
- **Properties** are unit-aware: quantities are stored as `{ value, unit }` and checked against the kind's definition. Wrong units are reported, never converted.
- **Ports** are derived from the kind and the current properties (for example, an inverter's MPPT count and type decide its ports). Each port has id, name, domain (DC/AC), direction, polarity (DC), phase configuration (AC), voltage limits, current limits, and source characteristics where it supplies energy.
- **Connections** link `componentId + portId` pairs and reserve `cableAssemblyId`. A connection is not a cable, and protection devices will be components with their own ports.
- DC terminals are modelled individually (+ and −) because series wiring depends on them. AC uses a single-line port with a phase configuration.

### Validation

`validateGraph` returns structured findings (rule id and version, severity, affected components and connections, message, evidence, remediation). Severities: critical, error, warning, unverified, info. Missing specifications produce **Unverified**, never a pass.

Port compatibility rules include domain mismatch, polarity, direction (output-to-output, input-to-input), self-connection short circuits, AC phase/voltage/frequency, DC voltage limits, MPPT range and input current. Series chains (panels or batteries wired + to −) are detected so a string's summed Voc is compared with the inverter limit.

**Series wiring rule**: DC + to − between two _different_ components is allowed only when both ports declare the same series group (PV modules, battery modules). Anywhere else it is an Error; on the same component it is Critical.

The editor never blocks an electrically wrong connection; it draws it and reports it. Only connections the graph cannot represent (a port to itself, a duplicate) are refused.

## Persistence

- Each project has exactly one **draft** version (created by a trigger when the project is inserted) plus immutable **snapshot** and **published** versions.
- Components and connections are relational rows (`PRIMARY KEY (version_id, id)`, composite foreign keys from connections to components). The layout is one JSON row per version (`visual_layouts`).
- `save_draft` replaces the draft's rows and layout in one transaction and increments a revision. The client sends the revision it loaded; a stale one returns HTTP 409, shown as "Changed elsewhere".
- The client saves explicitly (button or Ctrl+S) and autosaves after 5 seconds without further changes. Viewport changes are stored but do not count as unsaved edits.
- Loading runs parse → migrate → repair. Unknown component kinds and invalid values are kept and reported; connections to missing components are removed and reported; missing positions are auto-placed; an unreadable layout is reset without touching the graph; a structurally invalid document opens nothing and overwrites nothing.

### Designing without an account

- `/` opens the designer at `/design` for anyone who is not signed in. No account is needed to design, validate or read the component library.
- A guest design is kept in the browser (`localStorage`, key `solarlab.guestDesign.v1`) in a versioned envelope with its own revision counter, so a stale tab gets "Changed elsewhere" instead of overwriting newer work. It goes through the same parse → migrate → repair path as a database design, and autosaves after 1 second.
- "Sign in to save" leads through sign-in to `/design/import`, which copies the design into a new private project with the `importGuestDesign` server action (server-side Zod parse, RLS insert, `save_draft`) and then clears the browser copy.
- Everything that writes to the database (projects, drafts, versions and, later, catalog contributions) still requires sign-in, enforced by RLS. Supabase anonymous sign-in was not used: it would create a database user per visitor and needs abuse protection, for no benefit while guests only need one design on one device.

## Database

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  PROFILES ||--o{ PROJECTS : owns
  PROJECTS ||--o{ PROJECT_VERSIONS : has
  PROJECTS |o--o| PROJECT_VERSIONS : draft_version
  PROJECT_VERSIONS ||--o{ DESIGN_COMPONENTS : contains
  PROJECT_VERSIONS ||--o{ DESIGN_CONNECTIONS : contains
  PROJECT_VERSIONS ||--o| VISUAL_LAYOUTS : has
  DESIGN_COMPONENTS ||--o{ DESIGN_CONNECTIONS : source
  DESIGN_COMPONENTS ||--o{ DESIGN_CONNECTIONS : target

  PROFILES {
    uuid id PK, FK
    text display_name
  }
  PROJECTS {
    uuid id PK
    uuid owner_id FK
    text name
    project_visibility visibility
    uuid draft_version_id FK
  }
  PROJECT_VERSIONS {
    uuid id PK
    uuid project_id FK
    int version_number
    version_status status
    int revision
    timestamptz published_at
  }
  DESIGN_COMPONENTS {
    uuid version_id PK, FK
    uuid id PK
    text kind
    uuid catalog_product_id
    jsonb properties
  }
  DESIGN_CONNECTIONS {
    uuid version_id PK, FK
    uuid id PK
    uuid source_component_id FK
    text source_port_id
    uuid target_component_id FK
    text target_port_id
  }
  VISUAL_LAYOUTS {
    uuid version_id PK, FK
    jsonb layout
  }
```

## Authentication and authorization

- Supabase Auth with email and password, cookie sessions via `@supabase/ssr`. `src/proxy.ts` refreshes the session and redirects signed-out users; this is convenience, not security.
- Server code verifies the user with `auth.getUser()`. Server actions re-validate all input with Zod.
- No service-role client exists. Every query runs as the signed-in user, so RLS applies everywhere.

| Table                                                       | Select                                          | Insert                  | Update                                            | Delete                |
| ----------------------------------------------------------- | ----------------------------------------------- | ----------------------- | ------------------------------------------------- | --------------------- |
| `profiles`                                                  | everyone (no PII stored)                        | sign-up trigger only    | own row                                           | cascade only          |
| `projects`                                                  | owner, or `visibility = public`                 | `owner_id = auth.uid()` | owner; owner and draft pointer cannot change      | owner                 |
| `project_versions`                                          | owner, or published version of a public project | functions only          | owner; frozen versions immutable except unpublish | owner, snapshots only |
| `design_components`, `design_connections`, `visual_layouts` | whoever can read the version                    | owner of a draft        | owner of a draft                                  | owner of a draft      |

The 47 pgTAP tests in `supabase/tests/rls_test.sql` cover each row above, including id manipulation by another user and anonymous access.

## Key trade-offs

| Decision                                    | Why                                                                                | Cost                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Store owns the document; React Flow derived | Domain stays free of React Flow types; undo/redo is a stack of immutable documents | A mapping layer (`flow.ts`)                              |
| Rows for graph, JSON for layout             | Foreign keys protect connection integrity; layout has no integrity rules           | Saves touch three tables, handled by one RPC             |
| Ports derived, not stored                   | Ports cannot disagree with specs                                                   | Port ids are checked in the domain, not by a foreign key |
| One mutable draft + immutable snapshots     | Frequent saves without version spam; published designs never change                | History exists only where a snapshot was taken           |
| Allow and flag incompatible connections     | Users see exactly what they drew, with the reason                                  | Drafts can be saved with errors, by design               |
