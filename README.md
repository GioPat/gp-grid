# gp-grid 🏁 🏎️

<div align="center">
    <a href="https://www.gp-grid.io">
        <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://www.gp-grid.io/logo-light.svg"/>
        <source media="(prefers-color-scheme: light)" srcset="https://www.gp-grid.io/logo-dark.svg"/>
        <img width="50%" alt="gp-grid Logo" src="https://www.gp-grid.io/logo-dark.svg"/>
        </picture>
    </a>
    <div align="center">
     Logo by <a href="https://github.com/camillo18tre">camillo18tre ❤️</a>
      <h4><a href="https://www.gp-grid.io/">🎮 Demo</a> • <a href="https://www.gp-grid.io/docs">📖 Documentation</a> • <a href="https://deepwiki.com/GioPat/gp-grid"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki"/></a></h4>
    </div>
</div>

<div align="center">

### `@gp-grid/core` quality

[![Reliability Rating](https://sonarcloud.io/api/project_badges/measure?project=giopat_gp-grid_core&metric=reliability_rating)](https://sonarcloud.io/summary/new_code?id=giopat_gp-grid_core) [![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=giopat_gp-grid_core&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=giopat_gp-grid_core) [![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=giopat_gp-grid_core&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=giopat_gp-grid_core) [![Coverage](https://sonarcloud.io/api/project_badges/measure?project=giopat_gp-grid_core&metric=coverage)](https://sonarcloud.io/summary/new_code?id=giopat_gp-grid_core) [![Code Smells](https://sonarcloud.io/api/project_badges/measure?project=giopat_gp-grid_core&metric=code_smells)](https://sonarcloud.io/summary/new_code?id=giopat_gp-grid_core)

</div>

A high-performance, TypeScript-first data grid library designed to handle massive datasets (millions of rows) with ease. Built with a modular architecture that separates core logic from framework implementations.

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Packages](#packages)
- [Quick Start](#quick-start)
- [Donations](#donations)

## Overview

Demo and documentation available at: [https://www.gp-grid.io/](https://www.gp-grid.io/)

**gp-grid** is built on three core principles:

### 1. Slot-Based Virtual Scrolling

Instead of rendering all rows, the grid maintains a pool of reusable "slots" (DOM containers) that are recycled as users scroll. This approach:

- Renders only visible rows plus a small overscan buffer
- Recycles DOM elements instead of creating/destroying them
- Maintains consistent performance regardless of dataset size

### 2. Instruction-Based Architecture

The core emits declarative **instructions** (commands) that describe what the UI should do, rather than manipulating the DOM directly. This pattern:

- Keeps the core framework-agnostic (works with React, Vue, Angular)
- Enables batched updates for optimal rendering performance
- Provides a clean separation between logic and presentation

### 3. DataSource Abstraction

Data fetching is abstracted through a `DataSource` interface, supporting both:

- **Client-side**: All data loaded in memory, with local sorting/filtering
- **Server-side**: Data fetched on-demand from an API with server-side operations

## Key Features

- **Virtual Scrolling**: Efficiently handles millions of rows through slot-based recycling
- **Cell Selection**: Single cell, range selection, Shift+click extend, Ctrl+click toggle
- **Multi-Column Sorting**: Click to sort, Shift+click for multi-column sort
- **Column Filtering**: Built-in filter row with debounced input
- **Cell Editing**: Double-click or press Enter to edit, with custom editor support
- **Fill Handle**: Excel-like drag-to-fill for editable cells
- **Keyboard Navigation**: Arrow keys, Tab, Enter, Escape, Ctrl+A, Ctrl+C, Ctrl+V
- **Custom Renderers**: Registry-based cell, edit, and header renderers
- **Dark Mode**: Built-in dark theme support
- **TypeScript**: Full type safety with exported types

## Packages

| Package                                         | Description                                                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [**@gp-grid/core**](./packages/core/README.md)   | Framework-agnostic core library with virtual scrolling, data sources, and instruction-based architecture |
| [**@gp-grid/react**](./packages/react/README.md) | Official React implementation with full feature support; also runs on [Preact](./packages/react/README.md#preact) through `preact/compat` |
| [**@gp-grid/vue**](./packages/vue/README.md)     | Official Vue3 implementation with full feature support                                                   |
| [**@gp-grid/angular**](./packages/angular/README.md)     | Official Angular implementation with full feature support                                                   |

## Quick Start

### React

```bash
pnpm add @gp-grid/react
```

```tsx
import { Grid, type ColumnDefinition } from "@gp-grid/react";

const columns: ColumnDefinition[] = [
  { field: "id", cellDataType: "number", width: 80, headerName: "ID" },
  { field: "name", cellDataType: "text", width: 150, headerName: "Name" },
  { field: "email", cellDataType: "text", width: 250, headerName: "Email" },
];

const data = [
  { id: 1, name: "Alice", email: "alice@example.com" },
  { id: 2, name: "Bob", email: "bob@example.com" },
];

function App() {
  return (
    <div style={{ width: "800px", height: "400px" }}>
      <Grid columns={columns} rowData={data} rowHeight={36} />
    </div>
  );
}
```

### Core (for custom framework adapters)

```bash
pnpm add @gp-grid/core
```

See the [@gp-grid/core README](./packages/core/README.md) for detailed documentation on creating custom framework adapters.

## Development

```bash
pnpm install            # also generates packages/core/src/sorting/sort-worker-code.ts
pnpm build:packages     # builds core + wrappers (dev build: readable, with sourcemaps)
pnpm test               # vitest across the workspace
pnpm dev                # build core + react, then start the React playground
pnpm dev:preact         # the same playground rendered by Preact through preact/compat
pnpm bench:candidate    # production candidate: render, scroll, sort/filter, memory
pnpm bench:candidate:wide # production candidate: 1k/10k-column workloads
pnpm test:conformance   # shared React/Preact/Vue/Angular browser scenarios
pnpm test:ssr           # core import and native wrapper SSR smoke tests
```

Candidate benchmarks record the local production artifact paths and hashes. Set
`BENCH_ROW_COUNTS`, `BENCH_COLUMN_COUNTS`, `BENCH_ITERATIONS`, and
`BENCH_RUN_ID` to bound or label a run. Quote comma-separated values in
PowerShell, for example `"BENCH_ROW_COUNTS=100000,1000000"` when invoking
`cross-env` from the benchmark workspace.

Three files in `packages/core` are build artifacts and must not be edited by hand:

- `dist/styles.css` is bundled from `src/styles/*.css` with Lightning CSS (minified in `build:production`). The wrappers copy it into their own `dist/`.
- `src/styles/grid-styles.ts` (git-ignored) is the same stylesheet, always minified, exported as the `gridStyles` string for CSS-in-JS hosts. It is regenerated on install, build and test; run `pnpm --filter @gp-grid/core build:styles` to rebuild it manually.
- `src/sorting/sort-worker-code.ts` (git-ignored) is the sort Web Worker `src/sorting/sort-worker.script.ts` bundled and minified into a string. It is regenerated on install, build and test; run `pnpm --filter @gp-grid/core build:worker` to rebuild it manually.

## Donations

Keeping this library requires effort and passion, I'm a full time engineer employed on other project and I'm trying my best to keep this work free! For all the features.

If you think this project helped you achieve your goals, it's hopefully worth a beer! 🍻

[Support the project](https://www.gp-grid.io/support)
