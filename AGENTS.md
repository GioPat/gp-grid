# AGENTS.md

gp-grid is a typescript library with dedicated framework/library wrappers that allows user to manage tables and grids. The core idea of gp-grid is to give users a tool with "batteries included" but give room for full customizability. One of the core principle is the bundle size, allowing users to manage gp-grid in resource constrained (memory, bundle) environments so it cannot include external dependencies. Another core principle is the DX (Developer Experience)

## Structure

The packages are available under the `packages` folder, in particular:

- `packages/core`: library/framework typescript agnostic core providing common logic.
- `packages/react`: react wrapper
- `packages/vue`: VueJS wrapper
- `packages/angular`: AngularJS wrapper

gp-grid comes with a skill available under the `.claude` subfolder.

The repo contains also playgrounds that are used to smoke and quick test features and are available under `playgrounds`. `playgrounds/vite-preact` has no app code of its own: it renders the `vite-react` sources (`App`, `ConformanceApp`) through `preact/compat`, so Preact support of `@gp-grid/react` is covered by the same conformance suite. Changes to those sources must keep working under Preact (`pnpm dev:preact`).

`benchmarks/` holds the performance benchmarks (`tests/`), the cross-framework conformance suite (`conformance/`) and the feature demos (`demo/`). The demos are short Playwright recordings of the React playground, one per feature, that the external `gridcast` tool cuts into release videos; see Demos below.

## Commands

See `package.json`

## Build

Bundlers: `tsdown` (rolldown) for `core`, `react` and `vue`, configured in each package's `tsdown.config.ts`; `ng-packagr` for `angular`, followed by `scripts/postbuild.mjs`. Build `core` first: the wrappers copy `../core/dist/styles.css` at build time.

- **Two profiles.** `build` is the dev profile (readable output, sourcemaps) used by `pnpm dev*`, `build:packages` and the test workflow. `build:production` (`--minify --treeshake`, `.d.ts`, no sourcemaps) is what the release workflow publishes. A local `dist/` is therefore unminified by default: judge bundle size and minification against `build:production` output or the published npm tarball.
- **Core stays external in the wrappers.** `@gp-grid/core` is a runtime `dependency` of react/vue/angular, so the bundlers keep it as `import ... from "@gp-grid/core"` instead of inlining it; a wrapper bundle contains only wrapper code. `react`, `react-dom` and `vue` are peer dependencies and external as well.
- **Type-checking reads core sources.** `tsc --noEmit` in react/vue/angular resolves `@gp-grid/core` to `../core/src` through `paths`, so a core API change is checked against the wrappers without rebuilding core. Run it in all three after touching core's public API.
- **Publishing.** npm ships `dist/` (angular: `dist/angular`). JSR ships core's `src/` unbundled (`jsr.json` exports `./src/index.ts`), so everything reachable from `src/index.ts` must be plain TypeScript that resolves without a bundler: CSS lives in `.css` files outside the module graph and generated code is a real file on disk (see Build artifacts).

### Build artifacts

Three files in `packages/core` are produced by the build. Never hand-edit them:

- `dist/styles.css` - bundled from `src/styles/index.css` (which `@import`s the module files in `src/styles/*.css`) with Lightning CSS in `tsdown.config.ts` (`onSuccess`). It is minified only when tsdown runs with `--minify` (`build:production`). React/Vue/Angular copy this file into their own `dist/`.
- `src/styles/grid-styles.ts` - git-ignored. `scripts/build-styles.ts` writes the same bundle, always minified, as the `gridStyles` string exported from every package's main entry (for hosts that forbid CSS imports, e.g. Grafana plugins with Emotion). It is regenerated at the same points as the worker below (`prepare`, `build:prepare`, `tests/global-setup.ts`) and manually with `pnpm --filter @gp-grid/core build:styles`. `jsr.json` un-ignores it like the worker; keep that entry.
- `src/sorting/sort-worker-code.ts` - git-ignored. `scripts/build-worker.ts` bundles and minifies the typed worker source `src/sorting/sort-worker.script.ts` (tsdown, IIFE, in memory) into the `SORT_WORKER_CODE` string that `WorkerPool` loads through a Blob URL. It is regenerated on `pnpm install` (core `prepare` script), before every tsdown build (`build:prepare` hook), before vitest (`tests/global-setup.ts`) and manually with `pnpm --filter @gp-grid/core build:worker`. If the file is missing, run one of those. Edit `sort-worker.script.ts`, never the generated file. JSR publishes from `src/` and skips git-ignored files, so `jsr.json` un-ignores this one via `publish.exclude: ["!src/sorting/sort-worker-code.ts"]` - keep that entry.

## Constraints

- The library shall work also for Server Side Rendering
- Use always `pnpm`
- All the labels related to UI must be configurable to let gp-grid be i18n friendly and configurable

## Accessibility

Follow the WAI-ARIA grid pattern, identically in every wrapper:

- Roles: `grid` on the root, `row`, `columnheader`, `gridcell` (`rowheader` where applicable). Layout-only wrappers get `role="presentation"`, and decorative elements get `aria-hidden="true"`.
- Virtualization: `aria-rowcount`/`aria-colcount` give the full logical size (`-1` if unknown). Every rendered row and cell carries its logical `aria-rowindex`/`aria-colindex`, never its slot index. Header groups use `aria-colspan`.
- State: expose `aria-sort`, `aria-selected`, `aria-expanded`, `aria-readonly`/`aria-disabled` when they apply. Give icon-only controls an `aria-label`.
- Keyboard: the grid is a single tab stop and arrow keys move the active cell. Every pointer action (resize, move, sort, fit, menus) needs a keyboard equivalent. Focus follows logical IDs through recycling and is always visible.
- Announce async results (loading, errors, counts) through a polite `aria-live` region. Never convey state by color alone, and respect `prefers-reduced-motion`.
- Accessible names and announcements are labels, so they must be configurable (see Constraints).

## Code style

- Avoid negated conditions
- Do not use `any`
- Prefer function definitions as constants
- Prefer optional chaining when reading from nullable or optional values
- Prefer `for...of` over index-based `for` loops for simple iteration
- Prefer `.at()` over `[array.length - n]` for relative array access
- Avoid nested ternary operators and in general value human readability
- Keep the cognitive complexity of function to a maximum of 15
- Keep files in `packages/` under 300 lines. `benchmarks/` and `playgrounds/` are exempt
- The styling (CSS) is centralized in the `core` package. Use that one as much as you can. Use `:where` to enable styling rewriting from the users
- Reduce inline styling
- Before writing a helper, check `packages/core/src/utils` (e.g. `number-guards.ts` for sanitizing numeric inputs such as sizes, counts and page sizes against `NaN`/`Infinity`/negatives) and extend it instead of adding a local copy

## Demos

`benchmarks/demo/*.demo.ts` are not tests: they are screen recordings of the React playground used for release videos. They run on the conformance Playwright harness (`benchmarks/playwright.demo.config.ts`, served by `scripts/demo-server.mjs`) and are driven by the `gridcast` CLI, which lives in its own repository together with the marketing material (logo, music, post templates). Nothing of that belongs here.

- One file per feature, named after the conventional-commit **scope**: `feat(fill-handle): …` → `demo/fill-handle.demo.ts`. gridcast matches changelog entries to demos by that scope, then by the `keywords` the demo declares. When adding a user-visible feature, add or update its demo in the same PR and use the scope in the commit message; without a demo the feature is announced as text only.
- A demo declares its metadata through `describeDemo()` (title, summary, talking points, keywords) and uses the helpers in `demo/helpers.ts` (`openDemo`, `caption`, `hover`, `click`, `drag`, `wheel`, `jumpToRow`, `pressControl`, `finish`). Read `demo/README.md` before writing one.
- Demos exercise the main playground page (realistic data, 1.5M rows), not the `?conformance=1` fixture. `pressControl(page, "<button label>")` clicks the playground's control buttons by their exact label, so renaming a button in `playgrounds/vite-react/src/App.tsx` requires updating the demos that use it.
- No `expect` on grid state. The only assertion is `finish()` checking that the page threw no errors. Mouse motion must be human-paced (`hover`/`drag`/`wheel`), never instantaneous jumps, except through `jumpToRow`.
- Run them with `npx playwright test --config playwright.demo.config.ts` from `benchmarks/` after building core, react and the React playground (`pnpm --filter @gp-grid/core build:production && pnpm --filter @gp-grid/react build:production && pnpm --filter vite-react exec vite build`). Recordings land in `benchmarks/results/demo/` (git-ignored). `GRIDCAST_PACE=1.5` slows every demo by 50%; `GRIDCAST_CAPTIONS=0` hides the captions.

## Gotchas

- The library `core` package must be library/framework agnostic
- Check type errors with `tsc --noEmit` in the package you changed; after core public-API changes run it in react, vue and angular too (see Build).
- After changes in the public APIs (addition, removal, breaking change) warn the user to update the skill and the public documentation.
