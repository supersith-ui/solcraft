# SolarLab — Claude Code Project Instructions

## 1. Project Overview

SolarLab is a community-driven solar energy design, simulation, and analysis platform.

The initial target market is Sri Lanka, with the intention of expanding internationally in the future.

SolarLab enables DIY homeowners, solar enthusiasts, and existing solar system owners to:

- Visually design solar electrical systems.
- Select real-world solar equipment.
- Connect electrical components through a visual design canvas.
- Validate basic electrical compatibility.
- Simulate solar generation, battery behavior, household consumption, and grid interaction.
- Estimate installation costs, electricity savings, and payback periods.
- Share, explore, and clone community-created designs.

Product positioning:

> "Design your solar system. Understand how it works. Simulate what it produces. Know what it costs."

The product should be approachable for beginners while maintaining sound engineering principles.

SolarLab is an educational and preliminary design tool. It is not a replacement for qualified electrical engineers, professional installation, regulatory approval, or electrical certification.

## 2. Core Product Principles

1. Engineering correctness is more important than visual convenience.
2. Separate electrical topology from visual presentation.
3. Never silently assume missing equipment specifications.
4. Every simulation must be reproducible.
5. Store assumptions, source information, and model versions.
6. Use real component specifications where available.
7. Clearly distinguish verified, community-submitted, and unverified data.
8. Keep the application modular and extensible.
9. Avoid premature microservices.
10. Do not use an LLM as the authority for electrical engineering decisions.

### Initial audience

- DIY homeowners.
- Solar enthusiasts.
- Existing solar installation owners.
- People comparing solar equipment and system configurations.
- Community members contributing equipment information and designs.

### Initial geographical scope

Sri Lanka.

Use:

- Currency: LKR.
- Measurement system: SI.
- Timezone: Asia/Colombo.
- Initial utility support: CEB and LECO.

Design the data model so additional countries, utilities, currencies, and tariff structures can be introduced without major architectural changes.

## 3. Technology Stack

### Frontend

- Next.js with App Router.
- React.
- TypeScript with strict mode.
- Tailwind CSS.
- shadcn/ui.
- React Flow (`@xyflow/react`) for the visual electrical designer.
- Zustand for client-side editor state.
- TanStack Query for asynchronous server state where useful.
- Zod for runtime validation.
- Apache ECharts for simulation and financial charts.
- Lucide icons.

### Backend Platform

Supabase is the primary backend platform.

Use:

- Supabase PostgreSQL for persistent data.
- Supabase Auth for authentication.
- Supabase Storage for datasheets, images, and generated reports.
- Supabase Realtime only where real-time collaboration or updates are required.
- Supabase Edge Functions for appropriate lightweight server-side operations.

Use the official Supabase JavaScript/TypeScript client.

Generate and maintain TypeScript database types from Supabase migrations.

### Simulation and Engineering Engines

Initially, implement pure TypeScript domain modules for:

- Electrical graph operations.
- Basic electrical compatibility validation.
- PV string calculations.
- Basic energy calculations.

Keep these modules independent of React, Next.js, and Supabase.

Later, introduce a Python simulation service using:

- Python.
- FastAPI.
- pvlib.
- NumPy.
- Pandas.
- PVGIS API integration.

Do not put computationally intensive simulations inside Edge Functions.

Keep simulation contracts independent of the implementation language.

### Infrastructure

- Git.
- Docker where useful for local development.
- Supabase CLI.
- GitHub Actions.
- Environment-specific configuration.

Avoid adding infrastructure without a clear requirement.

## 4. Architecture

Use a modular monolith initially.

Do not introduce microservices during the first development milestones.

Organize code around business domains rather than creating large generic utility directories.

Recommended frontend structure:

```
apps/
  web/
    src/
      app/
      components/
        ui/
        layout/
      features/
        designer/
        projects/
        catalog/
        electrical/
        simulation/
        finance/
        community/
      hooks/
      lib/
        supabase/
        validation/
      stores/
      types/

packages/
  design-schema/
  electrical-domain/
  component-registry/
  simulation-contracts/
  shared-types/

supabase/
  migrations/
  seed.sql
  config.toml
  functions/

docs/
  architecture/
  domain/
  decisions/
  engineering/

tests/
```

Keep the structure practical. Do not create empty abstractions or unnecessary packages before they are needed.

### Important architectural boundaries

The following must remain separate:

1. Equipment catalog.
2. Electrical design topology.
3. Visual diagram layout.
4. Simulation inputs and outputs.
5. Financial assumptions and calculations.

The React Flow canvas is a visual representation of the electrical system, not the electrical system itself.

Never use React Flow's internal node or edge representation as the authoritative electrical domain model.

## 5. Visual Electrical Designer

The visual design canvas is the central product experience.

Desktop layout:

- Top toolbar: save, undo, redo, zoom, validate, simulate, share.
- Left panel: component library.
- Center: electrical design canvas.
- Right panel: selected component properties.
- Bottom panel: validation findings and calculation summaries.

### Initial component categories

Generation:

- Solar panel.
- PV string.
- PV array.

DC protection:

- DC fuse.
- DC breaker.
- DC isolator.
- DC surge protection device.

Conversion:

- String inverter.
- Hybrid inverter.
- Off-grid inverter.

Storage:

- Battery.
- Battery bank.
- BMS.

AC protection:

- MCB.
- MCCB.
- RCD.
- RCBO.
- AC surge protection device.

Distribution:

- Distribution board.
- Busbar.

Other:

- Cable.
- Grid connection.
- Energy meter.
- Household load.
- Earthing connection.

Use schematic/vector symbols rather than product photographs in the electrical diagram.

### Canvas interactions

Implement progressively:

- Add components from the library.
- Drag and position components.
- Connect compatible ports.
- Select and edit components.
- Delete and duplicate components.
- Zoom and pan.
- Undo and redo.
- Save and restore a design.
- Display validation findings.
- Auto-arrange components.

Design for approximately 100 components per project initially.

### Electrical ports

Electrical ports must be typed.

A port should support relevant attributes such as:

- ID.
- Name.
- Electrical domain: DC or AC.
- Direction: input, output, bidirectional.
- Polarity where applicable.
- Voltage range.
- Maximum current.
- Phase configuration.
- Frequency where applicable.
- Grounding characteristics.
- Connection constraints.

Do not allow arbitrary connections between incompatible ports without a validation finding.

## 6. Electrical Domain Model

Maintain an explicit electrical graph.

The graph contains:

- Components.
- Electrical ports.
- Connections.
- Optional cable assemblies.

A connection represents an electrical relationship between two ports.

A cable assembly represents the physical conductor and its properties.

A protection device is a separate component with its own terminals and ratings.

Do not combine these three concepts into one generic edge.

### Catalog equipment

Catalog products should contain:

- ID.
- Manufacturer.
- Model.
- Category.
- Datasheet reference.
- Typed specifications.
- Units.
- Revision.
- Verification status.
- Source and provenance.

Specifications must retain their units.

Examples:

- Maximum PV voltage: V.
- MPPT operating range: V.
- Maximum MPPT current: A.
- Maximum PV power: W.
- Battery nominal voltage: V.
- Battery capacity: Ah or kWh.
- Module power: W.
- Module Voc: V.
- Module Isc: A.

Do not mix units or silently convert values.

### Equipment verification status

Use:

- Verified.
- Community confirmed.
- Unverified.

A user-submitted specification must never automatically become verified.

## 7. Database and Supabase Rules

Supabase PostgreSQL is the source of truth for persistent application data.

Use SQL migrations for all schema changes.

Never rely on manually changing production tables through the Supabase dashboard as the only record of a schema change.

Every database change must be represented by a migration committed to Git.

### Suggested core tables

- profiles
- projects
- project_versions
- design_components
- design_connections
- visual_layouts
- catalog_manufacturers
- catalog_products
- product_specifications
- datasheets
- component_verifications
- simulation_runs
- simulation_results
- appliances
- tariff_schedules
- equipment_prices
- public_designs
- comments
- likes
- reports

Refine the schema based on actual feature requirements. Do not create every table before its domain is understood.

### Supabase security

Row Level Security (RLS) must be enabled on all user-accessible tables.

Define explicit policies for:

- Project ownership.
- Private projects.
- Publicly shared projects.
- Published designs.
- Comments and reactions.
- User profiles.
- Catalog contributions.

A user must never be able to access another user's private project by manipulating an ID.

Use `auth.uid()` in appropriate RLS policies.

Do not trust frontend authorization checks as a security boundary.

Never expose the Supabase service-role key to the browser.

Use environment variables for all secrets.

Never commit `.env` files containing secrets.

Use the anonymous/publishable key only in client applications where appropriate.

For privileged operations, use trusted server-side code with the service-role key or an appropriately scoped server-side mechanism.

Validate all input on the server, even when frontend Zod validation exists.

Use database constraints and indexes where appropriate.

### Project versioning

Published designs must reference immutable project versions.

A new edit should create a new version rather than silently changing a published version.

Simulation results must retain the exact project version and equipment specifications used.

### Storage

Use Supabase Storage for:

- Manufacturer datasheets.
- User-uploaded reference documents.
- Project attachments.
- Generated reports.

Use private buckets by default.

Use signed URLs for private downloads.

Validate file types and sizes. Do not trust file extensions.

## 8. Simulation Architecture

The simulation engine must be deterministic and independent of the UI.

Pipeline:

```
Project snapshot -> Normalize inputs -> PV generation -> Energy balance -> Financial calculation -> Results
```

### Simulation levels

Level 1:

- Monthly solar generation.

Level 2:

- Hourly PV generation.
- Household consumption.
- Battery charge and discharge.
- Grid import and export.

Level 3:

- Sub-hourly simulation.

Level 4:

- Detailed electrical analysis.

Start with Level 1 and Level 2.

### PV simulation

Consider:

- Location.
- Module orientation.
- Tilt.
- Installed DC capacity.
- Module characteristics.
- Temperature.
- Inverter efficiency.
- Soiling.
- Wiring losses.
- Shading.
- Mismatch losses.
- Bifacial gain where supported by adequate data.

Use PVGIS through a dedicated provider adapter.

Do not couple the application directly to raw PVGIS response formats.

Store weather source and dataset version.

### Battery simulation

Consider:

- Nominal capacity.
- Usable capacity.
- Minimum and maximum SOC.
- Charge efficiency.
- Discharge efficiency.
- Maximum charge current.
- Maximum discharge current.
- Inverter limits.
- Standby consumption.
- Grid availability.
- Charging and discharging priorities.

### Household loads

Support:

- Rated power.
- Operating schedule.
- Operating duration.
- Duty cycle.
- Startup/surge power.
- Priority.
- AC or DC load type.

### Reproducibility

Every simulation run must store:

- Project version ID.
- Simulation engine version.
- Weather dataset version.
- Tariff schedule version.
- Input assumptions.
- Execution timestamp.
- Status.
- Results.

Do not overwrite historical simulation results when calculation algorithms change.

## 9. Electrical Validation

The validation engine must return structured findings, not a simple boolean.

Severity levels:

- Critical.
- Error.
- Warning.
- Information.
- Unverified.

Examples:

- PV string Voc exceeds inverter maximum voltage.
- MPPT voltage is outside its operating range.
- MPPT input current exceeded.
- PV array power exceeds inverter input limit.
- Battery voltage incompatibility.
- Battery current limits exceeded.
- Cable voltage drop exceeds configured limits.
- Cable ampacity cannot be verified.
- Protection coordination incomplete.
- Earthing information missing.
- Grid interconnection requirements incomplete.

Each finding should include:

- Rule ID.
- Rule version.
- Severity.
- Affected component IDs.
- Message.
- Evidence.
- Recommended remediation.
- Applicable source or standard where known.

Unknown specifications must produce an Unverified finding instead of an assumed passing result.

Cable sizing must account for installation conditions, conductor material, temperature, grouping, voltage drop, protection coordination, and applicable standards.

Do not present a successful validation as proof that an installation is safe or certified.

Engineering rules must be implemented explicitly and tested. Do not allow an LLM to invent or execute electrical validation rules.

## 10. Financial Analysis

The financial engine must be independent of the PV simulator.

Inputs:

- Equipment costs.
- Installation costs.
- Maintenance.
- Replacement assumptions.
- Electricity import tariff.
- Export remuneration.
- Tariff escalation.
- Discount rate.
- Project lifetime.
- Financing assumptions.

Outputs:

- Electricity bill before solar.
- Electricity bill after solar.
- Grid import.
- Grid export.
- Self-consumption.
- Annual savings.
- Simple payback.
- Discounted payback.
- NPV.
- IRR.
- Lifetime cash flow.

Clearly distinguish self-consumption, grid import, and grid export.

Sri Lankan tariff structures must be versioned and sourced from official publications.

Support CEB and LECO separately.

Do not hardcode current electricity tariffs or export remuneration into application logic.

Store effective dates, publication dates, source documents, utility, scheme, and applicable agreement assumptions.

Display uncertainty and assumptions instead of presenting false precision.

## 11. Community Features

Community functionality should support:

- Publishing designs.
- Browsing public designs.
- Cloning designs.
- Comments.
- Likes.
- Reporting inappropriate content.
- Submitting new equipment.
- Submitting corrections and datasheets.
- Moderation.

Private projects must remain private unless the user explicitly publishes them.

Public projects should not reveal exact home addresses, detailed electricity bills, or sensitive household information by default.

Users must be able to remove published content.

Catalog submissions must have a moderation and verification workflow.

## 12. Security and Privacy

- Use Supabase Auth.
- Enforce authorization with RLS.
- Validate all server-side inputs.
- Apply appropriate rate limits.
- Restrict file uploads.
- Protect privileged operations.
- Keep secrets out of source control.
- Use audit logging for important operations.
- Minimize personally identifiable information.
- Keep private project data private.
- Use approximate locations for public designs.

Do not expose detailed home location or electricity usage through public community endpoints.

## 13. Code Quality

- TypeScript strict mode must remain enabled.
- Avoid `any` unless there is a documented reason.
- Prefer small, focused modules.
- Separate domain logic from UI components.
- Keep React components reasonably small.
- Avoid unnecessary abstractions.
- Use meaningful names.
- Handle loading, empty, error, and success states.
- Add tests for engineering calculations.
- Add tests for authorization-sensitive functionality.
- Add tests for serialization and restoration of electrical designs.

Use generated Supabase database types.

Do not duplicate database types manually where generated types are appropriate.

Do not import Supabase directly into pure electrical-domain modules.

Avoid business logic inside React components.

## 14. Testing Strategy

Test the following:

### Frontend

- Canvas interactions.
- Component selection.
- Connection creation.
- Design serialization.
- Design restoration.
- Undo and redo.
- Property editing.

### Electrical domain

- Port compatibility.
- Graph validation.
- PV string calculations.
- Inverter compatibility.
- Battery compatibility.
- Unknown specification handling.

### Backend and database

- RLS policies.
- Project ownership.
- Private/public access.
- Version creation.
- Catalog permissions.
- Storage access.

### Simulation

- Energy balance.
- Battery SOC limits.
- Charge/discharge efficiency.
- Grid import/export.
- Reproducibility.

Use deterministic test fixtures for engineering calculations.

## 15. Development Workflow

Before implementing a feature:

1. Understand the existing architecture.
2. Identify the affected domain.
3. Review relevant database migrations and types.
4. Define data contracts.
5. Identify security implications.
6. Break the work into small tasks.
7. Implement tests.
8. Implement the feature.
9. Run relevant tests and type checks.
10. Review the final changes.

Do not make large architectural changes without explaining why.

Do not overwrite existing user work.

Do not introduce dependencies without a reason.

Keep database migrations small and reviewable.

When multiple Claude Code agents are used, assign separate modules and avoid concurrent edits to shared files.

At the end of each milestone, summarize:

- What was implemented.
- Files changed.
- Database changes.
- Tests executed.
- Known limitations.
- Recommended next steps.

## 16. Product Scope and Safety Boundaries

Initial non-goals:

- Professional electrical certification.
- Automatic grid connection approval.
- Physical inverter control.
- Guaranteed savings.
- Construction-ready electrical documentation.
- Full commercial and industrial electrical design.
- Advanced short-circuit analysis.

All electrical results must be presented as preliminary engineering guidance.

Users should be advised to have final designs reviewed by qualified professionals.

## 17. First Development Milestone

Build the initial SolarLab foundation and a working visual electrical designer.

The first milestone should include:

1. Next.js project setup.
2. Supabase project integration.
3. Authentication foundation.
4. Initial database migrations.
5. RLS policies.
6. Project creation and listing.
7. Visual electrical design canvas.
8. Component library.
9. Typed electrical ports.
10. Basic connection creation.
11. Design serialization.
12. Save and reload designs.
13. Basic graph validation.

### First working demonstration

A user should be able to:

1. Sign in.
2. Create a solar project.
3. Open the electrical designer.
4. Add four solar panels.
5. Connect the panels in series.
6. Add an inverter.
7. Connect the PV string to the inverter.
8. Add a battery.
9. Add a household load.
10. Save the design.
11. Reload the project and see the same diagram.

Simulation is not required for this milestone.

However, the electrical graph and port architecture must be designed correctly from the beginning.

Do not begin with advanced simulation, financial calculations, community features, or roof visualization.

The priority is a reliable foundation and a functional visual designer.
