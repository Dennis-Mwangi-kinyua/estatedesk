# EstateDesk

EstateDesk is a property operations platform for landlords, property managers, finance teams, caretakers, and tenants. It brings rental billing, payments, maintenance, inspections, and owner reporting into one workspace. It is built for Kenyan rental operations, including M-Pesa payments and metered water billing.

[Website](https://estatedesk.co.ke) · [Open the web app](https://estatedesk.co.ke/login) · [Get EstateDesk apps](https://estatedesk.co.ke/downloads) · [Documentation](docs/README.md) · [Developer onboarding](docs/DEVELOPER_ONBOARDING.md)

## What EstateDesk does

| Area | Workflows |
| --- | --- |
| Portfolio and tenancy | Manage properties, buildings, units, tenants, leases, and vacancies. |
| Billing and collections | Issue rent and water bills, collect M-Pesa payments, verify submitted proofs, reconcile bank statements, and follow up on arrears. |
| Maintenance and field operations | Assign maintenance, capture meter readings and photo evidence, perform inspections, and review completion reports. |
| Move-outs and accounting | Prepare settlements, request arrears approval, record refund evidence, and post audited entries to the organization ledger. |
| Tenant and owner services | Give tenants access to bills, receipts, leases, and maintenance. Give owners access to statements and payout records. |

See the [feature catalogue](docs/FEATURE_CATALOGUE.md) and [cross-platform coverage](docs/CROSS_PLATFORM_READINESS.md) for role and client availability.

## Applications

| Client | Source | Technology |
| --- | --- | --- |
| Web app | [Open EstateDesk](https://estatedesk.co.ke) · [Sign in](https://estatedesk.co.ke/login) · [`apps/web`](apps/web) | Next.js, React, and TypeScript |
| Installable web app (PWA) | [Open the web app](https://estatedesk.co.ke) · [Installation and release info](docs/INSTALLABLE_RELEASES.md) | Install from a supported browser |
| Android | [Download options](https://estatedesk.co.ke/downloads#android) · [Mobile app source](apps/mobile/README.md) | Expo and React Native |
| iOS | [Download options](https://estatedesk.co.ke/downloads#ios) · [Mobile app source](apps/mobile/README.md) | Expo and React Native |
| Windows desktop | [Download options](https://estatedesk.co.ke/downloads#windows) · [Desktop app source](apps/desktop/README.md) | Electron and JavaScript |
| macOS and Linux desktop | [Desktop release instructions](docs/INSTALLABLE_RELEASES.md) · [Desktop app source](apps/desktop/README.md) | Electron and JavaScript |

The Next.js application serves the website, signed-in workspaces, and APIs. The mobile clients use the authenticated APIs. The desktop app loads the hosted workspace in an Electron window. All clients use the same backend for permissions and business operations.

## Get EstateDesk

Use the public download page to choose an app for your device:

| App | Download page |
| --- | --- |
| Web app | [Open EstateDesk](https://estatedesk.co.ke) or [sign in](https://estatedesk.co.ke/login) |
| Installable web app (PWA) | [Open EstateDesk in a supported browser](https://estatedesk.co.ke) and use the browser’s install option |
| Android | [Android download](https://estatedesk.co.ke/downloads#android) |
| iPhone and iPad | [iOS download](https://estatedesk.co.ke/downloads#ios) |
| Windows desktop | [Windows download](https://estatedesk.co.ke/downloads#windows) |
| macOS and Linux desktop | [Build and release instructions](docs/INSTALLABLE_RELEASES.md) |

The Windows and mobile links open the matching section of the download page. A direct installer or store button appears there only after a public release URL has been configured. If a section says **Coming soon**, that app does not yet have a public download; preview build artifacts are not public downloads. macOS and Linux desktop packages are currently documented for build and review, but are not listed as public downloads. See [installable release instructions](docs/INSTALLABLE_RELEASES.md) for artifact types, signing, and distribution requirements.

## Get started

Use Node.js 24.3 or newer on the Node.js 24 LTS line, npm with workspace support, Git, and a PostgreSQL database dedicated to development. Run these commands from the repository root.

1. Copy the environment template.

   ```sh
   cp .env.example .env
   ```

2. Set the development database URLs and replace the secret placeholders. Make those environment values available to the Next.js workspace under `apps/web`. Follow the [environment setup](docs/DEVELOPER_ONBOARDING.md#configure-the-environment) for the required values and platform-specific setup.

3. Install dependencies, apply migrations, and start the web app.

   ```sh
   npm ci
   npx prisma migrate deploy
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). For sample data, review [the seed script](prisma/seed.ts) and run `npm run seed` against your development database.

See the [environment reference](docs/ENVIRONMENT.md) for payments, storage, notifications, and other integrations.

## Repository structure

| Path | Contents |
| --- | --- |
| [`apps/web/src/app`](apps/web/src/app) | Website, workspaces, route handlers, and APIs |
| [`apps/web/src/features`](apps/web/src/features) and [`apps/web/src/lib`](apps/web/src/lib) | Feature workflows, permissions, and shared server logic |
| [`apps/mobile`](apps/mobile) and [`apps/desktop`](apps/desktop) | Mobile and desktop clients |
| [`packages`](packages) and [`services`](services) | Shared contracts, libraries, and domain packages |
| [`prisma`](prisma) | PostgreSQL schema, migrations, and seed data |
| [`tests`](tests) and [`scripts`](scripts) | Automated checks and development and release tooling |

See the [architecture overview](docs/PROJECT_DOCUMENTATION.md) and [domain package boundaries](docs/architecture/SERVICES.md) for implementation details.

## Verify changes

| Command | Check |
| --- | --- |
| `npm run lint` and `npm run typecheck` | Web lint and TypeScript checks |
| `npm test` | Application tests, including browser-backed checks |
| `npm run test:integration` | Integration tests against a disposable local `TEST_DATABASE_URL` |
| `npm run mobile:typecheck` and `npm run mobile:bundle` | Mobile types and iOS and Android bundle exports |
| `npm run desktop:test` and `npm run desktop:smoke` | Desktop behavior and an Electron launch check |
| `npm run build` | Production web build |

For browser setup, platform toolchains, and troubleshooting, follow the [developer onboarding guide](docs/DEVELOPER_ONBOARDING.md).

## Deploy and release

- **Web and API** · Use the [deployment guide](docs/architecture/DEPLOY.md) and [operations runbook](docs/OPERATIONS.md) for configuration, migrations, and production checks.
- **Mobile and desktop** · Follow the [installable release guide](docs/INSTALLABLE_RELEASES.md) for packaging, signing, distribution, and device verification.
- **Cross-platform verification** · Use the [readiness report](docs/CROSS_PLATFORM_READINESS.md) to identify workflows and platforms that still need device acceptance.

## Contribute

Follow the [contribution guide](docs/CONTRIBUTING.md). Use the existing authorization guards and scope organization data to the authorized membership and records. Verify affected workflows and update the relevant documentation when behavior changes.
