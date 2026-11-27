# Rose Window

Each control gets an honest audit-readiness score made of three parts: whether its evidence is fresh, how likely an external auditor's sample is to come back with zero exceptions, and whether remediations are on time. Rose Window shows the whole programme at a glance and how it fades if nothing is done before fieldwork. It scores controls, never the people who operate them.

![Screenshot](apps/rose-window/docs/screenshot.png)


## This repository

```text
apps/rose-window/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & standard

Before external audit fieldwork, compliance teams often report "ready" from a static checklist. In reality, evidence decays on a cadence, a small clean internal test gives limited assurance against a larger external draw, and a control that failed earlier is rarely retested at full sample size. Rose Window implements a transparent statistical readiness model using exponential freshness decay, Jeffreys 80th-percentile Beta upper bounds, hypergeometric zero-exception sampling (`C(N − D, n_aud) / C(N, n_aud)`), a small-population cycle rule (`N ≤ 12`), and a 60% retest cap.

## What it looks like

- **Centrepiece:** A cathedral stone-tracery rose window rendered in SVG. Six petals represent the six control domains; each control is a stained-glass pane sized by weight. Fresh, ready panes glow amber-gold; stale evidence turns dusty; failed controls show a crack. Below the window, a pool of coloured light on the stone floor grows with overall readiness, and a time slider scrubs forward to the fieldwork date.
- **Lenses (1–5):** Readiness, Freshness, Pass probability, Domain, Open remediation.
- **Tools:** **Glazier's bench** (log evidence & CSV import), **Lead came** (control register & remediations), **Sunlight** (forward view to fieldwork), **Light table** (what-if clean test tool), **Cartoon** (printable one-page summary).
- **Fallbacks:** Pure SVG with full reduced-motion support, `?nowebgl` compatibility, and an accessible List view toggle showing the exact same data.

## Prerequisites

- Microsoft Fabric workspace on a capacity with the Fabric Apps workload enabled
- Edit permission on the workspace
- Node.js 20+

## Run locally

```bash
npm install
npm run dev -w @x10/rose-window
```

`npm run dev` runs in demo mode with deterministic seeded data and a persona switcher. Use `npm run dev:fabric -w @x10/rose-window` to run against Fabric.

## Deploy

```bash
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
npm run seed:fabric -w @x10/rose-window -- --admin-email you@org.com
```

The first persona (Compliance lead) is the admin role; assign admin to your compliance lead in the `Person` table.

## How it works

| Entity | Key fields | Row security |
| --- | --- | --- |
| `Control` | `code`, `title`, `domain`, `frequency`, `populationSize`, `weight`, `createdBy` | Authenticated read; owner create/update/delete (`claims.sub.eq(item.createdBy)`) |
| `Evidence` | `controlId`, `collectedOn`, `sampleSize`, `exceptions`, `note?`, `createdBy` | Append-only: authenticated read & owner create; no update or delete |
| `Remediation` | `controlId`, `title`, `dueOn`, `status`, `createdBy` | Authenticated read; owner create/update/delete; closure approval admin-only in domain |
| `Fieldwork` | `name`, `startsOn`, `createdBy` | Authenticated read; owner policy at row level, admin-only in domain |

## Known limits

- Admin-only actions (setting the fieldwork date and approving remediation closure) are enforced in domain functions because the row-policy DSL does not express cross-table admin lookups.
- Hypergeometric pass probability assumes uniform random sampling without stratification.
- Rose Window supports audit preparation and is not legal, compliance, or assurance advice.

## Later

- Configurable per-programme auditor sample sizes persisted as a settings entity.
- Automated evidence reminders via Fabric Data Activator.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 9.5 – Rose Window

**Blurb:** Before audit fieldwork, a static checklist hides stale evidence, under-sampled populations, and un-retested exceptions. Rose Window turns your control programme into a cathedral stained-glass window where every pane's brightness reflects freshness, hypergeometric pass probability, and remediation health. Scrub forward to fieldwork to watch the glass dim, log append-only evidence on the Glazier's bench, and test what-if samples on the Light table. Built on Microsoft Fabric Apps for AI at Work — scoring controls, never people.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
