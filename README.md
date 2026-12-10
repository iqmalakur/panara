# Panara

Panara is a mobile-first web app for recording archery practice at the range. Record arrows on a target or enter scores by ring, review results in local history, and export a Story image. After an online visit prepares the browser cache, the core practice, history, and sharing screens work offline.

## Documentation

| Guide | Use it to find |
| --- | --- |
| [Product requirements](docs/PRD.md) | Session modes, scoring rules, and product terminology |
| [Design guide](docs/DESIGN.md) | Mobile behavior, theme tokens, and the UI patterns to reuse |
| [Architecture](docs/ARCHITECTURE.md) | The [page map](docs/ARCHITECTURE.md#page-map), code boundaries, storage flow, and offline behavior |
| [Data model](docs/DATA_MODEL.md) | Stored session fields, browser settings, IndexedDB tables, and legacy formats |
| [Agent instructions](AGENTS.md) | Where agents should start and how to reuse or extract shared code |

## Run locally

Use Node.js **20.9 or newer** and a supported Node.js LTS release. The repository pins **pnpm 12.21.0** in [package.json](package.json). The app uses Next.js, React, TypeScript, Tailwind CSS, Three.js, and Dexie.

```bash
pnpm install
pnpm dev
```

Open [localhost:3000](http://localhost:3000).

Use a production build to check service worker behavior.

```bash
pnpm build
pnpm start
```

Set `SITE_URL` to the public origin before building for another domain. The default origin for canonical URLs, social metadata, and the sitemap is `https://panara.akur.dev`. [site-origin.ts](src/lib/site-origin.ts)

## Checks

Install Chromium for Playwright after installing dependencies.

```bash
pnpm exec playwright install chromium
```

```bash
pnpm lint
pnpm test:unit
pnpm test:e2e
pnpm test
```

`pnpm test` runs both test suites. Playwright builds the app and starts a fresh production server on port **3100**. Keep that port free. Tests use isolated Chromium browser contexts and save failure traces in `test-results/`. See [Playwright configuration](playwright.config.ts) and the [feature-to-test map](docs/ARCHITECTURE.md#where-to-verify-changes).

## Font and license

Inter is bundled locally and loaded with `next/font/local`. The variable Latin font came from [Google Fonts](https://fonts.google.com/specimen/Inter) and is distributed under the [SIL Open Font License](src/app/fonts/OFL.txt).

Panara is licensed under the [MIT License](LICENSE).
