# EstateDesk

EstateDesk is a property operations platform for landlords, property managers, finance teams, caretakers, and tenants. It brings rental billing, payments, maintenance, inspections, and owner reporting into one workspace. It is built for Kenyan rental operations, including M-Pesa payments and metered water billing.

[EstateDesk website](https://estatedesk.co.ke) · [Documentation](docs/README.md) · [Developer onboarding](docs/DEVELOPER_ONBOARDING.md)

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
| Web and installable PWA | [`apps/web`](apps/web) | Next.js, React, and TypeScript |
| iOS and Android | [Mobile app](apps/mobile/README.md) | Expo and React Native |
| Desktop | [Desktop app](apps/desktop/README.md) | Electron and JavaScript |

The Next.js application serves the website, signed-in workspaces, and APIs. The mobile clients use the authenticated APIs. The desktop app loads the hosted workspace in an Electron window. All clients use the same backend for permissions and business operations.

## Download EstateDesk

Open [EstateDesk Downloads](https://estatedesk.co.ke/downloads) for browser installation and available native releases.

| Platform | Web app installation |
| --- | --- |
| Windows and Linux | [Install with Chrome or Edge](https://estatedesk.co.ke/downloads#install-chromium) |
| macOS | [Install with Safari](https://estatedesk.co.ke/downloads#install-macos) |
| iPhone and iPad | [Add with Safari](https://estatedesk.co.ke/downloads#install-ios) |
| Android | [Install with Chrome](https://estatedesk.co.ke/downloads#install-android) |

[Sign in from your browser](https://estatedesk.co.ke/login) · [Installable release instructions](docs/INSTALLABLE_RELEASES.md)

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
