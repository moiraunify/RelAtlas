# RelAtlas Anywhere

Sites builds the repository's React application in `apps/web` with Vite's `sites` mode. Project, global and world views use the shared GraphView and GlobeView components, theme system, settings and generated globe geometry. Changes to the web app belong in `apps/web`. The separate Sites source checkout includes the build inputs under `upstream/`; in the GitHub monorepo the build uses the repository root directly.

Use Node 24+. Run `npm ci` at the repository root (inside `upstream/` for a standalone Sites checkout). In this directory, run `npm run build` followed by `npm test`. Run `npm run dev` for an isolated local preview. Rebuild and publish the Site to ship a new GitHub revision.

The Worker exposes the web app's /api/v1 endpoints and the existing /mcp endpoint over the same owner-scoped Markdown revisions. R2 holds immutable Markdown versions and D1 selects current versions and records idempotency receipts. The original LLM Math seed retains its stable IDs. Cloud edits are independent of the desktop filesystem. Sites mode adds note creation, editing and Markdown download to the shared workbench. Use the project selector on narrow screens.
