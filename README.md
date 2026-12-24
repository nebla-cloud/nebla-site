<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/out/lockup-dark.svg">
    <img src="brand/out/lockup-light.svg" alt="Nebla" height="56">
  </picture>
</p>

# nebla-site

The source of [nebla.dev](https://nebla.dev), the website for Nebla, the open-source cloud console for Proxmox VE. The product itself lives in [nebla-cloud/nebla](https://github.com/nebla-cloud/nebla).

The site is static and built with Nuxt 4, Nuxt UI 4 and Nuxt Content. The landing, features, homelab, resellers and roadmap pages are Vue pages in `app/pages/`. Plain pages such as the privacy notice are markdown files in `content/`.

## Docs

This repo is the only home of Nebla's docs. The guides at `/docs` are markdown files in `content/docs/`, named `NN.slug.md`. The number sets the sidebar order and is dropped from the URL, and `00.index.md` is `/docs`. Each file's front matter has a `title`, a `description` and a `group`: `Get started`, `Use Nebla`, `Run Nebla`, `Tools`, `API reference` or `Help`. When you add, rename or reorder a page, update `DOCS` in `scripts/routes.mjs`; `tests/docs-routes.test.mjs` fails until the two match.

The docs describe the latest Nebla release. Mark what's new with "Added in v0.x". Keep guides for unreleased features on a branch, and merge them once the release is out.

The pages under `/docs/api/` are generated from the release's API spec. `API_RESOURCES` in `scripts/routes.mjs` lists them, and `scripts/api-model.mjs` turns the spec into fields and examples. Search covers the guides and every API call.

`app/data/nebla/` holds the API spec, Compose file, settings and CLI commands of the release the docs describe. `tests/coverage.test.mjs` fails if a setting is missing from the configuration page, a command from the CLI page, or an API group from `app/data/docs-coverage.json`, which names the guide for each group.

`.github/workflows/docs-release.yml` looks for a new release once a day. If the docs already cover it, the workflow updates `app/data/nebla/` on `main`. If not, it opens a pull request that lists what's missing. To run the update by hand, use `node scripts/sync-release.mjs`.

## Roadmap

`/roadmap` renders `app/data/roadmap.json`, a copy of the public [roadmap board](https://github.com/orgs/nebla-cloud/projects/1). `.github/workflows/roadmap.yml` refreshes it once a day and commits any change, which redeploys the site. To refresh it by hand, run `node scripts/sync-roadmap.mjs`; it uses `GITHUB_TOKEN` or your `gh` login. The workflow reads the board with the `ROADMAP_TOKEN` repository secret, a fine-grained token on the nebla-cloud organization with read-only access to Projects. The job's own token can't read the board's items, so without the secret the workflow skips the sync with a warning.

## Develop

You need Node 24 and pnpm 10.

```sh
pnpm install
pnpm dev          # http://localhost:3000
```

## Checks

```sh
pnpm lint && pnpm typecheck
pnpm test             # guard scripts, brand build and the install page's compose file
pnpm generate         # static output in .output/public
pnpm check:brand      # copy and asset rules
pnpm check:site       # titles, descriptions, OG tags, canonicals, sitemap, no third-party requests
pnpm check:links      # links and headings inside the site
pnpm preview &        # serve .output/public on :3000
pnpm check:search     # the docs search, in a real browser
pnpm check:layout     # every page at 320–1440px, no clipping; add --dark for dark mode
```

`check:search` and `check:layout` drive your installed Google Chrome. `check:layout` writes screenshots to `shots/`.

`tests/compose-snippet.test.mjs` compares the compose file on the install page (`content/docs/01.install.md`) with the one in `app/data/nebla/`.

## Brand

`brand/mark.json` defines the logo. `pnpm brand` regenerates every asset in `brand/out/` and the icons and Open Graph image in `public/`. `docs/design-plan.md` records the palette, type and layout rules.

## Deploy

`pnpm generate` produces plain static files in `.output/public`, which any static host can serve.

nebla.dev runs on Coolify from the `Dockerfile`: it builds the site, runs `check:site`, and serves the result with nginx (`deploy/nginx.conf`). nginx also answers the short links in `scripts/routes.mjs` (`/discord`) with a 302, and the moved pages there (`/install`) with a 301. `tests/nginx.test.mjs` fails if they drift apart.

## Panel screenshots

`public/screens/` holds real screenshots of the panel in light and dark, taken from the core repo's UI harness (`internal/uiharness`) on demo data, and `PanelShot` shows them in a window frame. Retake them whenever the panel's look changes with `pnpm capture:panel`: it builds the panel in `../nebla` (or `--core=<path>`), runs the harness, sets up a Home lab project in your installed Chrome (six servers with labels, volumes, firewalls and floating IPs), and writes all six images. `--readme` also writes the core README's full-window shots to `docs/assets/screenshots` in the core checkout, from the same data, and `--harness=<out.json>` reuses a harness that is already running. The fake Proxmox only returns a five-point ramp for metrics, so the script answers the metrics API with a seeded hour of realistic data per server. `--skip-build` reuses the current `web/dist`. The script prints each image's height; if one changes, update it in `PanelShot`.

## Licence

The site's code and copy are licensed under [AGPL-3.0](LICENSE). The Nebla name and logo are not covered by that licence. Please don't use them for other projects or forks. The Onest typeface is licensed under the SIL Open Font License 1.1 through `@fontsource/onest`.
