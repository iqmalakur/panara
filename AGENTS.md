<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Working on Panara

Panara is a mobile-first archery scoring web app. People primarily use it on a phone at the range. Design and verify the phone experience first. When a change affects desktop, check that the affected flow remains usable. Desktop layout refinements are optional unless the task calls for them.

## Start here

- Find the requested screen, route, and first files to open in the [page map](docs/ARCHITECTURE.md#page-map).
- For UI work, read the [design guide and component references](docs/DESIGN.md).
- For product rules and terminology, read the [PRD](docs/PRD.md).
- For stored fields, settings keys, and schema versions, read the [data model](docs/DATA_MODEL.md).
- For local setup and checks, read the [README](README.md).

## Reuse and extract

1. Before creating a component, hook, helper, or UI pattern, search the relevant code and check the design guide. Look for shared implementations and nearby usages.
2. Reuse an existing solution when it fits. For a small difference, use a focused prop or named variant and preserve the existing default behavior.
3. When adding a second use of the same pattern, extract a shared implementation if its common behavior and interface are clear. If it remained inline, extract it when adding a third equivalent use. Update the equivalent callers as part of that change. Keep genuinely different interactions separate.
4. Create a new implementation when the search finds no suitable solution or the existing interface cannot accommodate the requirement cleanly.

Write repository documentation in English. Quote the exact Indonesian UI labels where they help identify an action or screen. Update the relevant documentation in the same change when a route, established UI pattern, product rule, or stored data contract changes.
