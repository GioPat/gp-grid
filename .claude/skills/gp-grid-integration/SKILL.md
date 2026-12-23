---
name: gp-grid-integration
description: Integrate the gp-grid data grid library (https://gp-grid.io) into a React, Vue 3, Angular, or vanilla JS app. Covers installation, columns, client/server data sources, custom cell/edit/header/filter renderers, sorting, filtering, editing with fill handle, row dragging, column resize/move/hide, row resize and auto-fit, nested column groups, row grouping and aggregation, server-side grouping, read-only pivot, highlighting, and the programmatic GridCore API. TRIGGER when the user names gp-grid or any @gp-grid/* package (@gp-grid/core, @gp-grid/react, @gp-grid/vue, @gp-grid/angular), uses a gp-grid-specific identifier (useGridData, createGridData, provideGridData, GpGridComponent, createServerDataSource, createServerGroupingSource, createPivotSource, buildPivotSchema, createClientDataSource, AngularColumnDefinition, GridCore), asks how to write a renderer for gp-grid, asks to wire any gp-grid feature into their app, or asks to migrate FROM AG Grid / TanStack Table / MUI DataGrid TO gp-grid. DO NOT trigger for generic table/virtualization questions where the user hasn't chosen gp-grid, for competing libraries (AG Grid, TanStack, MUI DataGrid, react-window, react-virtualized) without an explicit migration intent, or for CSS Grid layout questions.
---

# gp-grid integration

This skill helps users integrate the **gp-grid** data grid library (https://www.gp-grid.io) into their applications. gp-grid is a high-performance, framework-agnostic grid that handles millions of rows via slot-based virtual scrolling, with zero external dependencies and every feature included (no enterprise pay walls).

The library ships as a framework-agnostic core plus thin official wrappers:

- `@gp-grid/react` — React 18+
- `@gp-grid/vue` — Vue 3.5+
- `@gp-grid/angular` — Angular 18+
- `@gp-grid/core` — vanilla / custom adapter

## How to use this skill

1. **Identify the user's framework** before writing any code. Check `package.json`, the file extensions in the project, or what the user says. The component name, renderer type, and data hook differ per framework — do NOT mix them up.
2. **Read the matching reference once** before generating code:
   - React → `references/react.md`
   - Vue 3 → `references/vue.md`
   - Angular → `references/angular.md`
   - Vanilla JS / writing a custom adapter → `references/core.md`
3. **Apply integration steps from that reference.** Imports, component names, and renderer signatures are specific — paraphrasing from memory is the most common way to produce broken code (e.g. mixing `<Grid>` with `:data-source` Vue syntax, or using a JSX renderer in an Angular column).
4. **Upgrading a 0.x app:** read `docs/migration-1.0.md` in the gp-grid repository; it lists every change with before/after code per framework.
5. **For anything beyond setup, also use the cross-framework guidance below.** Column shape, data sources, features, and gotchas are identical across wrappers; only syntax differs.

If the user hasn't picked a framework yet and is asking which one to use, recommend whatever matches the rest of their stack — gp-grid feature parity is identical across wrappers.

---

## What's the same in every framework

These don't depend on which wrapper the user is using; the framework reference assumes you've internalized this section.

### Container sizing

The grid fills its parent. The parent **must** have an explicit width and height — otherwise the grid renders 0×0 and the user thinks it's broken. Inline `style={{ width: ..., height: ... }}`, fixed pixels, flex-1 inside a sized flex parent, or `100vh` all work; ambient `auto` does not. This is the #1 setup bug.

### CSS import

Stylesheets are not auto-injected (since `v0.11.0`). Import the CSS exactly **once** at the app entry point:

- React: `import "@gp-grid/react/dist/styles.css";` in `main.tsx` / `index.tsx`
- Vue: `import "@gp-grid/vue/dist/styles.css";` in `main.ts`
- Angular: add `@import "@gp-grid/angular/dist/styles.css";` to `styles.css`, or list it in `angular.json` → `architect.build.options.styles`

If the host forbids global CSS imports (e.g. Grafana plugins, whose validator requires Emotion), use the `gridStyles` string exported by every package instead of the file. See `references/core.md` → CSS.

Forgetting this is the #2 setup bug ("the grid renders but looks unstyled / no borders / no header background").

### Column definition (`ColumnDefinition`)

Each column needs `field`, `cellDataType`, and `width`. Other fields are optional but commonly used:

| Field | Default | Purpose |
|---|---|---|
| `field` | required | Property path on the row. Dot notation supported: `"address.city"`. |
| `cellDataType` | required | One of: `"text"`, `"number"`, `"boolean"`, `"date"` (Date object), `"dateString"` (ISO string `"2026-05-10"`), `"dateTime"` (Date object with time), `"dateTimeString"` (ISO string with time `"2026-05-10T14:30:00Z"`), `"object"`. Match the underlying TypeScript type — `string` fields backed by ISO dates should use `"dateString"`/`"dateTimeString"`, NOT `"date"` (which expects an actual `Date` instance and will misformat strings). |
| `width` | required | Declared width in pixels. In the default `columnLayout: "fit"` the columns without an explicit resize override expand proportionally so their total reaches the viewport; `fit` never shrinks, and `columnLayout: "fixed"` keeps the declared widths and scrolls horizontally. A width that is not positive and finite falls back to `50`. |
| `colId` | `field` | Unique column id (useful when two columns share a `field`). |
| `headerName` | `field` | Display name shown in the header. |
| `editable` | `false` | Inline editing on this column. |
| `sortable` | `true` | Click header to sort. Shift+click for multi-sort. |
| `filterable` | `true` | Filter dropdown available on header. |
| `hidden` | `false` | Hide column without removing it from the array. |
| `pinned` | none | Initial pin: `"start"` or `"end"` abuts that viewport edge while the center columns scroll. An explicit `pinned: null` command unpins. |
| `resizable` | `true` | Drag the header's inline-end edge to resize, double-click it to fit; Alt+ArrowLeft/Right and Alt+Enter on the active cell do the same. |
| `movable` | `true` | Drag header body to reorder columns. |
| `minWidth` / `maxWidth` | `50` / unlimited | Resize bounds. |
| `rowDrag` | `false` | This column acts as the row drag handle. |
| `cellRenderer` / `editRenderer` / `headerRenderer` | none | Custom rendering — exact type **differs per framework**, see references. This takes the value formatted data from the `valueFormatter` field. |
| `filterRenderer` | none | Custom filter popup content: a registry key or `{ content, clear }`, see Filtering below. Exact renderer types **differ per framework**. |
| `valueFormatter` | none | `(value: CellValue) => string`. Used by the default cell renderer. Useful for `object` columns or display formatting (currency, dates) without writing a full renderer. **Numbers are displayed unrounded**: a computed value (a group `avg`, a division, a float sum such as `0.1 + 0.2`) can print many decimals, so give every numeric column that may hold one a formatter that rounds it (`toFixed`, `Intl.NumberFormat`). |
| `wrapText` | `false` | Wrap long cell text onto new lines instead of truncating with an ellipsis. Wrapped text is clipped to the row height (rows do **not** auto-grow; a row fit grows one once). Only affects the default text renderer, not custom `cellRenderer` output. |
| `wrapHeaderText` | `false` | Wrap the header text inside its band; a header taller than its band is clipped. |
| `computeRowClasses` / `computeColumnClasses` / `computeCellClasses` | none | Per-column/row/cell highlighting overrides — see Highlighting below. |

### Column layout (`columnLayout`)

`columnLayout` selects how displayed widths are resolved and is available on the
core (`GridCoreOptions`) and every wrapper (`Grid` / `GpGrid` / `gp-grid`):

- `"fit"` (default) — columns without an explicit override expand so the total
  reaches the viewport width. An explicit override always keeps its exact
  pixel width and the slack is shared by the rest.
- `"fixed"` — displayed width equals the declared/overridden width; leftover
  space stays empty and the grid scrolls horizontally.

Changing it at runtime republishes the layout without recreating the core
(`coreRef.current.columns.setLayout("fixed")`). A manual resize stores the pixel
override directly: `core.columns.getState()` reports `width` only while an
override exists, plus `resolvedWidth` (the displayed CSS px, `0` while hidden).

Advanced adapters read geometry from `core.geometry` rather than recomputing
positions: `getColumnLayout()`, `cells.getBounds(row, col, space)`,
`hitTest({ x, y })`, `getScrollTarget(row, col)` and `getContentSize()`. The
three coordinate spaces are `"content"`, `"viewport"` (default) and `"rows"`.
See [docs/features/column-layout.md](../../../docs/features/column-layout.md).

### Column pinning and wide grids

Pin a column with `pinned: "start"` / `pinned: "end"` on its definition, or at
runtime with `core.columns.setPinned(columnId, "start" | "end" | null)` (`null`
unpins). `onColumnPinned({ columnId, pinned })` fires for that command, the
header pin toggle and a cross-region header drag — `columns.setState` stays
silent. Wrappers take `columnOverscan` (default `240` CSS px).

A pin is a **request**, not a guarantee:

- Admission fills start pins outer→inner while they fit the viewport, then end
  pins with what is left; the first rejection closes its region. Start wins
  over end.
- A rejected pin keeps its request and renders as a scrolling center column
  until the host is wide enough to admit it. Read the effective region from
  `core.columns.getState()` (`region`), not from the request.
- An unmeasured viewport (SSR without `initialWidth`) admits every pin.
- `order` clamps into a column's own region; only a pin change moves a column
  between regions, and unpinning returns it to its base-order slot.

Only the admitted pins plus a bounded window of center columns are mounted, so
a 10,000-column grid renders roughly as many cells as a 20-column one.
`state.columnWindow` is `{ layout, range, start, center, end }`; a
`scrollLeft`-only viewport update does no row work. An open editor keeps its
column mounted outside the window until the edit commits or cancels.

Pinning is inline-start based, so it mirrors in RTL. Core never reads
`direction`: adapters build input bounds with `readContainerBounds(el)` and use
`toInlineX` / `toPhysicalX` / `inlineOffset`. A `dir` flip that changes no size
needs a remount.

The default header cycles through physical left, physical right and unpinned;
replace its glyph with the wrapper's
`icons.pin` value (`{ path, viewBox? }`; `pinIcon` is the deprecated form) and its
accessible names with `labels.pinLeftColumn`, `labels.pinRightColumn` and
`labels.unpinColumn`. A custom
header renderer receives `pinned` and `onPinChange(pinned)`.
See [docs/features/column-pinning.md](../../../docs/features/column-pinning.md).

### Header controls

A custom `headerRenderer` replaces the whole content of the header cell, in
every wrapper. To keep the built-in controls, place them from the renderer:
React and Vue receive `controls` (`label()`, `pin(options?)`, `sort()`,
`filter(options?)`), Angular uses `<gp-grid-header-label>`,
`<gp-grid-header-pin>`, `<gp-grid-header-sort>` and `<gp-grid-header-filter>`
with `[params]="params"`. A control that is not placed is not rendered, and
`sort` / `filter` render nothing when the column is not sortable / filterable.
Never rebuild these buttons by hand: the controls carry the accessible names,
`tabindex="-1"`, the pointer guard and the class the filter popup ignores.

- **Icons:** the `icons` option (`pin`, `filter`, `sortAscending`,
  `sortDescending`, each `{ path, viewBox? }`) re-themes every header. For one
  control, `pin` and `filter` take an `icon` node (Angular: projected content);
  the control keeps its button, name and state.
- **Sort state:** the `columnheader` carries `aria-sort` on the primary sort
  column and a hidden description on the secondary ones, with or without a
  custom renderer, so a custom indicator drawn from `sortDirection` /
  `sortIndex` stays accessible.
- **Labels:** `filterColumn`, `filterColumnActive`, `sortPriorityAscending`,
  `sortPriorityDescending` (token `{priority}`), next to the pin labels.
- **Keyboard and announcements:** Alt+O, Alt+Shift+O, Alt+L and Alt+P act on the
  active cell's column, whatever renders the header. Sort, filter and pin
  changes from any source are announced in the live region with the nested
  `labels.announcements.*` (`{column}`, `{priority}`).

See [docs/features/header-controls.md](../../../docs/features/header-controls.md).

### Frozen rows (`freezeRows`)

`freezeRows: { count, maxCount?, minSuffixHeight? }` keeps the displayed rows
`[0, count)` below the header while the rest scroll. Defaults: `count 0`,
`maxCount 100`, `minSuffixHeight 64` (CSS px of suffix kept below the prefix).
`count` is positional — never a header band — and survives sort, filter and
data changes. Invalid values throw a `RangeError` naming the field.

```tsx
<Grid freezeRows={{ count: 3 }} onFrozenRowsChanged={(s) => setStatus(s)} />
```

- `count` is a request. `core.frozenRows.get()` answers
  `{ requestedCount, effectiveCount, limit }`; `limit` is
  `"maxCount" | "viewport" | "cache" | null` — the last constraint that reduced
  the count (page budget for paginated sources, `minSuffixHeight` for the
  viewport). A zero request or empty data answers `null`.
- `onFrozenRowsChanged(state)` fires on every later change of `effectiveCount`
  or `limit` — not for the core's first resolution and not per scroll. Use it
  for a visible "n rows frozen" status; the core also announces
  `labels.frozenRowsLimited` (`"{effective} of {requested} rows frozen"`) in a
  visually hidden live region whenever the limit changes.
- **Change it at runtime** with `core.frozenRows.set({ count })` or
  `core.frozenRows.freezeThrough(viewIndex)` (`-1` unfreezes). `frozenRows.set`
  replaces the whole config (omitted fields take the defaults) and an
  equal-valued call is silent. The wrappers apply a
  changed prop/input that way, so no remount is needed; growing the prefix
  corrects the scroll position so the visible suffix stays anchored, and an open
  edit whose row crosses the boundary is committed first.
- Frozen rows render in a sticky block above the scrolling rows with their
  pinned cells in a sibling sticky layer; an unavailable frozen row (paginated
  page not loaded yet) renders a cell-less placeholder.
  See [docs/features/frozen-rows.md](../../../docs/features/frozen-rows.md).

### Row heights (`core.rowHeights`)

Rows are `rowHeight` px tall unless the application sets a height by row
identity, or the user resizes or fits a row (next section). It needs `getRowId`
for heights that must survive sort, filter or paging.

```ts
grid.core.rowHeights.set([{ rowId: 2, height: 96 }, { rowId: 10, height: 64 }]);
grid.core.rowHeights.reset([10]);        // or reset() for all of them
grid.core.rowHeights.getOverrides();     // [{ rowId, height }] in insertion order
```

- `height` must be finite and `> 0`; `set` is all or nothing, so one bad entry
  throws `RangeError('Invalid row height for row "<rowId>": <height>')` and
  applies nothing. A value equal to `rowHeight` is stored but changes nothing.
- Without `getRowId`, an integer `rowId` in `[0, rowCount)` addresses a view
  index and is dropped at the next data revision (sort, filter, refresh, cache
  reset, data-source swap, row move). An ID the source does not hold yet waits
  for its row, including a page that has not loaded.
- A height change is one atomic size change: the grid anchors the row at the
  clip top, re-resolves the geometry and corrects the scroll position in the
  same batch, so the viewport does not jump. A sort, filter, resize or user
  scroll keeps its own anchoring.
- Wrappers size each row box from `SlotData.height` and give cells no inline
  height (`.gp-grid-cell { height: 100% }`); row drag ghosts use
  `RowDragState.sourceRowHeight`. Nothing is measured continuously.
  See [docs/features/row-heights.md](../../../docs/features/row-heights.md).

### Row resize and auto-fit (`rowResize`, `rowHeights.fit`, `columns.fit`)

`rowResize` (default `false`, changeable at runtime) lets the user drag a row
edge. A double-click on a row or column edge fits it to its rendered content
once; the same fits are commands on the core:

```ts
grid.core.columns.fit(["name"]);   // omit ids for every mounted displayed column
grid.core.rowHeights.fit();        // every mounted row; works while rowResize is off
grid.core.columns.setState([{ columnId: "name", width: null }]); // drop a width override
grid.core.rowHeights.reset([2]);   // drop a fitted or resized height
```

- A fit returns `{ status, ... }` with `status` `"applied"`, `"unchanged"`,
  `"unsupported"` (server render, no host, after `destroy()`) or `"stale"`.
  **Fit after the render:** a fit in the same task as a column change (width,
  move, pin, hide, `columns.set`, `setGroups`) returns `"stale"` and applies
  nothing — call it from a later frame.
- It reads mounted cells only (no data request). Rows clamp into
  `autoFit.minRowHeight`–`maxRowHeight` (defaults `rowHeight`, `10 × rowHeight`)
  and become row heights; columns clamp into `minWidth ?? 50`–`min(maxWidth,
  autoFit.maxColumnWidth)` (default 600) and become width overrides. `autoFit` is
  creation-only. A `wrapText` column fit lands on `maxColumnWidth`; a row fit can
  store a fractional height.
- `onRowResized({ rowId, height, viewIndex })` and `onColumnResized` fire per
  changed row or column; `rowHeights.set` and `columns.setState` stay silent.
- The edge handles are pointer-only (`aria-hidden`, not focusable). Keyboard
  equivalents on the active cell: Alt+ArrowLeft/Right (column ±8 px),
  Alt+ArrowUp/Down (row ±4 px, `rowResize` only), Alt+Shift+ArrowLeft/Right (move
  the column), Alt+Enter (fit the column), Alt+Shift+Enter (fit the row,
  `rowResize` only). There is no reset key.
  See [docs/features/auto-fit.md](../../../docs/features/auto-fit.md).

### Column groups (`columnGroups`, `headerBandHeights`)

```ts
const columnGroups: ColumnGroupChild[] = [
  "id",                                                    // ungrouped column at the root
  { groupId: "person", headerName: "Person", children: [
    { groupId: "basics", headerName: "Basics", children: ["name", "age"] },
    "city",
  ] },
];
// columnGroups={columnGroups} headerBandHeights={[40]} onColumnSchemaRejected={(e) => ...}
```

- Every column, hidden ones included, is referenced **exactly once**; a group id
  must differ from every column id and every other group id. Any depth works
  within `columnGroupLimits` (`maxDepth` 64, `maxNodes` 100,000, `maxFragments`
  100,000; creation-only).
- An invalid hierarchy (`cycle`, `duplicateGroup`, `repeatedLeaf`, `unknownLeaf`,
  `missingLeaf`, `multipleParents`, `idCollision`, `malformed`, `limit`) is
  rejected: the grid keeps the previous one and calls `onColumnSchemaRejected`
  with `{ code, source, id?, limit?, message }`. The wrapper re-applies the
  rejected prop with every later `columns` change, so restore a valid one. At
  creation a rejected hierarchy leaves the grid flat and warns once.
- Wrappers apply `columns` and `columnGroups` together through
  `columns.set(columns, columnGroups ?? null)`. Core: `columns.setGroups(groups)`,
  `getGroups()`, `getGroup(id)`; `columns.set`, `move`, `setPinned`, `setState`
  and `resetState` return a `ColumnSchemaResult`.
- Leaf order defaults to the descriptors' depth-first order; `columns.resetState()`
  restores it (and drops widths and pins). Moves, pins and hides never change a
  leaf's group: moving a leaf between two leaves of a group splits that group into
  two header fragments.
- Bands: `1 +` the deepest visible leaf's depth; band `b` is
  `headerBandHeights[b] ?? headerHeight`. `headerBandHeights` is reactive
  (`core.header.setBandHeights`). Header text never sizes a band: it is clipped,
  and `wrapHeaderText` wraps it.
- A group's `headerRenderer` gets `ColumnGroupHeaderParams` (`group`, `groupId`,
  `band`, `region`, `leafCount`, `columnIds`) — a function or a `headerRenderers`
  key in React/Vue, a `TemplateRef` or key in Angular.
- ARIA rows number the header bands first: body `aria-rowindex` and the root's
  `aria-rowcount` are offset by the band count.
  See [docs/features/column-groups.md](../../../docs/features/column-groups.md).

### Row grouping (`rowGrouping`, `createRowGrouping`)

```ts
import { createRowGrouping } from "@gp-grid/react"; // or /vue, /angular, /core

const grouping = createRowGrouping({
  dimensions: [{ field: "country" }, { field: "city" }],   // ordered; { field, id?, toKey? }
  measures: [
    { field: "amount", aggregate: "sum" },                 // shown under the `amount` column
    { field: "score", aggregate: "avg" },                  // { field, source?, aggregate }
  ],
  defaultExpandedDepth: 0,                                 // default: every group collapsed
  grandTotal: "top",                                       // "top" | "bottom"; omit for none
});
// rowGrouping={grouping} groupLabelColumn="country"
// onRowGroupToggled={(e) => ...} onRowGroupingRejected={(r) => ...}
```

- **Create it once** (module constant, `useMemo`, `shallowRef`, class field). The
  prop is reactive: a new object regroups through `rowGroups.setGrouping`, with no
  remount and no query. One `RowGrouping` serves one grid. Column definitions take
  no grouping flag.
- **Needs every row resident:** `rowData`, `createClientDataSource`, the mutable
  hook/helper or a columnar source. A paginated/server source, a response shorter
  than its `totalRows`, an unknown `field`, or an object value without `toKey` is
  **rejected**: the grid renders the source's rows, calls
  `onRowGroupingRejected({ reason, field? })` (`"partial-source"`,
  `"hierarchical-source"`, `"unknown-field"`, `"object-key"`) on every load and
  warns once. An invalid config throws a `RangeError` from `createRowGrouping`.
- **Keys:** `null`/`undefined`/missing share one bucket (labelled `labels.blanks`);
  `0`, `"0"`, `""` and `false` are distinct; a `Date` groups by timestamp. `toKey`
  buckets a value (`string | number | boolean | null`); give two bucketings of one
  field different `id`s. Group ids (`"gp-group:…"`, total row `"gp-total"`) are
  opaque and independent of labels: read them from `rows.getViewRow(i)?.id`, the
  toggle event or `grouping.getState()`.
- **Order:** a sorted dimension column orders its groups by key; otherwise a
  measure column sorted first orders groups by that aggregate; otherwise keys
  ascend. Mixed types order number, date, boolean, string, object, null last.
  Leaves keep the sorted order. Filters apply before grouping.
- **Aggregates:** `"sum"` / `"avg"` (finite numbers, `null` for none), `"count"`
  (non-null values), `"min"` / `"max"`, or a custom
  `RowGroupAggregator<S> = { init, add, result, merge? }`. `init()` must return a
  **fresh state** (states are retained per group) and `merge(into, from)` must
  **leave `from` intact**. Aggregates print unrounded: give the measure's column a
  rounding `valueFormatter` (see the `valueFormatter` row above).
- **Group rows are rows of cells.** The expander and label sit in
  `groupLabelColumn` (default: first displayed column); the label is
  `labels.rowGroups.label` (`"{value} ({count})"`) with the key through the
  dimension column's `valueFormatter`, and the total row prints
  `labels.rowGroups.grandTotal`. **Renderer context:**
  - `groupLabelRenderer` gets `GroupLabelRendererParams = { row, viewIndex, label, toggle }`
    (`row.kind` is `"group"` or `"total"`; `toggle()` is a no-op on the total row)
    — a function in React, a function or component in Vue, a `TemplateRef` in Angular.
  - A column's `cellRenderer` gets `rowKind` (`"record" | "group" | "total"`, absent
    while flat). On an aggregate cell `value` is the aggregate and **`rowData` is
    undefined** — guard `params.rowData?.x`. A group/total cell with no aggregate
    (`null`) renders empty and calls **no** renderer; the peek does not open on it.
- **Input:** click the expander, double-click a group row, or press Enter/Space on
  it. `onRowGroupToggled({ rowId, expanded })` fires for gestures only; the commands
  `core.rowGroups.setExpanded(ids | null, expanded)`, `toggle(id)` and
  `setGrouping(grouping | null)` are silent and return
  `{ status: "applied" | "unchanged" | "unsupported" }` (`setGrouping` also
  `{ status: "rejected", rejection }`).
- **Editing:** leaves edit as usual. A measure edit refolds the aggregates on its
  path; a dimension edit moves the record, **expands its new ancestor groups** (no
  `onRowGroupToggled`) and keeps the active cell on it. Group/total rows never open
  an editor; paste and fill skip them (`onWriteRejected`, `reason: "not-a-record"`).
  Row drag is disabled while grouped (`reason: "derived-view"`). Columnar leaves stay
  read-only.
- **State:** `grouping.getState()` → `{ expanded, collapsed, expandedDepth? }` (ids
  toggled away from the expansion depth; `expandedDepth` appears once
  `setExpanded(null, …)` moved it); pass it back as `initialState`. Expansion survives sort,
  filter, transactions and refresh.
- **Already-grouped data:** a data source returns a `HierarchicalRowAccess`
  (`hierarchical: true`, `rowCount`, `getRowId`, `getRow`, `getValue`, `locate`,
  optional `setExpanded` / `getRecord` / `recordsChanged`) as
  `DataSourceResponse.access` with `rows: []`. No `rowGrouping` and no engine
  import; do not combine the two (`"hierarchical-source"`).
- **A11y/DOM:** root `role="treegrid"`, rows `aria-level` + `data-row-kind`, group
  rows `aria-expanded` and `.gp-grid-row--group`, total row `.gp-grid-row--total`;
  indent step is the CSS variable `--gp-grid-group-indent` (20px).
- **SSR:** React and Vue render the flat shell on the server; Angular may already
  serialize the collapsed group rows.
  See [docs/features/row-grouping.md](../../../docs/features/row-grouping.md).

### Server grouping (`createServerGroupingSource`)

For grouped data that stays on a server: the grid asks an application service
for one group's children or leaves a page at a time, never loads a collapsed
group's leaves, and computes no aggregate.

```ts
import { createServerGroupingSource, encodeGroupId } from "@gp-grid/react"; // or /vue, /angular, /core

const source = createServerGroupingSource(service, {      // create once; one source per grid
  dimensions: [{ field: "country" }, { field: "city" }],   // { field, id? }; no toKey
  measures: [{ field: "amount", aggregate: "sum" }],       // aggregate names go to the server as is
  getRowId: (row) => row.id,                               // required: the leaf id
  grandTotal: "top",                                       // filled by the root response's `totals`
  initialState: { expanded: [encodeGroupId([["country", "s", "Italy"]])], collapsed: [] },
  cache: { pageSize: 100, prefetchPages: 0 },              // RowCacheOptions; balanced preset by default
  maxConcurrentRequests: 4,                                // default 4
  writable: false,                                         // default: read-only
});
// React dataSource={source}, Vue :data-source="source", Angular [dataSource]="source". No new props.
```

- **The service** (`ServerGroupingService<TData>`, both methods required):
  - `fetchChildren({ revision, grouping, path, range, sort?, filter?, signal? })` →
    `{ revision, totalCount, children, totals? }`, each child a
    `ServerGroupNode = { key, childCount, leafCount, aggregates? }`. `path: []` is
    the root; the children are groups of dimension `path.length`; `children[i]` is
    child `range.startRow + i` of the parent, counted from 0 in the requested
    order (`range` is half-open, `endRow` excluded); `totals` at the root fill
    the total row. `childCount` counts immediate children, `leafCount` records.
  - `fetchLeaves({ revision, grouping, path, range, sort?, filter?, signal? })` →
    `{ revision, totalCount, rows }`, for a group of the last dimension.
  - `revision` is `null` on a query's root request; the root response's revision
    goes in every later request of that view.
  - Every request carries the grid's sort and filter; the server groups, orders,
    filters and aggregates. A missing or `null` aggregate renders empty.
- **Protocol:** a response with another revision, a `totalCount` that is not a
  non-negative integer or differs from the parent's `childCount`, a page that is
  not exactly the range clipped to `totalCount`, or an object key that is not a
  `Date` fails its branch, as a rejected promise does: the group collapses with
  `error`. A failed root request rejects the query: the grid's data error.
- **What a transport must encode** (the service runs in the browser):
  - `Date` keys arrive as `["d", <timestamp>]` path steps and must leave as
    `Date` node keys. A key returned as a number is keyed as a number: its group
    gets another id and its children another path.
  - `FilterModel` carries `Date` values (date conditions and values-mode
    selections) and `Set` `selectedValues`. `JSON.stringify` writes a `Set` as
    `{}`: convert it to an array. A `Date` becomes its ISO string.
  - Path steps (`[dimensionId, "z" | "s" | "n" | "b" | "d", key]`) and aggregate
    names travel as is. A non-finite number key stays a number in a step, which
    JSON writes as `null`.
  - `signal` stays on the client: pass it to `fetch`. A service may ignore it.
  - The mock is the reference service: `packages/core/tests/server-grouping-mock.ts`
    with `mock-grouping-fold.ts`; an abridged runnable copy and a `fetch`
    transport are in the docs page.
- **Integration rules:**
  - Pass the source as `dataSource`. Never also set `rowGrouping`: it is
    rejected as `hierarchical-source`.
  - Counts must be exact: no estimated or unknown counts, no cursor paging.
  - `prefetchPages` affects request counts: on the default balanced preset an
    expanded group of more than one page sends two leaf requests, and a root of
    more than `pageSize` groups a second root request. Use `prefetchPages: 0`
    when a test counts requests.
  - `maxConcurrentRequests` (default 4) caps the page requests in flight.
    Wanted pages queue in view order; a queued page scrolled past is never
    sent; a page in flight is not aborted by a scroll, only by a collapse, a
    new query or `destroy()`. Lower it for a rate-limited API, raise it for a
    fast backend; it changes load and latency, never correctness.
  - Read-only by default. `writable: true` writes the cached leaf only: no
    aggregate changes and nothing is sent. Persist the change, then
    `core.refresh()`. `onCellValueChanged` still needs the grid's `getRowId`.
  - One source per grid, kept stable. No wrapper destroys a source passed as
    `dataSource`: call `source.destroy()` when you drop it; a later query still
    works.
- **Rows:** an unloaded row is a placeholder: `rows.getViewRow(i)` is undefined,
  `rows.has(i)` is false, `rows.getId(i)` is `gp-pending:<position>@<parentId>`. It
  renders as `.gp-grid-row--loading` with a skeleton bar (a `::before` in `:where` rules,
  static under `prefers-reduced-motion`) and takes no input. A failed group has
  `row.error`, `.gp-grid-row--error`, `data-row-error` and a label `title` from
  `labels.rowGroups.loadFailed` (`"Loading failed. Expand again to retry."`);
  expanding it again retries. Ids: groups `encodeGroupId(path)` (the local
  engine's ids; `decodeGroupId(id)` reads a path), leaves `getRowId`, total
  `"gp-total"`.
- **State:** `source.getState()` → `RowGroupingState`, by id, kept across
  refresh, sort and filter. Expand all (`setExpanded(null, true)`) opens the
  loaded groups and the rest as their pages arrive.
- **Limits:** no page survives a query; `rows.getRecordById` finds loaded
  leaves only (`undefined` for an unloaded leaf or a group id); after a refresh
  the active cell and the anchor follow their row by id when the new view has
  it at once, else keep their index on the placeholder there, which may load as
  another row; no pivot over the service: a server-computed pivot is supplied
  precomputed (see Pivot).
  See [docs/features/server-grouping.md](../../../docs/features/server-grouping.md).

### Pivot (`createPivotSource`, `buildPivotSchema`)

A read-only pivot: group rows at every row dimension (the last level is
childless: no leaves, no expander), one generated column per leaf tuple of the
pivot dimensions and measure, header groups per tuple prefix, and the label
column first. It binds as a supplied hierarchy plus ordinary `columns` and
`columnGroups`; no new prop.

```ts
import { PIVOT_LABEL_COLUMN_ID, buildPivotSchema, createClientDataSource, createPivotSource, type PivotConfig } from "@gp-grid/react"; // or /vue, /angular, /core

const config: PivotConfig = {
  rows: [{ field: "region" }, { field: "city" }],     // RowGroupDimension { field, id?, toKey? }; last level childless
  pivots: [{ field: "year" }, { field: "quarter" }],  // outermost header band first; ids unique across rows + pivots
  measures: [
    { field: "amount", aggregate: "sum" },             // 008's aggregates: names or a RowGroupAggregator
    { field: "n", source: "amount", aggregate: "count", column: { headerName: "Sales" } }, // column: leaf overrides
  ],
  domain: { quarter: ["Q1", "Q2", "Q3", "Q4"] },       // fixed keys in order, by pivot dimension id; default: keys found
  rowTotals: true,                                     // one column per measure under the row totals group; default false
  rowTotalsHeader: "Total",                            // its header; default "Total"
  grandTotal: "top",                                   // "top" | "bottom"; default none
  defaultExpandedDepth: 1,                             // default 0; capped at the last non-terminal level
  initialState: { expanded: [], collapsed: [] },       // RowGroupingState, e.g. from source.getState()
  maxColumns: 1000,                                    // generated columns allowed; default 1000
  labelColumn: { headerName: "Region / City" },        // label column overrides but colId/field
  formatKey: ([, , key]) => String(key),               // header text per step; default "(Blanks)", UTC YYYY-MM-DD, String(key)
};
const source = createPivotSource(createClientDataSource(sales), config); // create once; every record must be resident
```

- **Schema hook:** `source.getSchema()` is `null` before the first query;
  `subscribeSchema(listener)` fires synchronously, before the query resolves,
  whenever the column or group ids change. Feed it to `columns` and
  `columnGroups`; start from `buildPivotSchema([], config)` (the label column):

  ```tsx
  const [schema, setSchema] = useState(() => source.getSchema() ?? buildPivotSchema([], config));
  useEffect(() => {
    setSchema((shown) => source.getSchema() ?? shown); // the first query may publish before this effect
    return source.subscribeSchema(setSchema);
  }, [source]);
  <Grid columns={schema.columns} columnGroups={schema.columnGroups} dataSource={source}
    rowHeight={32} groupLabelColumn={PIVOT_LABEL_COLUMN_ID} />
  ```

  Vue: a `shallowRef` set from `subscribeSchema`, unsubscribed `onUnmounted`.
  Angular: a `signal` set from `subscribeSchema`, unsubscribed in
  `ngOnDestroy`. Core: `subscribeSchema((s) => core.columns.set(s.columns, s.columnGroups))`.
  Columns and rows land by two commands: one frame may show new columns over
  old rows.
- **Precomputed (no engine):** `buildPivotSchema(tuples, { measures, rowTotals?,
  labelColumn?, formatKey? })` for the columns, a `HierarchicalRowAccess` with
  `childCount: 0` on the last row level, and `getValue(viewRow, encodePivotColumnId(path, measure))`.
- **Ids:** `encodePivotColumnId(path, measure)` (`path` `[]` = row total),
  `decodePivotColumnId(id)`, `encodePivotGroupId(prefix)`, `PIVOT_LABEL_COLUMN_ID`
  (`"gp-pivot-label"`); group rows `encodeGroupId(path)`. The format is a
  1.0 compatibility promise (state saved by id stays valid); a `toKey` key is
  tagged by what it returns. Nothing outside the grid builds or parses one: a
  supplier uses the two helpers, a server exchanges typed paths only.
- **Rejections:** creation throws `RangeError("Invalid pivot.<field>: <value>")`
  (no rows, pivots or measures, a repeated dimension id or measure field, an
  unknown aggregate, a negative depth, `maxColumns` ≤ 0, an unknown domain id or
  an object domain value). A query rejects (the grid's data error) with
  `"pivot needs every row"` (paginated or short inner source), `"pivot reads unknown field <f>"`
  (columnar source), `"pivot key of <id> is an object; add toKey"` or
  `"pivot generates N columns, over maxColumns M"` (before any measure is read).
  `buildPivotSchema` throws `RangeError("Invalid pivot keys: …")` for tuples of
  mixed length or dimension, an empty tuple or keys not grouped by prefix.
- **Sort and filter:** the first sorted generated or row-total column orders
  every row level by its value, the label column by key; otherwise keys
  ascend. The filter reaches the inner source; generated columns and the
  label column are not filterable. A schema change drops sort/filter entries of ids that left.
- **Domain:** listed keys appear under every parent, empty or not; records
  outside it reach only the row totals and grand total; a tuple with nothing
  below is dropped.
- **State and writes:** expansion by id across queries (`source.getState()`);
  terminal rows ignore toggles. Everything is read-only. The pivot does not
  watch its inner source: after changing it, `core.refresh()`.
- **Teardown:** `source.destroy()` drops the listeners and releases the view;
  a later query builds a new one, so a React effect cleanup may destroy a
  `useMemo` source under StrictMode.
- **Limits:** a cell is one value (no-data and `null` both render empty); an id
  that leaves and returns takes its defaults; no incremental refold; no leaves,
  no `getRecordById`; no pivot over the server grouping service (a
  server-computed pivot is supplied precomputed).
  See [docs/features/pivot.md](../../../docs/features/pivot.md).

### Writes, undo and redo (`onWriteCommitted`, `history`, `core.history`)

Every editor commit, paste, fill and `cells.setValue` is one *write command*:
the records are written in place, `onCellValueChanged` fires per cell, a
hierarchy gets one `recordsChanged`, then `onWriteCommitted` fires once with
`{ operation, changes, skipped }`. Both callbacks need `getRowId`.

- **`changes`:** `WriteChange[]` of `{ rowId, columnId, field, oldValue, newValue }`
  in write order. **`skipped`:** the targets the command left out, as
  `CellWriteRejectedEvent`s (`row`, `col`, `field`, `reason`, `operation`).
- **Paste is best effort:** a target in a non-editable column is skipped with
  `"not-editable"` (no `onWriteRejected`); a value the column type cannot hold
  is skipped with `"type-mismatch"` and also fires `onWriteRejected`, like an
  editor commit. Read `skipped` to tell the user which cells did not land.
- **History:** `history: { maxEntries: 100 }` (creation-only) records one entry
  per command that changed a cell. `core.history.undo()` / `redo()` write the
  old or new values back by record id through the same command, so your
  callbacks see an undo like any edit; also `canUndo()`, `canRedo()`,
  `isEnabled()`, `clear()`. Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z while no editor is
  open; with history off the keys reach the browser. `setDataSource` clears it.
- **Refused entries:** before writing anything, every cell of the entry must
  still hold what the entry wrote and its record must exist; otherwise the whole
  entry is refused, dropped and reported once through `onWriteRejected` with
  `reason: "conflict" | "missing-record"`, `operation: "undo" | "redo"`
  (`row`/`col` are `-1` when the cell is not shown). A read-only source refuses
  with `"read-only-source"`.
- **Limits:** no re-query after an undo, so a row on a sorted column keeps its
  place until the next query; `createClientDataSource` finds resident records
  only (an undo across a filter needs a source with `getRecordById`, such as
  `createMutableClientDataSource`); your own transactions on the source are not
  entries, but they trigger the conflict check.
  React/Vue: `history` and `onWriteCommitted` props; Angular: `[history]` input,
  `(onWriteCommitted)` output.
  See [docs/features/writes-and-history.md](../../../docs/features/writes-and-history.md).

### Data sources — pick one

| Use when… | Factory | Mutability |
|---|---|---|
| Tiny static data, no mutations after first render | pass `rowData={array}` directly | one-shot |
| Static array with sort/filter, but the array won't change | `createClientDataSource(array)` | one-shot |
| Client-side data that changes after first render (most apps) | `useGridData` (React/Vue) or `createGridData` / `provideGridData` (Angular) | mutable, transactional |
| Data is too big for memory; server handles paging/sort/filter | `createServerDataSource(async (req) => ...)` | server-driven |
| Grouped rows too big for memory; server groups and aggregates | `createServerGroupingSource(service, config)` (see Server grouping) | read-only unless `writable: true` |
| Every record resident, shown as a pivot | `createPivotSource(flatSource, config)` (see Pivot) | read-only |
| Your own column-oriented/typed-array storage is already resident | `createColumnarDataSource({ fields, rowCount, getRowId? })` | read-only (1.0) |

**Why `useGridData` / `createGridData` matters:** if you replace the `rowData` prop with a fresh array on every state change, the grid rebuilds the entire pipeline (sort indices, filter caches, virtualization). Above 10,000 rows the library logs a dev warning. The mutable hook/helper batches updates as transactions instead. Always prefer it when data changes.

The mutable API is the same in every framework:

- `dataSource` — pass to the grid
- `updateRow(id, partialData)` — patch one row
- `addRows(rows)` — append rows
- `removeRows(ids)` — delete by id
- `updateCell(id, field, value)` — patch one cell
- `clear()`, `getRowById(id)`, `getTotalRowCount()`, `flushTransactions()`

`getRowId` is required for any mutation. The wrapper refreshes the grid from each
processed batch: a batch of updates redraws only the mounted rows that changed, with no
query, and an updated row keeps its place under a sort or filter until the next
query (a sort, a filter, `core.refresh()`); an add, a remove or `clear()` reloads
every row. Under local row grouping an update refolds or regroups like an edit.

#### Columnar (read-only) sources

When you already hold columns as arrays or typed-array views, `createColumnarDataSource`
binds them with O(columns) work and no per-row copy:

```ts
import { createColumnarDataSource } from "@gp-grid/core";

const source = createColumnarDataSource({
  rowCount: ids.length,                 // or omit and declare each field length
  getRowId: (sourceRow) => ids[sourceRow]!,
  fields: [
    { field: "id", data: ids },                 // borrowed array / typed-array view
    { field: "score", data: scoreView },
    { field: "label", getValue: (r) => ... },   // derived/nullable accessor
  ],
});
```

- Columnar sources are **read-only**: editing, paste, fill, direct setters and
  row moves are refused, and each fires `onWriteRejected` with an `operation`
  (`"setCellValue" | "edit" | "paste" | "fill" | "row-move"`). Pass
  `onWriteRejected` as a React/Vue prop or an Angular `(onWriteRejected)`
  output; a rejected write never fires `onCellValueChanged`. A non-editable
  column emits nothing. Sorting, filtering, selection, copy and column layout
  still work; sorting never mutates your arrays.
- React, Vue and Angular re-export `createColumnarDataSource` (and the columnar
  source types), so the source can be built without a direct core import.
  Angular also exposes a `core` getter, matching `gridRef.core` in React and the
  exposed `core` in Vue, for `await core.refresh()` after a revision.
- Rendering reads only the mounted window: binding, scrolling and revision
  refresh never scan the borrowed columns, and the grid never materializes
  records (`source.getRecord` is opt-in).
- `field` is the source-field key; `headerName` is the display label. If a column
  uses a different `colId`, the grid maps it to the source field automatically.
- Cell renderers get `rowData: undefined` for a columnar row; read a value with
  `params.getValue(field)` and identity with `params.rowId`.
- After in-place updates, adopt a new source revision and call
  `await core.refresh()` on the bound grid. Changing the revision alone does
  not refresh the view; replacing the source object also works.
- With an inferred row count, use `source.setRevision(nextRevision)`; the source
  re-reads declared field lengths (`length`, falling back to `data.length`). Keep
  any explicit field lengths current after append/shrink.
- With an explicit `rowCount`, as in the example above, use
  `source.setRevision(nextRevision, nextRowCount)` when the count changes.
  Omitting the second argument retains the last declared count. The same API
  works for accessor-only sources without replacing their functions or updating
  their length hints: the explicit count is authoritative for those fields.

```ts
// After updating all resident columns to the new, consistent lengths:
source.setRevision(source.revision + 1, ids.length);
await core.refresh(); // The GridCore instance exposed by the wrapper.
```

Revision validation is O(columns). Invalid counts or inconsistent declared
lengths throw before the revision and row-count metadata are committed; caller
array mutations are not rolled back. Keep data stable while the grid reads it.

The server-side query function receives a `DataSourceRequest`:

```ts
interface DataSourceRequest {
  range: { startRow: number; endRow: number }; // absolute row indices; endRow is exclusive
  sort?: { colId: string; direction: "asc" | "desc" }[];
  filter?: FilterModel;
  valueFormatters?: Record<string, (v: CellValue) => string>;
  fieldMap?: Record<string, string>; // column id -> source-field key (columnar)
}
```

There is **no `pagination` field**. To send `page`/`pageSize` to a backend, derive them from `range`:

```ts
const pageSize = req.range.endRow - req.range.startRow;
const pageIndex = Math.floor(req.range.startRow / pageSize);
```

**`filter: FilterModel` is NOT `Record<string, string>`.** It's a structured model — be careful when serializing it into URL params:

```ts
type FilterModel = Record<string, ColumnFilterModel>;

interface ColumnFilterModel {
  groups: FilterConditionGroup[];
  combination: "and" | "or"; // joins groups
}

interface FilterConditionGroup {
  conditions: FilterCondition[];
  combination: "and" | "or"; // joins conditions in this group
}

// FilterCondition is a tagged union — read .value from the right branch
type FilterCondition =
  | { type: "text";   operator: TextFilterOperator;   value?: string;        selectedValues?: Set<CellValue>; includeBlank?: boolean }
  | { type: "number"; operator: NumberFilterOperator; value?: number; valueTo?: number }
  | { type: "date";   operator: DateFilterOperator;   value?: Date | string; valueTo?: Date | string };
```

Do **not** do `String(req.filter[field])` — the value is a `ColumnFilterModel` object, so `String(...)` produces `"[object Object]"`. Read conditions through `model.groups` and preserve both combination levels if your backend supports compound filters. `selectedValues` holds **raw** cell values (a `valueFormatter` never changes what the server receives) and is a `Set` — spread it into an array before serializing (`[...condition.selectedValues]`), because `JSON.stringify` on a `Set` produces `{}`. Example serializer for the first predicate:

```ts
const params = new URLSearchParams();
if (req.filter) {
  for (const [field, model] of Object.entries(req.filter)) {
    const condition = model.groups[0]?.conditions[0];
    if (!condition) continue;
    if (condition.value !== undefined) params.set(`filter_${field}`, String(condition.value));
    if ("valueTo" in condition && condition.valueTo !== undefined) params.set(`filter_${field}_to`, String(condition.valueTo));
  }
}
```

The popup creates explicit one-level groups, so `(A AND B) OR C` and
`A AND (B OR C)` have different, unambiguous models. `GridCore.sortFilter.setFilter()`
accepts legacy flat models as migration input and normalizes them; server
requests and `sortFilter.getFilterModel()` expose only the grouped shape.
The popup displays one AND/OR selector per scope: the selector outside the
cards joins groups, while the selector inside a card joins its conditions.

The query returns `{ rows: TData[]; totalRows: number }`. Paginated loading is the default; tune via `rowLoading.cache` — **this is a prop on the grid component, NOT a second argument to `createServerDataSource`**. `createServerDataSource(queryFn, options?)` only accepts `{ loadMode? }` as options; cache config goes on the grid:

```tsx
// React
<Grid columns={columns} dataSource={dataSource} rowLoading={{ cache: { eviction: "aggressive", pageSize: 100, prefetchPages: 0, maxPages: 1 } }} />

// Vue
<GpGrid :columns="columns" :data-source="dataSource" :row-loading="{ cache: { eviction: 'aggressive', pageSize: 100, prefetchPages: 0, maxPages: 1 } }" />

// Angular
<gp-grid [columns]="columns" [dataSource]="dataSource" [rowLoading]="{ cache: { eviction: 'aggressive', pageSize: 100, prefetchPages: 0, maxPages: 1 } }" />
```

`RowCacheOptions` shape: `{ eviction: "aggressive" | "balanced" | "conservative"; pageSize: number; prefetchPages: number; maxPages: number }`.

### Features — configured the same way everywhere

- **Sorting:** per-column `sortable: true` (default). Global kill switch: `sortingEnabled={false}`. Click to sort, Shift+click to add to multi-column sort.
- **Filtering:** per-column `filterable: true` (default). Click the filter icon on the header for the popup. Server data sources receive the filter model in the request.
- **Custom filter popup (`filterRenderer`):** replaces the popup **content**; the grid keeps the position, the title, Escape and click-outside. A column's `filterRenderer` (registry key or inline definition) wins, then the grid-wide `filterRenderer`, then the built-in content. The definition is an object, never a bare function or component:

  ```ts
  filterRenderer: {
    content: SearchFilter,   // gets FilterRendererParams
    clear: "default",        // REQUIRED: "default" | custom control | null
  }
  ```

  - `content` gets `FilterRendererParams = { column, columnId, currentFilter, distinctValues, labels, apply(filter), close() }`. `apply(model)` sets the column's filter and closes the popup; `apply(null)` clears it. `close()` closes without changing anything (a "Cancel"). Build the model in the grouped `ColumnFilterModel` shape (see Server data below), e.g. `{ groups: [{ conditions: [{ type: "text", operator: "contains", value }], combination: "and" }], combination: "and" }`.
  - `clear` is a required key, so dropping the Clear control is always explicit: `"default"` renders the grid's Clear button (label `labels.clear`), a renderer gets `FilterClearParams = { clear(), hasFilter, labels }`, and `null` renders none. Omitting the key is a type error. The clear control renders under the content inside `.gp-grid-filter-clear`.
  - `distinctValues` is filled for `text`, `boolean` and `object` columns only; it is empty for number and date columns.
  - The content remounts per column, so its local state (a search box) resets when the popup moves to another column.
  - Any label the custom content shows (e.g. "Cancel", which `GridLabels` doesn't have) is the consumer's to localize.
- **Editing:** per-column `editable: true`. Default editor is plain text/number/boolean; pass an `editRenderer` for selects, datepickers, multi-selects. Listen with `onCellValueChanged` (requires `getRowId`). Double-click, Enter, F2, or any character starts editing. A commit is coerced by the column's `cellDataType`, like paste: `"60000"` typed into a `number` column stores the number `60000`, a draft the type cannot hold writes nothing, and a value a custom `editRenderer` already typed is stored unchanged.

  `CellValueChangedEvent` shape (every framework — don't paraphrase, the field names are easy to misremember):

  ```ts
  interface CellValueChangedEvent<TData> {
    rowId: RowId;        // from getRowId — RowId = string | number
    columnId: string;    // normalized identity: colId ?? field
    colIndex: number;    // current view column index
    field: string;       // the column's source `field`
    oldValue: CellValue;
    newValue: CellValue;
    rowData: TData;      // full row object
  }
  ```

  `columnId` is the normalized `colId ?? field`; `field` is still the source field. There is no `event.colId`.
- **Fill handle (Excel-style):** automatic on editable columns when a single cell is active or a range is selected. Drag the small square at the bottom-right of the active cell.
- **Copy / paste:** Ctrl+C copies the selected range to clipboard as TSV; Ctrl+V pastes clipboard values across the active selection. Works automatically.
- **Row dragging:** `rowDragEntireRow={true}` to drag from any cell, OR set `rowDrag: true` on a specific column to make that column the handle. Listen with `onRowDragEnd({ rowId, fromViewIndex, toViewIndex })` — **the consumer must reorder the underlying data**, the grid does not mutate it. Disabled while rows are grouped.
- **Column resize / move:** on by default. Drag the inline-end edge of a header to resize (double-click it to fit), drag the header body to reorder. Listen with `onColumnResized({ columnId, width, viewIndex })` and `onColumnMoved({ columnId, fromViewIndex, toViewIndex })` to persist user state.
- **Column hide:** set `hidden: true` as the column's initial default (keeps it in the definition array); after mount, toggle visibility through `columns.setState` or the wrapper's `columnState` input.
- **Column pin:** `pinned: "start"` / `"end"` on the column, or `columns.setPinned`. Pinned columns stay visible while the rest scroll; the header toggle (`icons.pin`) does the same. Listen with `onColumnPinned({ columnId, pinned })` to persist. A pin that does not fit renders in the center — check `region` in `columns.getState()`.
- **Frozen rows:** `freezeRows={{ count: 3 }}` keeps the first displayed rows below the header; a changed prop applies in place through `frozenRows.set` (no remount). Read `core.frozenRows.get()` for the effective count and its `limit`, and listen with `onFrozenRowsChanged(state)`. See [Frozen rows](#frozen-rows-freezerows).
- **Highlighting (row / column / cell, incl. crosshair):** pass `highlighting={{ computeRowClasses, computeColumnClasses, computeCellClasses }}`. Each callback gets a context with `isHovered`, `isActive`, `isSelected`, etc., and returns CSS class names. Combine `computeRowClasses` + `computeColumnClasses` for an Excel-style crosshair. Define the highlight CSS classes globally (not scoped) — gp-grid renders cells outside any per-component CSS scope. Apply translucent row backgrounds through `.gp-grid-row.<class> .gp-grid-cell`; a translucent background on the row itself lets horizontally scrolling content show through pinned regions.
- **Dark mode:** `darkMode={true}` adds a `.gp-grid-container--dark` modifier; the grid's CSS handles the rest.
- **Keyboard:** Arrows, Shift+Arrow (extend), Tab/Shift+Tab, Enter (start/commit edit), Esc (cancel), F2 (edit), Delete/Backspace (clear), Ctrl+A (select all), Ctrl+C/V (copy/paste), Alt+Arrow (resize), Alt+Shift+Arrow (move column), Alt+Enter / Alt+Shift+Enter (fit column / row), Enter/Space on a group row (expand/collapse), Ctrl+Z / Ctrl+Y (undo/redo with `history`). All wired automatically; closing an editor with Enter, Esc or Tab returns the focus to the grid. Header actions on the active cell's column: Alt+O (cycle sort), Alt+Shift+O (add to the multi-sort), Alt+L (open the filter popup and focus it), Alt+P (cycle pin). Header controls are never tab stops.
- **Row grouping:** `rowGrouping={createRowGrouping({ dimensions, measures })}` groups resident rows with aggregates and expand/collapse. See [Row grouping](#row-grouping-rowgrouping-createrowgrouping).
- **Scrolling:** a press while a touch fling or a wheel glide is still moving the content only stops it; it selects, sorts and toggles nothing. `wheelDampening` (0-1) applies to the vertical wheel on very large (scaled) grids only.
- **SSR:** the wrappers are SSR-safe (no `ResizeObserver` use during SSR). Pass `initialWidth` / `initialHeight` (pixels) so the first server-rendered paint isn't 0×0.
- **Styling:** the global default gp-grid styling defines most of the aesthetics classes with `:where`, this means that you can override the styling. Please consider using also CSS variables to make sure the look and feel of gp-grid is the same as the entire application.
- **Localization (`labels` prop):** every user-visible string can be overridden by passing `labels={{ ... }}` (typed as `GridLabelOverrides`) to the grid. Covers the filter popup title (`filterTitle`, token `{column}`), the AND/OR toggles (`and`, `or`), buttons (`apply`, `clear`, `addCondition`, `removeCondition`, `addGroup`, `removeGroup`, `selectAll`, `deselectAll`), pin controls (`pinLeftColumn`, `pinRightColumn`, `unpinColumn`), the filter control (`filterColumn`, `filterColumnActive`), the secondary-sort description (`sortPriorityAscending`, `sortPriorityDescending`, token `{priority}`), the frozen-prefix announcement (`frozenRowsLimited`, tokens `{effective}` and `{requested}`), the column-group rejection messages (nested `columnSchemaErrors.*`, tokens `{id}` and `{limit}`), the group and total row labels (nested `rowGroups.label`, tokens `{value}` and `{count}`, `rowGroups.grandTotal`, and `rowGroups.loadFailed`, the title of a server group whose page failed), the sort, filter and pin announcements (nested `announcements.*`, tokens `{column}` and `{priority}`), placeholders (`valuePlaceholder`, `searchPlaceholder`, `betweenSeparator`), mode toggles (`valuesMode`, `conditionMode`), messages (`tooManyValues` token `{count}`, `emptyState`, `errorPrefix` token `{message}`), and the nested `operators.*` dropdown labels (contains, startsWith, between, …). Top-level and nested labels are independently optional; unspecified labels fall back to English defaults. `GridLabels` and `GridLabelOverrides` are re-exported by every wrapper. See each framework reference for the exact prop syntax.
- **Long cell text:** the default renderer truncates overflow with an ellipsis (`…`) and shows the full value via a native `title` tooltip. Set `wrapText: true` on a column to wrap onto new lines instead — the extra lines are clipped to the fixed row height, so pair it with the built-in tooltip or the double-click `peekable` overlay to read the full value.

Interaction events are object-shaped in all wrappers — a deliberate 0.x→1.0 break with no compatibility adapter.

### Column state and schema lifecycle

- Column identity is `colId ?? field`, a plain string. Duplicate ids warn once (`[gp-grid] Duplicate column id "x"`); the first definition wins and duplicates are dropped from the resolved layout.
- Definitions are immutable caller input. Definition `width` / `hidden` / `pinned` / order are only initial defaults; live state lives in the core keyed by column id.
- Replacing the `columns` array reconciles by id and is never a reset: surviving columns keep user width, order, visibility and pin. Definition order is authoritative until a column is moved.
- `columns.setState(updates)` applies `{ columnId, width?, hidden?, order?, pinned? }[]` (`pinned: null` unpins even against a definition default); `columns.resetState(columnIds?)` resets the given ids (no arg resets all); `columns.getState()` returns `{ columnId, width?, resolvedWidth, hidden, order, pinned, region }[]`.
- `columns.setPinned(columnId, pinned)` is the pin-only command and the one that raises `onColumnPinned`; `columns.setState` is silent like the other state commands.
- Wrappers accept a controlled `columnState` input (React prop `columnState`, Vue `column-state`, Angular input `columnState`, typed `ColumnStateUpdate[]`) applied through `columns.setState` on every change.

### Programmatic API (`GridCore`)

Every wrapper exposes the underlying `GridCore` instance — same surface in every framework. Features live on namespaces (`rows`, `cells`, `edit`, `columns`, `frozenRows`, `rowHeights`, `header`, `rowGroups`, `rowDrag`, `sortFilter`, `viewport`); the root keeps lifecycle and data loading. Common members:

| Method | Purpose |
|---|---|
| `sortFilter.setSort(colId, direction, addToExisting)` | Programmatic sort |
| `sortFilter.setFilter(colId, filterModel \| null)` | Programmatic filter (null clears) |
| `edit.start(row, col)` / `edit.commit(editId?)` / `edit.cancel(editId?)` | Drive editing imperatively; pass `edit.getState().editId` to ignore callbacks from a closed editor |
| `setDataSource(ds)` | Swap data source without losing scroll/sort/filter state |
| `refresh()` | Refetch from the source; call after adopting a columnar revision |
| `refreshFromTransaction()` | Apply queued mutations |
| `rows.getCount()` | Displayed view-row count |
| `rows.getData(viewIndex)` | Source record at a view index, or `undefined` when record-less/unloaded |
| `rows.has(viewIndex)` | Whether the view row exists (a `null` cell is a value) |
| `rows.getViewRow(viewIndex)` | `{ kind: "record", id, depth, viewIndex, record? }`, a group row (`kind: "group"`, `expanded`, `childCount`, `leafCount`, `field`, `value`) or the total row under grouping, or `undefined` |
| `rows.getRecordById(rowId)` | Source record for a stable id (resident rows / source lookup only) |
| `columns.setState(updates)` / `columns.resetState(ids?)` / `columns.getState()` | Column width / hidden / order / pin state |
| `columns.setPinned(columnId, pinned)` | Pin to `"start"`/`"end"` or unpin with `null`; raises `onColumnPinned` |
| `frozenRows.get()` | `{ requestedCount, effectiveCount, limit }` for the frozen prefix |
| `rowHeights.fit(rowIds?)` / `columns.fit(columnIds?)` | One-shot fit of mounted rows / columns; fit after the render |
| `columns.setGroups(groups)` / `columns.getGroup(id)` | Replace the header hierarchy (`null` = flat) / read one group |
| `header.setBandHeights(heights)` / `header.getBands()` | Header band heights |
| `rowGroups.setExpanded(ids \| null, expanded)` / `rowGroups.toggle(id)` | Expand or collapse groups (`null` = all); silent, returns `{ status }` |
| `rowGroups.setGrouping(grouping \| null)` / `rowGroups.isActive()` | Regroup the resident rows with no query (`null` = flat) / whether a hierarchy is bound |
| `viewport.isScrollMotionActive()` / `viewport.interruptScrollMotion()` | Whether a fling or wheel glide is moving the content / stop it where it is |
| `rows.getSlotGeneration(viewIndex)` / `rows.isSlotGenerationCurrent(viewIndex, gen)` | Slot recycle guard for async renderers |
| `cells.getValue(row, col)` / `cells.setValue(row, col, value)` / `cells.getBounds(rowId, columnId, space?)` | Cell values by position, bounds by identity |
| `selection` (manager) | `startSelection`, `extendTo`, etc. |
| `fill` (manager) | Fill handle programmatic control |
| `highlight.updateOptions(opts)` | Swap highlighting at runtime |
| `destroy()` | Clean up (wrappers do this on unmount) |

How to get the ref:

- React: `gridRef={ref}` prop where `ref = useRef<GridRef<TData>>(null)`. Access via `ref.current?.core`.
- Vue: template ref on `<GpGrid ref="grid" />`, the component does `defineExpose({ core })`. Access via `gridRef.value?.core`.
- Angular: `@ViewChild(GpGridComponent)` then read the public `core` property.

---

## Common pitfalls (apply to every framework)

- **Container has no explicit height** → grid is invisible. Wrap in a sized div.
- **CSS not imported** → grid renders unstyled. Import once in app entry.
- **`onCellValueChanged`, `onWriteCommitted` or `history` provided without `getRowId`** → construction throws. Always provide `getRowId`.
- **Replacing `rowData` with a new array on every render of large datasets** → full pipeline rebuild. Use the mutable hook/helper.
- **`dataSource` and `rowData` both passed** → `dataSource` wins, `rowData` is ignored. Use one.
- **`dataSource` reference unstable across renders** → grid resets on every render. Memoize (`useMemo` in React, `computed` / `shallowRef` in Vue, `inject`/DI in Angular).
- **Custom `filterRenderer` as a bare function / component / template** → type error. It must be `{ content, clear }`; pass `clear: "default"` to keep the grid's Clear button.
- **Custom renderer key not in registry** → cell falls back to default. Pass it via `cellRenderers={{ key: fn }}` and reference by string from the column.
- **Highlighting CSS in scoped Vue styles or component-scoped Angular styles** → won't apply. Define those rules in a global stylesheet.
- **Column index drift after `hidden: true`** → don't worry: the grid maps visible↔original indices internally, and events carry `columnId` plus named view indices (`viewIndex`, `fromViewIndex`, `toViewIndex`).
- **Expecting a pinned column to always render pinned** → a pin that does not fit the viewport renders in the scrolling center and is admitted again on widening. Read `region` from `columns.getState()` instead of assuming the request took effect.
- **Fitting in the same task as a column change** → `"stale"`, nothing applied. Fit after the render (a later frame).
- **A `columnGroups` that misses a column, or a column added without its reference** → rejected (`missingLeaf` / `unknownLeaf`); every column, hidden ones included, needs exactly one reference.
- **`createRowGrouping(...)` inline in a render/template** → a new object every render regroups every time. Create it once.
- **Grouping a server/paginated source** → rejected with `partial-source`, the grid stays flat. Group on the server and return a `HierarchicalRowAccess`, or load the rows in full.
- **A cell renderer that reads `params.rowData.x` under grouping** → throws on aggregate cells, where `rowData` is undefined. Branch on `params.rowKind`.
- **Group averages with long decimals** → aggregates are unrounded; add a `valueFormatter`.
- **Flipping `dir` on an existing grid** → the wrappers read direction at mount and on resize, so a flip without a size change needs a remount (change the `key`).

## What this skill does NOT do

- It does not run `pnpm install` for the user. State the install command and proceed.
- It does not assume `pnpm`. Match the user's package manager.
- It does not modify gp-grid library source — that's a separate task (working ON gp-grid, not WITH it).
- It does not write a custom framework adapter from scratch unless explicitly asked. For that, see `references/core.md`.
