# Integrating gp-grid in a React app

This file is the React-specific reference. Cross-framework concepts (column shape, data source choice, features, programmatic API, gotchas) live in `SKILL.md` — read that first if you haven't.

## Install

```bash
pnpm add @gp-grid/react       # or npm install / yarn add / bun add
```

Peer requirements: React 18+, TypeScript 5+ recommended.

Import the stylesheet **once** at the app entry point:

```tsx
// main.tsx (or index.tsx)
import "@gp-grid/react/dist/styles.css";
```

## Minimal grid

```tsx
import { Grid, type ColumnDefinition } from "@gp-grid/react";

interface Person {
  id: number;
  name: string;
  age: number;
}

const columns: ColumnDefinition[] = [
  { field: "id", cellDataType: "number", width: 80, headerName: "ID" },
  { field: "name", cellDataType: "text", width: 200, headerName: "Name" },
  { field: "age", cellDataType: "number", width: 100, headerName: "Age" },
];

const rows: Person[] = [
  { id: 1, name: "Alice", age: 30 },
  { id: 2, name: "Bob", age: 25 },
];

export function PeopleGrid() {
  return (
    <div style={{ width: "100%", height: 400 }}>
      <Grid columns={columns} rowData={rows} rowHeight={36} />
    </div>
  );
}
```

The component is exported as both `Grid` (preferred) and `GpGrid` (alias). The wrapping `<div>` must have an explicit height.

## Mutable data — `useGridData`

When rows change after first render, **don't** rebuild `rowData`. Use `useGridData` so updates apply via transactions:

```tsx
import { Grid, useGridData } from "@gp-grid/react";

function PeopleGrid({ initial }: { initial: Person[] }) {
  const { dataSource, updateRow, addRows, removeRows, updateCell, clear } =
    useGridData(initial, { getRowId: (row) => row.id });

  return (
    <>
      <div style={{ width: "100%", height: 400 }}>
        <Grid columns={columns} dataSource={dataSource} rowHeight={36} />
      </div>
      <button onClick={() => updateRow(1, { age: 31 })}>+1 Alice age</button>
      <button onClick={() => addRows([{ id: 3, name: "Carol", age: 28 }])}>Add</button>
    </>
  );
}
```

`getRowId` is required. The hook holds a stable reference for the lifetime of the component, so the data source identity won't change across renders.

## Server data — `createServerDataSource`

For datasets too large to load in memory:

```tsx
import { useMemo } from "react";
import {
  Grid,
  createServerDataSource,
  type DataSourceRequest,
  type DataSourceResponse,
} from "@gp-grid/react";

const fetchPeople = async (
  req: DataSourceRequest,
): Promise<DataSourceResponse<Person>> => {
  // DataSourceRequest exposes `range: { startRow, endRow }` (endRow exclusive),
  // NOT a `pagination` field. Derive page/pageSize from the range.
  const pageSize = req.range.endRow - req.range.startRow;
  const pageIndex = Math.floor(req.range.startRow / pageSize);
  const params = new URLSearchParams({
    page: String(pageIndex),
    pageSize: String(pageSize),
  });
  if (req.sort?.length) {
    params.set(
      "sortBy",
      req.sort.map((s) => `${s.colId}:${s.direction}`).join(","),
    );
  }
  if (req.filter) {
    // Conditions live inside explicit groups; preserve both combination levels for compound filters.
    for (const [field, model] of Object.entries(req.filter)) {
      const value = model.groups[0]?.conditions[0]?.value;
      if (value !== undefined) params.set(`f_${field}`, String(value));
    }
  }
  const r = await fetch(`/api/people?${params}`);
  const data = await r.json();
  return { rows: data.items, totalRows: data.total };
};

function PeopleGrid() {
  const dataSource = useMemo(() => createServerDataSource(fetchPeople), []);
  return (
    <div style={{ width: "100%", height: 600 }}>
      <Grid columns={columns} dataSource={dataSource} rowHeight={36} />
    </div>
  );
}
```

**Always memoize** with `useMemo([])`. Recreating the data source on every render destroys grid state.

Tune the cache for very large server datasets:

```tsx
<Grid
  columns={columns}
  dataSource={dataSource}
  rowHeight={36}
  rowLoading={{
    cache: { eviction: "aggressive", pageSize: 100, prefetchPages: 0, maxPages: 1 },
  }}
/>
```

## Custom renderers

A React renderer is plain JSX. The renderer types:

```ts
type ReactCellRenderer = (params: CellRendererParams) => React.ReactNode;
type ReactEditRenderer = (params: EditRendererParams) => React.ReactNode;
type ReactHeaderRenderer = (params: ReactHeaderRendererParams) => React.ReactNode; // HeaderRendererParams + controls
```

Two ways to wire a renderer to a column:

### Registry by string key (preferred — reusable)

```tsx
import {
  Grid,
  type CellRendererParams,
  type ReactCellRenderer,
} from "@gp-grid/react";

const cellRenderers: Record<string, ReactCellRenderer> = {
  currency: (params) => (
    <span style={{ color: "#047857", fontWeight: 600 }}>
      ${(params.value as number).toLocaleString("en-US", { minimumFractionDigits: 2 })}
    </span>
  ),
  bold: (params) => <strong>{String(params.value ?? "")}</strong>,
  statusBadge: (params) => {
    const status = params.value as string;
    const tone = status === "active" ? "#16a34a" : "#dc2626";
    return <span style={{ color: tone, fontWeight: 600 }}>{status}</span>;
  },
};

const columns: ColumnDefinition[] = [
  { field: "salary", cellDataType: "number", width: 120, cellRenderer: "currency" },
  { field: "name",   cellDataType: "text",   width: 150, cellRenderer: "bold" },
  { field: "status", cellDataType: "text",   width: 120, cellRenderer: "statusBadge" },
];

<Grid
  columns={columns}
  rowData={rows}
  rowHeight={36}
  cellRenderers={cellRenderers}
/>
```

Declare `cellRenderers` outside the component (or memoize) so the registry identity is stable.

### Inline function on the column

`cellRenderer` also accepts a function. Use this for one-off renderers; the registry pattern is preferred when sharing across columns/grids.

### Edit renderers

`EditRendererParams` extends `CellRendererParams` with `initialValue`, `onValueChange`, `onCommit`, `onCancel`. The renderer must:

- call `onValueChange(newValue)` whenever the user changes the value
- call `onCommit()` to save (also fires `onCellValueChanged`)
- call `onCancel()` on Escape

```tsx
const editRenderers = {
  prioritySelect: (params: EditRendererParams) => (
    <select
      autoFocus
      defaultValue={params.initialValue as string}
      onChange={(e) => params.onValueChange(e.target.value)}
      onBlur={() => params.onCommit()}
      onKeyDown={(e) => {
        if (e.key === "Enter") params.onCommit();
        if (e.key === "Escape") params.onCancel();
      }}
    >
      <option value="low">Low</option>
      <option value="medium">Medium</option>
      <option value="high">High</option>
    </select>
  ),
};

const columns: ColumnDefinition[] = [
  {
    field: "priority",
    cellDataType: "text",
    width: 120,
    editable: true,
    editRenderer: "prioritySelect",
  },
];
```

For editors that need internal state (e.g. multi-select), define a small inner component that uses `useState`/`useRef` and call back through the params. **`EditRendererParams` does NOT include an `element` field** — don't invent `params.element` to anchor a popover. The correct anchoring pattern is one of:

- **`react-select` (recommended for dropdowns)** — pass `menuPortalTarget={document.body}` + `menuPosition="fixed"` + `menuIsOpen`. The library anchors the menu under the Select input (which is rendered inside the cell), and the portal escapes `overflow: hidden` automatically.
- **Custom popover** — render a stub `<div ref={anchorRef}>` *inside* the renderer (the renderer's own DOM is in the cell), then `anchorRef.current.getBoundingClientRect()` to position a portaled popover via `createPortal`. Do not try to read the cell's DOM from `params` — get a ref to your own renderer root and measure that.

Complete `react-select` multi-select recipe (mirrors the playground):

```tsx
import Select from "react-select";
import type { EditRendererParams } from "@gp-grid/react";

interface Option { value: string; label: string }
const TAG_OPTIONS: Option[] = [
  { value: "urgent", label: "Urgent" },
  { value: "important", label: "Important" },
  { value: "archived", label: "Archived" },
  { value: "review", label: "Review" },
];

function MultiSelectTagsEditor({ params }: { params: EditRendererParams }) {
  const initial = (params.initialValue as string[]) ?? [];
  const [selected, setSelected] = useState<string[]>(initial);
  const valueOptions = TAG_OPTIONS.filter((o) => selected.includes(o.value));

  return (
    <Select
      isMulti
      autoFocus
      menuIsOpen
      options={TAG_OPTIONS}
      value={valueOptions}
      onChange={(opts) => {
        const next = opts.map((o) => o.value);
        setSelected(next);
        params.onValueChange(next);
      }}
      onBlur={() => params.onCommit()}
      onKeyDown={(e) => {
        if (e.key === "Escape") params.onCancel();
        if (e.key === "Enter") params.onCommit();
      }}
      menuPortalTarget={document.body}
      menuPosition="fixed"
      styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
    />
  );
}

const editRenderers = {
  tagsMultiSelect: (params: EditRendererParams) => (
    <MultiSelectTagsEditor params={params} />
  ),
};
```

See `playgrounds/vite-react/src/App.tsx` `MultiSelectEditor` for the full styled version.

### Header renderers

```tsx
const headerRenderers: Record<string, ReactHeaderRenderer> = {
  withIcon: ({ controls }) => (
    <>
      <BellIcon />
      {controls.label()}
      <span className="gp-grid-header-icons">
        {controls.sort()}
        {controls.filter()}
      </span>
    </>
  ),
};
```

A custom header replaces the whole cell content, so the built-in controls only appear where the renderer places them: `controls.label()`, `controls.pin(options?)`, `controls.sort()` and `controls.filter(options?)`. `sort()` / `filter()` return `null` when the column is not sortable / filterable. `pin({ icon })` and `filter({ icon })` swap the icon and keep the button, its accessible name and its state. Type inline column renderers with `ColumnDefinition` from `@gp-grid/react` (not from core) so `controls` is known.

`ReactHeaderRendererParams` also exposes `column`, `columnId`, `colIndex`, `sortDirection`, `sortIndex`, `sortable`, `filterable`, `hasFilter`, `pinned`, and `onSort(direction, addToExisting)`, `onFilterClick()`, `onPinChange(pinned)` for fully custom controls.

A column group's `headerRenderer` is a `ReactGroupHeaderRenderer` (inline, or a key of the same `headerRenderers` registry) and receives `ColumnGroupHeaderParams` (`group`, `groupId`, `band`, `region`, `leafCount`, `columnIds`). The global `headerRenderer` does not apply to groups.

### Filter renderers

Replace the filter popup content with `{ content, clear }` (`ReactFilterRenderer`). `content` and a custom `clear` are mounted as components, so hooks work in them.

```tsx
import { useState } from "react";
import type { ColumnFilterModel, FilterRendererParams, ReactFilterRenderer } from "@gp-grid/react";

const containsFilter = (value: string): ColumnFilterModel | null =>
  value.trim() === ""
    ? null
    : { groups: [{ conditions: [{ type: "text", operator: "contains", value }], combination: "and" }], combination: "and" };

const SearchFilterContent = ({ apply, close, currentFilter, labels }: FilterRendererParams) => {
  const condition = currentFilter?.groups[0]?.conditions[0];
  const [text, setText] = useState(condition?.type === "text" ? condition.value ?? "" : "");
  return (
    <div className="gp-grid-filter-content">
      <input
        className="gp-grid-filter-search"
        placeholder={labels.searchPlaceholder}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && apply(containsFilter(text))}
      />
      <div className="gp-grid-filter-buttons">
        <button type="button" onClick={close}>Cancel</button>
        <button type="button" className="gp-grid-filter-btn-apply" onClick={() => apply(containsFilter(text))}>
          {labels.apply}
        </button>
      </div>
    </div>
  );
};

export const searchFilter: ReactFilterRenderer = { content: SearchFilterContent, clear: "default" };

// inline on the column…
const columns = [{ field: "bio", cellDataType: "text", width: 260, filterRenderer: searchFilter }];
// …or by key: <Grid filterRenderers={{ search: searchFilter }} /> with filterRenderer: "search"
```

A custom clear control: `clear: ({ clear, hasFilter, labels }) => <button disabled={!hasFilter} onClick={clear}>{labels.clear}</button>`. `clear: null` renders none. Types: `ReactFilterRenderer`, `ReactFilterContentRenderer`, `ReactFilterClearRenderer`.

## Listening to changes

```tsx
<Grid
  columns={columns}
  dataSource={dataSource}
  rowHeight={36}
  getRowId={(row) => row.id}
  onCellValueChanged={(e) => console.log(e.columnId, e.oldValue, "→", e.newValue)}
  onRowDragEnd={(e) => console.log("row", e.rowId, e.fromViewIndex, "→", e.toViewIndex)}
  onColumnResized={(e) => persist(e.columnId, e.width)}
  onColumnMoved={(e) => persistOrder(e.columnId, e.fromViewIndex, e.toViewIndex)}
/>
```

`getRowId` is **required** when `onCellValueChanged` is provided. `onRowDragEnd` / `onColumnResized` / `onColumnMoved` deliver object payloads: `{ rowId, fromViewIndex, toViewIndex }`, `{ columnId, width, viewIndex }`, `{ columnId, fromViewIndex, toViewIndex }`. A `columns` replacement reconciles by id and does not reset width/order/visibility.

For row drag, `onRowDragEnd` fires after the user drops. The consumer is responsible for actually reordering the underlying data — gp-grid does not mutate the array. With `useGridData` you'd typically rebuild and re-set, or use `removeRows` + `addRows`.

## Localization and text wrapping

Override any user-visible string with the `labels` prop (`GridLabelOverrides`); unspecified labels keep their English defaults:

```tsx
import { Grid, type GridLabelOverrides } from "@gp-grid/react";

const labels: GridLabelOverrides = {
  filterTitle: "Filtra: {column}", // {column} is replaced with the header name
  and: "E",
  apply: "Applica",
  emptyState: "Nessun dato",
};

<Grid columns={columns} rowData={rows} rowHeight={36} labels={labels} />;
```

`GridLabelOverrides` covers the whole filter popup plus the grid chrome (empty state, error prefix). Its nested `operators` object is partial too, so `operators: { contains: "Contiene" }` changes only that dropdown label.

Long text: by default a cell truncates with an ellipsis and shows the full value in a native tooltip. Add `wrapText: true` to a column to wrap onto new lines instead (clipped to the fixed row height):

```tsx
const columns: ColumnDefinition[] = [
  { field: "bio", cellDataType: "text", width: 300, wrapText: true },
];
```

## Programmatic API (`gridRef`)

```tsx
import { useRef } from "react";
import { Grid, type GridRef } from "@gp-grid/react";

function PeopleGrid() {
  const gridRef = useRef<GridRef<Person> | null>(null);

  return (
    <>
      <div style={{ width: "100%", height: 400 }}>
        <Grid
          columns={columns}
          dataSource={dataSource}
          rowHeight={36}
          gridRef={gridRef}
        />
      </div>
      <button onClick={() => gridRef.current?.core?.sortFilter.setSort("name", "asc", false)}>
        Sort by name
      </button>
      <button onClick={() => gridRef.current?.core?.edit.start(0, 1)}>
        Edit cell (0, 1)
      </button>
    </>
  );
}
```

`gridRef.current.core` is a `GridCore<TData>` — full surface listed in `SKILL.md` ("Programmatic API").

## Highlighting (row / column / cell, crosshair)

```tsx
import { useMemo } from "react";

function PeopleGrid() {
  const highlighting = useMemo(() => ({
    computeRowClasses: (ctx) => (ctx.isHovered ? ["row-highlight"] : []),
    computeColumnClasses: (ctx) => (ctx.isHovered ? ["col-highlight"] : []),
    // HighlightContext gives you `rowData`, `column`, `rowIndex`, `colIndex`,
    // plus hover/active/selection flags. There is NO `ctx.value` field — read
    // the cell value via `(ctx.rowData as Person)?.[ctx.column.field]` if needed.
    computeCellClasses: (ctx) =>
      (ctx.rowData as Person | undefined)?.age && (ctx.rowData as Person).age > 30
        ? ["cell-over-30"]
        : [],
  }), []);

  return (
    <div style={{ width: "100%", height: 400 }}>
      <Grid
        columns={columns}
        dataSource={dataSource}
        rowHeight={36}
        highlighting={highlighting}
      />
    </div>
  );
}
```

```css
/* Keep the pinned container opaque by tinting its cells, not the row. */
.gp-grid-row.row-highlight .gp-grid-cell { background-color: rgba(59, 130, 246, 0.2) !important; }
.col-highlight { background-color: rgba(16, 185, 129, 0.2) !important; }
```

Use both callbacks together for an Excel-style crosshair. **Memoize** the `highlighting` object — passing a new object identity on every render forces a core update.

## Reactive `dataSource` swaps

You can change the `dataSource` prop after mount. The wrapper detects the change and calls `core.setDataSource(newDs)` internally — sort, filter, scroll, and selection are preserved. Just make sure the new ds is referentially distinct from the old one (otherwise nothing happens).

## Reactive `columns` and column state

Replacing the `columns` array never recreates the core: it reconciles by column id (`colId ?? field`), so sort, filter, scroll and each surviving column's user state (width, order, visibility) are preserved. A new array reference is not a reset. To drive that state yourself, pass `columnState` (`ColumnStateUpdate[]`); the wrapper calls `core.columns.setState` whenever it changes:

```tsx
<Grid
  columns={columns}
  dataSource={dataSource}
  columnState={[{ columnId: "age", hidden: true }, { columnId: "name", order: 0 }]}
  rowHeight={36}
/>
```

## Pinning columns

`pinned: "start"` / `"end"` on a definition pins it against that edge; the
controlled `columnState` form is `{ columnId, pinned: "start" | "end" | null }`.
At runtime use `gridRef.current?.core.columns.setPinned(columnId, pin)`.
`onColumnPinned={({ columnId, pinned }) => ...}` fires for that call, the header
toggle and a cross-region header drag.

A pin that does not fit the viewport renders in the scrolling center until it
is admitted, so persist the request but read the effective `region` from
`core.columns.getState()`. `columnOverscan` (default `240` px) is how far past
each clip edge center columns stay mounted; an open editor keeps its column
mounted regardless. The default header action uses `icons.pin` and cycles through
physical left, physical right and unpinned; override `pinLeftColumn`,
`pinRightColumn` and `unpinColumn` in `labels` for its accessible names. See
[docs/features/column-pinning.md](../../../../docs/features/column-pinning.md).

## Frozen rows

`freezeRows={{ count: 3 }}` keeps the first displayed rows below the header
while the rest scroll (defaults `maxCount 100`, `minSuffixHeight 64`).
`onFrozenRowsChanged={(state) => ...}` receives
`{ requestedCount, effectiveCount, limit }` whenever either reported field
changes — the effective count can be reduced by `maxCount`, the viewport or, for
a paginated source, the page budget, and `state.limit` names the constraint
(`"maxCount" | "viewport" | "cache" | null`). The core announces a reduced
prefix as `labels.frozenRowsLimited` in a hidden live region.

A changed prop is applied at runtime through `core.frozenRows.set`: the core is
not recreated, the scroll position is corrected so the visible suffix stays
anchored, and an equal-valued object is silent. See
[docs/features/frozen-rows.md](../../../../docs/features/frozen-rows.md).

## Row heights

Rows are `rowHeight` px tall unless you set a height by row identity through the
core handle (no remount), or the user resizes or fits a row (next section):

```tsx
const gridRef = useRef<GridRef<Person> | null>(null);
// <Grid gridRef={gridRef} getRowId={(row) => row.id} ... />
gridRef.current?.core?.rowHeights.set([{ rowId: 2, height: 96 }]);
gridRef.current?.core?.rowHeights.reset([2]);   // or reset() for all of them
gridRef.current?.core?.rowHeights.getOverrides();
```

`height` must be finite and `> 0`; `set` is all or nothing (a bad entry throws a
`RangeError` naming the row and applies nothing). With `getRowId` a height
follows its row through sort, filter, refresh and paging, and an ID whose page
has not loaded waits for its row; without it, an integer `rowId` addresses a view
index and is dropped at the next data revision. Applying a height anchors the row
at the clip top and corrects the scroll in the same batch, so the viewport does
not jump. Cells carry no inline height — they fill the row through the shipped
`.gp-grid-cell { height: 100% }` rule. See
[docs/features/row-heights.md](../../../../docs/features/row-heights.md).

## Row resize and auto-fit

```tsx
<Grid
  gridRef={gridRef}
  columns={columns}
  rowData={rows}
  rowHeight={32}
  getRowId={(row) => row.id}
  rowResize                                   // row edge drag; runtime-changeable
  autoFit={{ maxColumnWidth: 400 }}           // creation-only clamps
  onRowResized={({ rowId, height }) => saveHeight(rowId, height)}
  onColumnResized={({ columnId, width }) => saveWidth(columnId, width)}
/>

// Commands: fit the mounted cells once. Call them after the render that follows a
// column change — in the same task they return "stale" and apply nothing.
requestAnimationFrame(() => gridRef.current?.core?.columns.fit());
gridRef.current?.core?.rowHeights.fit([2, 3]);
gridRef.current?.core?.columns.setState([{ columnId: "name", width: null }]); // drop a width
```

A double-click on a row or column edge fits it; Alt+Enter / Alt+Shift+Enter do
the same for the active cell. The handles are pointer-only. See
[docs/features/auto-fit.md](../../../../docs/features/auto-fit.md).

## Column groups

```tsx
import type { ColumnGroupChild } from "@gp-grid/react";

const columnGroups: ColumnGroupChild[] = [
  "id",
  { groupId: "person", headerName: "Person", children: [
    { groupId: "basics", headerName: "Basics", children: ["name", "age"] },
    "city",
  ] },
];

<Grid
  columns={columns}
  columnGroups={columnGroups}       // every column referenced once; reactive
  headerBandHeights={[40]}          // band 0 is 40 px, the rest headerHeight; reactive
  onColumnSchemaRejected={(error) => setSchemaError(error.message)}
/>;
```

Keep `columnGroups` referentially stable (module constant or `useMemo`). A
rejected hierarchy leaves the previous one on screen; the prop is re-applied with
every later `columns` change, so put a valid one back. See
[docs/features/column-groups.md](../../../../docs/features/column-groups.md).

## Row grouping

```tsx
import { useRef } from "react";
import {
  Grid,
  createRowGrouping,
  type GridRef,
  type ReactCellRenderer,
  type ReactGroupLabelRenderer,
} from "@gp-grid/react";

// Module scope (or useMemo): a new object regroups.
const grouping = createRowGrouping({
  dimensions: [{ field: "country" }, { field: "city" }],
  measures: [
    { field: "amount", aggregate: "sum" },
    { field: "score", aggregate: "avg" },
  ],
  grandTotal: "top",
});

const groupLabel: ReactGroupLabelRenderer = ({ row, label, toggle }) =>
  row.kind === "total" ? <strong>{label}</strong> : <span onDoubleClick={toggle}>{label}</span>;

// `rowData` is undefined on a group or total row: branch on `rowKind`.
const amountCell: ReactCellRenderer = ({ value, rowKind }) =>
  rowKind === "group" || rowKind === "total" ? <strong>{String(value)}</strong> : String(value ?? "");

function SalesGrid() {
  const gridRef = useRef<GridRef<Sale> | null>(null);
  return (
    <>
      <button onClick={() => gridRef.current?.core?.rowGroups.setExpanded(null, true)}>Expand all</button>
      <Grid
        columns={columns}
        rowData={sales}
        rowHeight={32}
        getRowId={(row) => row.id}
        gridRef={gridRef}
        rowGrouping={grouping}            // reactive; null or undefined = flat
        groupLabelColumn="country"        // default: first displayed column
        groupLabelRenderer={groupLabel}
        cellRenderers={{ amount: amountCell }}
        onRowGroupToggled={({ rowId, expanded }) => console.log(rowId, expanded)}
        onRowGroupingRejected={({ reason, field }) => console.warn(reason, field)}
      />
    </>
  );
}
```

Group rows are rows of cells: the label column shows the expander and the label,
and each aggregate renders under the column named by its measure's `field`. A
group cell with no aggregate renders empty and calls no renderer. The grouping
needs every row resident (`rowData`, a client source or `useGridData`); a server
source is rejected with `partial-source`. See
[docs/features/row-grouping.md](../../../../docs/features/row-grouping.md).

## Server grouping

```tsx
import { useEffect, useMemo } from "react";
import { Grid, createServerGroupingSource, type ServerGroupingService } from "@gp-grid/react";

function SalesGrid({ service }: { service: ServerGroupingService<Sale> }) {
  // One source per grid, created once: a new source is a new data source.
  const source = useMemo(
    () =>
      createServerGroupingSource(service, {
        dimensions: [{ field: "country" }, { field: "city" }],
        measures: [
          { field: "amount", aggregate: "sum" },
          { field: "score", aggregate: "avg" },
        ],
        getRowId: (row) => row.id,
        grandTotal: "top",
      }),
    [service],
  );
  // The grid never destroys a source passed as `dataSource`. destroy() only
  // releases the current view, so StrictMode's second mount still works.
  useEffect(() => () => source.destroy(), [source]);

  return (
    <Grid
      columns={columns}
      dataSource={source}            // no rowGrouping: it would be rejected as hierarchical-source
      rowHeight={32}
      groupLabelColumn="country"
      labels={{ rowGroups: { loadFailed: "Could not load. Expand to retry." } }}
    />
  );
}
```

The service implements `fetchChildren` and `fetchLeaves` (see the SKILL.md
"Server grouping" section for the contract and what a transport must encode).
Rows not loaded yet render as `.gp-grid-row--loading`; a group whose page
failed collapses with `row.error` and retries when expanded again. The source is
read-only unless created with `writable: true`. `gridRef.current?.core?.rowGroups`
and `onRowGroupToggled` work as for local grouping. See
[docs/features/server-grouping.md](../../../../docs/features/server-grouping.md).

## Pivot

```tsx
import { useEffect, useMemo, useState } from "react";
import { Grid, PIVOT_LABEL_COLUMN_ID, buildPivotSchema, createPivotSource, type DataSource, type PivotConfig } from "@gp-grid/react";

const config: PivotConfig = {
  rows: [{ field: "region" }, { field: "city" }],
  pivots: [{ field: "year" }, { field: "quarter" }],
  measures: [{ field: "amount", aggregate: "sum" }],
  rowTotals: true,
  grandTotal: "top",
};

function SalesPivot({ inner }: { inner: DataSource<Sale> }) {
  const source = useMemo(() => createPivotSource(inner, config), [inner]);
  const [schema, setSchema] = useState(() => source.getSchema() ?? buildPivotSchema([], config));
  useEffect(() => {
    setSchema((shown) => source.getSchema() ?? shown); // the grid's first query may publish before this effect
    return source.subscribeSchema(setSchema);
  }, [source]);
  useEffect(() => () => source.destroy(), [source]); // a later query rebuilds, so StrictMode's remount is fine

  return (
    <Grid
      columns={schema.columns}
      columnGroups={schema.columnGroups}
      dataSource={source}             // no rowGrouping: it would be rejected as hierarchical-source
      rowHeight={32}
      groupLabelColumn={PIVOT_LABEL_COLUMN_ID}
    />
  );
}
```

The source is read-only, keeps expansion by id across queries and does not
watch its inner source: call `gridRef.current?.core?.refresh()` after changing the records. A
childless terminal row shows no expander and ignores toggles. Rejections, the
precomputed path (`buildPivotSchema` plus your own `HierarchicalRowAccess`)
and the ids are in the SKILL.md "Pivot" section. See
[docs/features/pivot.md](../../../../docs/features/pivot.md).

## Writes, undo and redo

```tsx
<Grid
  columns={columns}
  dataSource={source}
  rowHeight={32}
  getRowId={(row) => row.id}            // required by both
  history={{ maxEntries: 100 }}       // creation-only
  onWriteCommitted={(event) => {
    save(event.changes);                  // one request per paste, by record id
    if (event.skipped.length > 0) notify(`${event.skipped.length} cells were not pasted`);
  }}
/>
// gridRef.current?.core?.history.undo() / redo() / canUndo() / canRedo(); Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z
```

One event per editor commit, paste, fill or `cells.setValue`, with `changes`
(`rowId`, `columnId`, `field`, `oldValue`, `newValue`) and `skipped`
(`row`, `col`, `field`, `reason`). An undo writes the entry back by record id
through the same command and is refused as a whole when a cell moved on
(`onWriteRejected` with `"conflict"` or `"missing-record"`). See the SKILL.md
"Writes, undo and redo" section and [docs/features/writes-and-history.md](../../../../docs/features/writes-and-history.md).

## All `<Grid>` props (cheatsheet)

| Prop | Type | Default | Notes |
|---|---|---|---|
| `columns` | `ColumnDefinition[]` | required | |
| `columnState` | `ColumnStateUpdate[]` | — | controlled width/hidden/order/pinned; applied via `columns.setState` |
| `columnOverscan` | `number` | `240` | CSS px of center columns mounted past each clip edge |
| `freezeRows` | `FreezeRowsOptions` | `{ count: 0 }` | `{ count, maxCount?, minSuffixHeight? }`; applied at runtime, no remount |
| `dataSource` | `DataSource<TData>` | — | mutually exclusive with `rowData`; takes precedence |
| `rowData` | `TData[]` | — | wrapped in a client data source by the wrapper |
| `rowHeight` | `number` | required | px |
| `headerHeight` | `number` | `rowHeight` | px; default height of every header band |
| `headerBandHeights` | `readonly number[]` | — | px per band; reactive |
| `columnGroups` | `ColumnGroupChild[]` | — | nested header groups; applied with `columns` |
| `columnGroupLimits` | `ColumnGroupLimits` | `64` / `100,000` / `100,000` | `{ maxDepth?, maxNodes?, maxFragments? }`; creation-only |
| `rowResize` | `boolean` | `false` | row edge drag, Alt+ArrowUp/Down, Alt+Shift+Enter; reactive |
| `autoFit` | `AutoFitOptions` | `600` / `rowHeight` / `10 × rowHeight` | fit and row-drag clamps; creation-only |
| `overscan` | `number` | `3` | rows rendered above/below viewport |
| `rowLoading` | `RowLoadingOptions` | — | server cache tuning |
| `sortingEnabled` | `boolean` | `true` | global kill switch |
| `darkMode` | `boolean` | `false` | |
| `wheelDampening` | `number` | `0.1` | 0-1, scroll wheel sensitivity |
| `cellRenderers` | `Record<string, ReactCellRenderer>` | `{}` | registry |
| `editRenderers` | `Record<string, ReactEditRenderer>` | `{}` | registry |
| `headerRenderers` | `Record<string, ReactHeaderRenderer>` | `{}` | registry |
| `filterRenderers` | `Record<string, ReactFilterRenderer>` | `{}` | registry, keyed by a column's `filterRenderer` |
| `cellRenderer` | `ReactCellRenderer` | — | global fallback |
| `editRenderer` | `ReactEditRenderer` | — | global fallback |
| `headerRenderer` | `ReactHeaderRenderer` | — | global fallback |
| `filterRenderer` | `ReactFilterRenderer` | — | global fallback for every filterable column |
| `icons` | `Partial<GridIcons>` | built-in SVGs | `pin`, `filter`, `sortAscending`, `sortDescending`: path and optional viewBox for the header controls |
| `pinIcon` | `GridIcon` | — | deprecated, use `icons.pin` |
| `initialWidth` / `initialHeight` | `number` | — | SSR initial paint |
| `gridRef` | `RefObject<GridRef<TData> \| null>` | — | programmatic API |
| `highlighting` | `HighlightingOptions<TData>` | — | row/col/cell class callbacks |
| `labels` | `GridLabelOverrides` | English defaults | includes `pinLeftColumn`, `pinRightColumn`, `unpinColumn`, `frozenRowsLimited` and the nested `columnSchemaErrors` |
| `getRowId` | `(row: TData) => RowId` | — | required for `onCellValueChanged` and `useGridData` |
| `onCellValueChanged` | `(e: CellValueChangedEvent<TData>) => void` | — | requires `getRowId` |
| `onWriteRejected` | `(e: CellWriteRejectedEvent) => void` | — | a write was refused; `e.reason` is `"read-only-source"`, `"not-a-record"` (group/total row), `"derived-view"` (row drag while grouped) or `"type-mismatch"` (edit the column type cannot hold), `e.operation` names the entry point |
| `onWriteCommitted` | `(e: WriteCommittedEvent) => void` | — | once per write command (edit, paste, fill, `cells.setValue`, undo, redo): `e.operation`, `e.changes` by record id, `e.skipped` with reasons; requires `getRowId` |
| `history` | `HistoryOptions` | — | `{ maxEntries? }` (default 100) turns on undo/redo of the write commands (`core.history`, Ctrl+Z / Ctrl+Y); creation-only, requires `getRowId` |
| `loadingComponent` | `ComponentType<{ isLoading: boolean }>` | spinner | overrides default |
| `rowDragEntireRow` | `boolean` | `false` | drag from any cell |
| `onRowDragEnd` | `(e: RowDragEndEvent) => void` | — | consumer reorders |
| `onColumnResized` | `(e: ColumnResizedEvent) => void` | — | persist user state |
| `onColumnMoved` | `(e: ColumnMovedEvent) => void` | — | persist user state |
| `onColumnPinned` | `(e: ColumnPinnedEvent) => void` | — | `{ columnId, pinned }`; fired by the pin command, header toggle or cross-region drag |
| `onFrozenRowsChanged` | `(s: FrozenRowsState) => void` | — | `{ requestedCount, effectiveCount, limit }`; not fired for the initial resolution |
| `onRowResized` | `(e: RowResizedEvent) => void` | — | `{ rowId, height, viewIndex }` per row a drag, a key or a fit changed |
| `onColumnSchemaRejected` | `(e: ColumnSchemaError) => void` | — | `{ code, source, id?, limit?, message }`; the previous schema stays |
| `rowGrouping` | `RowGrouping \| null` | — | `createRowGrouping(...)`; reactive, regroups without a remount |
| `groupLabelColumn` | `string` | first displayed column | column of the expander and label |
| `groupLabelRenderer` | `ReactGroupLabelRenderer` | — | `{ row, viewIndex, label, toggle }` |
| `onRowGroupToggled` | `(e: RowGroupToggledEvent) => void` | — | `{ rowId, expanded }`; gestures only |
| `onRowGroupingRejected` | `(r: RowGroupingRejection) => void` | — | `{ reason, field? }`; fires on every load while rejected |

## React-specific gotchas

- **Unmemoized `dataSource`**: with `createClientDataSource` / `createServerDataSource`, wrap in `useMemo([])` (or use `useGridData`).
- **Unmemoized `highlighting` object**: pass a memoized object; new identity on every render triggers a core update.
- **Renderer functions defined inside the component body**: declare them outside or memoize. Inline-by-render is fine in dev, suboptimal in prod.
- **`StrictMode` double-mounting**: handled internally — the wrapper reference-counts data source ownership and the grid core to survive double effect firing.
- **SSR / Next.js**: pass `initialWidth` / `initialHeight` so the server-rendered HTML isn't 0×0. `ResizeObserver` is gated by a `typeof` check.
- **`react-select` (or other portal-mounted editors)**: use `menuPortalTarget={document.body}` and `menuPosition="fixed"` so the dropdown isn't clipped by the cell's `overflow: hidden`.

## Working playground

A complete working example (1.5M rows, custom renderers, multi-select editor, highlighting, dark mode, row drag, mutations) lives at `playgrounds/vite-react/src/App.tsx`. Read it whenever you need a real, end-to-end pattern.
