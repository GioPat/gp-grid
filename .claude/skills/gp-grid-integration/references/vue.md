# Integrating gp-grid in a Vue 3 app

This file is the Vue-specific reference. Cross-framework concepts (column shape, data source choice, features, programmatic API, gotchas) live in `SKILL.md` — read that first if you haven't.

## Install

```bash
pnpm add @gp-grid/vue       # or npm install / yarn add / bun add
```

Peer requirements: Vue 3.4+, TypeScript 5+ recommended.

Import the stylesheet **once** at the app entry point:

```ts
// main.ts
import "@gp-grid/vue/dist/styles.css";
```

## Minimal grid

```vue
<script setup lang="ts">
import { GpGrid, type ColumnDefinition } from "@gp-grid/vue";

interface Person {
  id: number;
  name: string;
  age: number;
}

const columns: ColumnDefinition[] = [
  { field: "id",   cellDataType: "number", width: 80,  headerName: "ID" },
  { field: "name", cellDataType: "text",   width: 200, headerName: "Name" },
  { field: "age",  cellDataType: "number", width: 100, headerName: "Age" },
];

const rows: Person[] = [
  { id: 1, name: "Alice", age: 30 },
  { id: 2, name: "Bob", age: 25 },
];
</script>

<template>
  <div style="width: 100%; height: 400px">
    <GpGrid :columns="columns" :row-data="rows" :row-height="36" />
  </div>
</template>
```

The component is the default export of `@gp-grid/vue`, also re-exported as `GpGrid`. Either name works. The wrapping element must have explicit dimensions.

Note the prop casing: `<GpGrid :row-data="…" :row-height="…">` (kebab-case in template) maps to `rowData` / `rowHeight` (camelCase) in TypeScript.

## Mutable data — `useGridData`

```vue
<script setup lang="ts">
import { GpGrid, useGridData, type ColumnDefinition } from "@gp-grid/vue";

interface Person { id: number; name: string; age: number }

const initial: Person[] = [/* ... */];

const { dataSource, updateRow, addRows, removeRows, updateCell } =
  useGridData<Person>(initial, { getRowId: (row) => row.id });

const handleAdd = () => addRows([{ id: 99, name: "Carol", age: 28 }]);
</script>

<template>
  <div style="width: 100%; height: 400px">
    <GpGrid :columns="columns" :data-source="dataSource" :row-height="36" />
  </div>
  <button @click="updateRow(1, { age: 31 })">+1 Alice age</button>
  <button @click="handleAdd">Add</button>
</template>
```

The composable's `dataSource` is a stable reference for the lifetime of the component. `getRowId` is required for any mutation.

## Server data — `createServerDataSource`

```vue
<script setup lang="ts">
import { computed } from "vue";
import {
  GpGrid,
  createServerDataSource,
  type ColumnDefinition,
  type DataSourceRequest,
  type DataSourceResponse,
} from "@gp-grid/vue";

interface User { id: number; name: string; email: string }

const fetchUsers = async (
  req: DataSourceRequest,
): Promise<DataSourceResponse<User>> => {
  // DataSourceRequest exposes `range: { startRow, endRow }` (endRow exclusive),
  // NOT a `pagination` field. Derive page/pageSize from the range.
  const pageSize = req.range.endRow - req.range.startRow;
  const pageIndex = Math.floor(req.range.startRow / pageSize);
  const params = new URLSearchParams({
    page: String(pageIndex),
    pageSize: String(pageSize),
  });
  if (req.sort?.length) {
    params.set("sortBy", req.sort.map((s) => `${s.colId}:${s.direction}`).join(","));
  }
  if (req.filter) {
    // Conditions live inside explicit groups; preserve both combination levels for compound filters.
    for (const [field, model] of Object.entries(req.filter)) {
      const value = model.groups[0]?.conditions[0]?.value;
      if (value !== undefined) params.set(`f_${field}`, String(value));
    }
  }
  const r = await fetch(`/api/users?${params}`);
  const data = await r.json();
  return { rows: data.items, totalRows: data.total };
};

const dataSource = computed(() => createServerDataSource<User>(fetchUsers));
</script>
```

Use `computed` (or `shallowRef` initialized once) so the data source identity is stable. Recreating it on every render destroys grid state.

## Custom renderers

Vue renderers can be defined in **two** styles. Both are valid; pick whichever is more natural for the renderer.

### As a render function

```vue
<script setup lang="ts">
import { h } from "vue";
import {
  GpGrid,
  type ColumnDefinition,
  type CellRendererParams,
  type VueCellRenderer,
} from "@gp-grid/vue";

const cellRenderers: Record<string, VueCellRenderer> = {
  currency: (params) =>
    h(
      "span",
      { style: { color: "#047857", fontWeight: 600 } },
      `$${(params.value as number).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
    ),
  bold: (params) => h("strong", String(params.value ?? "")),
};

const columns: ColumnDefinition[] = [
  { field: "salary", cellDataType: "number", width: 120, cellRenderer: "currency" },
  { field: "name",   cellDataType: "text",   width: 150, cellRenderer: "bold" },
];
</script>

<template>
  <GpGrid
    :columns="columns"
    :row-data="rows"
    :row-height="36"
    :cell-renderers="cellRenderers"
  />
</template>
```

### As a Vue component (.vue SFC)

`@gp-grid/vue`'s `ColumnDefinition` widens the renderer fields to **also** accept Vue components directly. The component receives the renderer params as props. This is the cleanest pattern for non-trivial renderers.

```vue
<!-- StatusBadge.vue -->
<script setup lang="ts">
import type { CellRendererParams } from "@gp-grid/vue";

const props = defineProps<{
  value: CellRendererParams["value"];
  rowData: CellRendererParams["rowData"];
  column: CellRendererParams["column"];
  rowIndex: CellRendererParams["rowIndex"];
  colIndex: CellRendererParams["colIndex"];
  isActive: CellRendererParams["isActive"];
  isSelected: CellRendererParams["isSelected"];
  isEditing: CellRendererParams["isEditing"];
}>();

const tone = computed(() => {
  switch (props.value) {
    case "active":   return "#16a34a";
    case "inactive": return "#dc2626";
    default:         return "#6b7280";
  }
});
</script>

<template>
  <span :style="{ color: tone, fontWeight: 600 }">{{ value }}</span>
</template>
```

```vue
<!-- Parent.vue -->
<script setup lang="ts">
import StatusBadge from "./StatusBadge.vue";
import type { ColumnDefinition } from "@gp-grid/vue";

const columns: ColumnDefinition[] = [
  // Pass the imported component directly. No registry needed.
  { field: "status", cellDataType: "text", width: 120, cellRenderer: StatusBadge },
];
</script>
```

Use this pattern any time you need template syntax, scoped styles, lifecycle, or composables inside a renderer. See `playgrounds/vite-vue/src/renderers/*` for working examples (`Currency.vue`, `StatusBadge.vue`, `Bold.vue`, `Tags.vue`, `AgeBucket.vue`).

### Edit renderers

`EditRendererParams` extends `CellRendererParams` with `initialValue`, `onValueChange`, `onCommit`, `onCancel`.

Render-function form:

```ts
const editRenderers: Record<string, VueEditRenderer> = {
  prioritySelect: (params) =>
    h(
      "select",
      {
        autofocus: true,
        value: params.initialValue as string,
        onChange: (e: Event) => params.onValueChange((e.target as HTMLSelectElement).value),
        onBlur: () => params.onCommit(),
        onKeydown: (e: KeyboardEvent) => {
          if (e.key === "Enter") params.onCommit();
          if (e.key === "Escape") params.onCancel();
        },
      },
      [
        h("option", { value: "low" }, "Low"),
        h("option", { value: "medium" }, "Medium"),
        h("option", { value: "high" }, "High"),
      ],
    ),
};
```

SFC form: define a component that receives `EditRendererParams` as props and emits via `params.onValueChange` / `params.onCommit` / `params.onCancel`. Useful for editors that need template syntax or refs (e.g., focus management with `ref` + `onMounted`).

### Header renderers

`VueHeaderRenderer = (params: VueHeaderRendererParams) => VNode | string | null` or a Vue component taking the params as props. `VueHeaderRendererParams` exposes `column`, `columnId`, `colIndex`, `sortDirection`, `sortIndex`, `sortable`, `filterable`, `hasFilter`, `pinned`, `onSort(direction, addToExisting)`, `onFilterClick()`, `onPinChange(pinned)` and `controls`.

A custom header replaces the whole cell content, so the built-in controls only appear where the renderer places them: `controls.label()`, `controls.pin(options?)`, `controls.sort()` and `controls.filter(options?)`, each returning a `VNode` or `null` (`sort` / `filter` when the column is not sortable / filterable). `pin({ icon })` and `filter({ icon })` swap the icon and keep the button, its accessible name and its state.

```ts
// Annotate the params: `VueHeaderRenderer` also accepts components, so they are not inferred.
const headerRenderer = ({ controls }: VueHeaderRendererParams) =>
  h(Fragment, [controls.filter(), controls.label(), controls.sort()]);
```

In a component template each control works as a component: `<component :is="controls.sort" />`. Declare `controls: HeaderControls<VNode | null>` in the props and set `inheritAttrs: false` when the template has several roots.

A column group's `headerRenderer` is a `VueGroupHeaderRenderer` (render function or component, inline or a key of the same `header-renderers` registry) and receives `ColumnGroupHeaderParams` (`group`, `groupId`, `band`, `region`, `leafCount`, `columnIds`). The global `header-renderer` does not apply to groups.

### Filter renderers

Replace the filter popup content with `{ content, clear }` (`VueFilterRenderer`). `content` and a custom `clear` are render functions or components; a component receives the params as props.

```vue
<!-- SearchFilter.vue -->
<script setup lang="ts">
import { ref } from "vue";
import type { ColumnFilterModel, GridLabels } from "@gp-grid/vue";

const props = defineProps<{
  apply: (filter: ColumnFilterModel | null) => void;
  close: () => void;
  currentFilter?: ColumnFilterModel;
  labels: GridLabels;
}>();

const condition = props.currentFilter?.groups[0]?.conditions[0];
const text = ref(condition?.type === "text" ? condition.value ?? "" : "");

const applySearch = (): void => props.apply(text.value.trim() === "" ? null : {
  groups: [{ conditions: [{ type: "text", operator: "contains", value: text.value }], combination: "and" }],
  combination: "and",
});
</script>

<template>
  <div class="gp-grid-filter-content">
    <input v-model="text" class="gp-grid-filter-search" :placeholder="labels.searchPlaceholder" @keydown.enter="applySearch" />
    <div class="gp-grid-filter-buttons">
      <button type="button" @click="close">Cancel</button>
      <button type="button" class="gp-grid-filter-btn-apply" @click="applySearch">{{ labels.apply }}</button>
    </div>
  </div>
</template>
```

```ts
import SearchFilter from "./SearchFilter.vue";
const columns = [{ field: "bio", cellDataType: "text", width: 260, filterRenderer: { content: SearchFilter, clear: "default" } }];
// …or by key: :filter-renderers="{ search: { content: SearchFilter, clear: 'default' } }" with filterRenderer: "search"
```

A custom clear control gets `FilterClearParams` (`clear()`, `hasFilter`, `labels`); `clear: null` renders none. Types: `VueFilterRenderer`, `VueFilterContentRenderer`, `VueFilterClearRenderer`.

## Listening to changes

```vue
<template>
  <GpGrid
    :columns="columns"
    :data-source="dataSource"
    :row-height="36"
    :get-row-id="(row) => row.id"
    :on-cell-value-changed="(e) => console.log(e.columnId, e.oldValue, '→', e.newValue)"
    :on-row-drag-end="(e) => console.log('row', e.rowId, e.fromViewIndex, '→', e.toViewIndex)"
    :on-column-resized="(e) => persist(e.columnId, e.width)"
    :on-column-moved="(e) => persistOrder(e.columnId, e.fromViewIndex, e.toViewIndex)"
  />
</template>
```

`getRowId` is required when `onCellValueChanged` is set. `onRowDragEnd` / `onColumnResized` / `onColumnMoved` deliver object payloads (`{ rowId, fromViewIndex, toViewIndex }`, `{ columnId, width, viewIndex }`, `{ columnId, fromViewIndex, toViewIndex }`), not positional arguments.

## Localization and text wrapping

Override any user-visible string with the `labels` prop (`GridLabelOverrides`); unspecified labels keep their English defaults:

```vue
<script setup lang="ts">
import { GpGrid, type GridLabelOverrides } from "@gp-grid/vue";

const labels: GridLabelOverrides = {
  filterTitle: "Filtra: {column}", // {column} is replaced with the header name
  and: "E",
  apply: "Applica",
  emptyState: "Nessun dato",
};
</script>

<template>
  <GpGrid :columns="columns" :row-data="rows" :row-height="36" :labels="labels" />
</template>
```

`GridLabelOverrides` covers the whole filter popup plus the grid chrome (empty state, error prefix). Its nested `operators` object is partial too, so `operators: { contains: "Contiene" }` changes only that dropdown label.

Long text: by default a cell truncates with an ellipsis and shows the full value in a native tooltip. Add `wrapText: true` to a column to wrap onto new lines instead (clipped to the fixed row height):

```ts
const columns: ColumnDefinition[] = [
  { field: "bio", cellDataType: "text", width: 300, wrapText: true },
];
```

## Programmatic API

The component exposes its `core` via `defineExpose`. Bind a template ref:

```vue
<script setup lang="ts">
import { ref, type ShallowRef } from "vue";
import { GpGrid, GridCore } from "@gp-grid/vue";

const gridRef = ref<{ core: ShallowRef<GridCore | null> } | null>(null);

const sortByName = () => {
  gridRef.value?.core.value?.sortFilter.setSort("name", "asc", false);
};
</script>

<template>
  <GpGrid ref="gridRef" :columns="columns" :data-source="dataSource" :row-height="36" />
  <button @click="sortByName">Sort by name</button>
</template>
```

`core` is a `ShallowRef<GridCore | null>` (it's null before mount and after unmount), so unwrap with `.value`. Methods are listed in `SKILL.md` ("Programmatic API").

## Highlighting

```vue
<script setup lang="ts">
import { computed } from "vue";
import { GpGrid, type HighlightingOptions } from "@gp-grid/vue";

const highlighting = computed<HighlightingOptions>(() => ({
  computeRowClasses: (ctx) => (ctx.isHovered ? ["row-highlight"] : []),
  computeColumnClasses: (ctx) => (ctx.isHovered ? ["col-highlight"] : []),
}));
</script>

<template>
  <GpGrid
    :columns="columns"
    :data-source="dataSource"
    :row-height="36"
    :highlighting="highlighting"
  />
</template>

<style>
/* MUST be unscoped. Tint cells so pinned containers remain opaque. */
.gp-grid-row.row-highlight .gp-grid-cell { background-color: rgba(59, 130, 246, 0.2) !important; }
.col-highlight { background-color: rgba(16, 185, 129, 0.2) !important; }
</style>
```

Both callbacks together = Excel-style crosshair. The `<style>` tag with the highlight classes **must not** be `scoped`.

## Reactive `dataSource` and `rowData` swaps

The wrapper watches both props. If either changes, it calls `core.setDataSource(newDs)` internally — sort, filter, scroll, and selection are preserved. Just keep references stable (or change them intentionally).

Replacing `columns` never recreates the core either: it reconciles by column id (`colId ?? field`), so sort, filter, scroll and each surviving column's user state (width, order, visibility) survive. A new array reference is not a reset. To drive that state yourself, pass `:column-state` (`ColumnStateUpdate[]`); the wrapper calls `core.columns.setState` whenever it changes:

```vue
<GpGrid
  :columns="columns"
  :data-source="dataSource"
  :column-state="[{ columnId: 'age', hidden: true }, { columnId: 'name', order: 0 }]"
  :row-height="36"
/>
```

## Pinning columns

`pinned: "start"` / `"end"` on a definition pins it against that edge; the
controlled `:column-state` form is `{ columnId, pinned: 'start' | 'end' | null }`.
At runtime use the exposed core: `gridRef.value?.core?.columns.setPinned(id, pin)`
(the exposed `core` is a `ShallowRef`). `:on-column-pinned="({ columnId, pinned }) => ..."`
fires for that call, the header toggle and a cross-region header drag.

A pin that does not fit the viewport renders in the scrolling center until it
is admitted, so persist the request but read the effective `region` from
`core.columns.getState()`. `:column-overscan` (default `240` px) is how far past
each clip edge center columns stay mounted; an open editor keeps its column
mounted regardless. The default header action uses `:icons` (`pin`) and cycles through
physical left, physical right and unpinned; override `pinLeftColumn`,
`pinRightColumn` and `unpinColumn` in `:labels` for its accessible names. See
[docs/features/column-pinning.md](../../../../docs/features/column-pinning.md).

## Frozen rows

`:freeze-rows="{ count: 3 }"` keeps the first displayed rows below the header
while the rest scroll (defaults `maxCount 100`, `minSuffixHeight 64`).
`:on-frozen-rows-changed="(state) => ..."` receives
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

Rows are `row-height` px tall unless you set a height by row identity through the
exposed core (no remount), or the user resizes or fits a row (next section):

```ts
const coreOf = () => (gridRef.value as unknown as { core?: GridCore<unknown> } | null)?.core;
coreOf()?.rowHeights.set([{ rowId: 2, height: 96 }]);
coreOf()?.rowHeights.reset([2]);          // or reset() for all of them
coreOf()?.rowHeights.getOverrides();
```

`height` must be finite and `> 0`; `set` is all or nothing (a bad entry throws a
`RangeError` naming the row and applies nothing). With `getRowId` a height
follows its row through sort, filter, refresh and paging, and an ID whose page
has not loaded waits for its row; without it, an integer `rowId` addresses a view
index and is dropped at the next data revision. Applying a height anchors the row
at the clip top and corrects the scroll in the same batch. Rows render from
`slot.height`, so `useGpGrid` consumers that build their own row markup must size
the box from it rather than from the configured `row-height`. See
[docs/features/row-heights.md](../../../../docs/features/row-heights.md).

## Row resize and auto-fit

```vue
<GpGrid
  ref="gridRef"
  :columns="columns"
  :row-data="rows"
  :row-height="32"
  :get-row-id="(row) => row.id"
  :row-resize="true"
  :auto-fit="{ maxColumnWidth: 400 }"
  :on-row-resized="({ rowId, height }) => saveHeight(rowId, height)"
/>
```

```ts
// Fit the mounted cells once. Call it after the render that follows a column
// change — in the same task it returns "stale" and applies nothing.
requestAnimationFrame(() => coreOf()?.columns.fit());
coreOf()?.rowHeights.fit([2, 3]);
coreOf()?.columns.setState([{ columnId: "name", width: null }]); // drop a width
```

A double-click on a row or column edge fits it; Alt+Enter / Alt+Shift+Enter do
the same for the active cell. The handles are pointer-only. `useGpGrid` takes
`rowResize`, `autoFit` and `onRowResized` as well. See
[docs/features/auto-fit.md](../../../../docs/features/auto-fit.md).

## Column groups

```vue
<script setup lang="ts">
import type { ColumnGroupChild } from "@gp-grid/vue";

const columnGroups: ColumnGroupChild[] = [
  "id",
  { groupId: "person", headerName: "Person", children: [
    { groupId: "basics", headerName: "Basics", children: ["name", "age"] },
    "city",
  ] },
];
</script>

<template>
  <GpGrid
    :columns="columns"
    :column-groups="columnGroups"
    :header-band-heights="[40]"
    :on-column-schema-rejected="(error) => (schemaError = error.message)"
  />
</template>
```

Every column is referenced once, ungrouped ones at the root. `column-groups` and
`header-band-heights` apply at runtime. A rejected hierarchy leaves the previous
one on screen; the prop is re-applied with every later `columns` change, so put
a valid one back. See
[docs/features/column-groups.md](../../../../docs/features/column-groups.md).

## Row grouping

```vue
<script setup lang="ts">
import { h, ref } from "vue";
import {
  GpGrid,
  createRowGrouping,
  type GridCore,
  type VueCellRenderer,
  type VueGroupLabelRenderer,
} from "@gp-grid/vue";

// Created once, outside reactive state: a new object regroups.
const grouping = createRowGrouping({
  dimensions: [{ field: "country" }, { field: "city" }],
  measures: [
    { field: "amount", aggregate: "sum" },
    { field: "score", aggregate: "avg" },
  ],
  grandTotal: "top",
});

const groupLabel: VueGroupLabelRenderer = ({ row, label }) =>
  row.kind === "total" ? h("strong", label) : label;

// `rowData` is undefined on a group or total row: branch on `rowKind`.
const amountCell: VueCellRenderer = ({ value, rowKind }) =>
  rowKind === "group" || rowKind === "total" ? h("strong", String(value)) : String(value ?? "");

const grid = ref<{ core: GridCore | null } | null>(null);
const expandAll = () => grid.value?.core?.rowGroups.setExpanded(null, true);
</script>

<template>
  <button @click="expandAll">Expand all</button>
  <GpGrid
    ref="grid"
    :columns="columns"
    :row-data="sales"
    :row-height="32"
    :get-row-id="(row) => row.id"
    :row-grouping="grouping"
    group-label-column="country"
    :group-label-renderer="groupLabel"
    :cell-renderers="{ amount: amountCell }"
    :on-row-group-toggled="({ rowId, expanded }) => console.log(rowId, expanded)"
    :on-row-grouping-rejected="({ reason, field }) => console.warn(reason, field)"
  />
</template>
```

Group rows are rows of cells: the label column shows the expander and the label,
and each aggregate renders under the column named by its measure's `field`. A
group cell with no aggregate renders empty and calls no renderer.
`:row-grouping` is reactive (`null` = flat). The grouping needs every row
resident (`row-data`, a client source or `useGridData`); a server source is
rejected with `partial-source`.

`useGpGrid` takes `rowGrouping`, `onRowGroupToggled` and `onRowGroupingRejected`
and returns `handleGroupTogglePointerDown(rowIndex, event)`, which a custom grid
binds to its expander's `pointerdown`; `renderGroupLabel(params, renderer?)`
renders the label. See
[docs/features/row-grouping.md](../../../../docs/features/row-grouping.md).

## Server grouping

```vue
<script setup lang="ts">
import { onUnmounted } from "vue";
import { GpGrid, createServerGroupingSource } from "@gp-grid/vue";
import { salesService } from "./sales-service"; // a ServerGroupingService<Sale>

// Created once in setup, outside reactive state: one source per grid.
const source = createServerGroupingSource(salesService, {
  dimensions: [{ field: "country" }, { field: "city" }],
  measures: [
    { field: "amount", aggregate: "sum" },
    { field: "score", aggregate: "avg" },
  ],
  getRowId: (row) => row.id,
  grandTotal: "top",
});
// GpGrid never destroys a source passed as `data-source`.
onUnmounted(() => source.destroy());
</script>

<template>
  <!-- No :row-grouping: it would be rejected as hierarchical-source. -->
  <GpGrid
    :columns="columns"
    :data-source="source"
    :row-height="32"
    group-label-column="country"
  />
</template>
```

The service implements `fetchChildren` and `fetchLeaves` (see the SKILL.md
"Server grouping" section for the contract and what a transport must encode).
Rows not loaded yet render as `.gp-grid-row--loading`; a group whose page
failed collapses with `row.error` and retries when expanded again. The source is
read-only unless created with `writable: true`. `grid.value?.core?.rowGroups`
and `:on-row-group-toggled` work as for local grouping. See
[docs/features/server-grouping.md](../../../../docs/features/server-grouping.md).

## Pivot

```vue
<script setup lang="ts">
import { onUnmounted, shallowRef } from "vue";
import { GpGrid, PIVOT_LABEL_COLUMN_ID, buildPivotSchema, createPivotSource, type PivotConfig } from "@gp-grid/vue";

const config: PivotConfig = {
  rows: [{ field: "region" }, { field: "city" }],
  pivots: [{ field: "year" }, { field: "quarter" }],
  measures: [{ field: "amount", aggregate: "sum" }],
  rowTotals: true,
  grandTotal: "top",
};
// Created once in setup: one source per grid.
const source = createPivotSource(inner, config);
// shallowRef: a schema can hold thousands of columns.
const schema = shallowRef(source.getSchema() ?? buildPivotSchema([], config));
const stop = source.subscribeSchema((next) => (schema.value = next));
onUnmounted(() => {
  stop();
  source.destroy();
});
</script>

<template>
  <GpGrid
    :columns="schema.columns"
    :column-groups="schema.columnGroups"
    :data-source="source"
    :row-height="32"
    :group-label-column="PIVOT_LABEL_COLUMN_ID"
  />
</template>
```

The source is read-only, keeps expansion by id across queries and does not
watch its inner source: call `grid.value?.core?.refresh()` after changing the records. A
childless terminal row shows no expander and ignores toggles. Rejections, the
precomputed path (`buildPivotSchema` plus your own `HierarchicalRowAccess`)
and the ids are in the SKILL.md "Pivot" section. See
[docs/features/pivot.md](../../../../docs/features/pivot.md).

## Writes, undo and redo

```vue
<GpGrid
  :columns="columns"
  :data-source="source"
  :row-height="32"
  :get-row-id="(row) => row.id"
  :history="{ maxEntries: 100 }"
  :on-write-committed="onWriteCommitted"
/>
<!-- the exposed core.history.undo() / redo(); Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z -->
```

`onWriteCommitted` fires once per editor commit, paste, fill or
`cells.setValue` with `changes` (`rowId`, `columnId`, `field`, `oldValue`,
`newValue`) and `skipped` (`row`, `col`, `field`, `reason`); `history` is
creation-only; both need `getRowId`. The `useGpGrid` composable takes the same
two options. See the SKILL.md "Writes, undo and redo" section and [docs/features/writes-and-history.md](../../../../docs/features/writes-and-history.md).

## All `<GpGrid>` props (cheatsheet)

| Prop (kebab in template) | Type | Default |
|---|---|---|
| `:columns` | `ColumnDefinition[]` | required |
| `:column-state` | `ColumnStateUpdate[]` | — |
| `:column-overscan` | `number` | `240` |
| `:freeze-rows` | `FreezeRowsOptions` | `{ count: 0 }` |
| `:data-source` | `DataSource<TData>` | — |
| `:row-data` | `TData[]` | — |
| `:row-height` | `number` | required |
| `:header-height` | `number` | `rowHeight` |
| `:header-band-heights` | `readonly number[]` | — |
| `:column-groups` | `ColumnGroupChild[]` | — |
| `:column-group-limits` | `ColumnGroupLimits` | `64` / `100,000` / `100,000` (creation-only) |
| `:row-resize` | `boolean` | `false` |
| `:auto-fit` | `AutoFitOptions` | `600` / `rowHeight` / `10 × rowHeight` (creation-only) |
| `:overscan` | `number` | `3` |
| `:row-loading` | `RowLoadingOptions` | — |
| `:sorting-enabled` | `boolean` | `true` |
| `:dark-mode` | `boolean` | `false` |
| `:wheel-dampening` | `number` | `0.1` |
| `:cell-renderers` | `Record<string, VueCellRenderer>` | `{}` |
| `:edit-renderers` | `Record<string, VueEditRenderer>` | `{}` |
| `:header-renderers` | `Record<string, VueHeaderRenderer>` | `{}` |
| `:filter-renderers` | `Record<string, VueFilterRenderer>` | `{}` |
| `:cell-renderer` | `VueCellRenderer` | — |
| `:edit-renderer` | `VueEditRenderer` | — |
| `:header-renderer` | `VueHeaderRenderer` | — |
| `:filter-renderer` | `VueFilterRenderer` (global fallback) | — |
| `:icons` | `Partial<GridIcons>` (`pin`, `filter`, `sortAscending`, `sortDescending`) | built-in SVGs |
| `:pin-icon` | `GridIcon` (deprecated, use `:icons`) | — |
| `:initial-width` / `:initial-height` | `number` | — |
| `:highlighting` | `HighlightingOptions<TData>` | — |
| `:labels` | `GridLabelOverrides` | English defaults |
| `:get-row-id` | `(row: TData) => RowId` | — |
| `:on-cell-value-changed` | `(e: CellValueChangedEvent<TData>) => void` | — |
| `:on-write-rejected` | `(e: CellWriteRejectedEvent) => void` | — |
| `:loading-component` | `Component<{ isLoading: boolean }>` | spinner |
| `:row-drag-entire-row` | `boolean` | `false` |
| `:on-row-drag-end` | `(e: RowDragEndEvent) => void` | — |
| `:on-column-resized` | `(e: ColumnResizedEvent) => void` | — |
| `:on-column-moved` | `(e: ColumnMovedEvent) => void` | — |
| `:on-column-pinned` | `(e: ColumnPinnedEvent) => void` | — |
| `:on-frozen-rows-changed` | `(s: FrozenRowsState) => void` | — |
| `:on-row-resized` | `(e: RowResizedEvent) => void` | — |
| `:on-column-schema-rejected` | `(e: ColumnSchemaError) => void` | — |
| `:row-grouping` | `RowGrouping \| null` | — |
| `group-label-column` | `string` | first displayed column |
| `:group-label-renderer` | `VueGroupLabelRenderer` | — |
| `:on-row-group-toggled` | `(e: RowGroupToggledEvent) => void` | — |
| `:on-row-grouping-rejected` | `(r: RowGroupingRejection) => void` | — |

## Vue-specific gotchas

- **Vue 3.5+ required**: the header ids use `useId`, so `@gp-grid/vue` peers on `vue@^3.5.0`.

- **Highlight CSS in `<style scoped>`**: won't apply. Move it to an unscoped block or a global stylesheet.
- **Server-data ds without `computed` / stable ref**: every render recreates the data source and resets the grid. Wrap in `computed` or initialize once with `shallowRef`.
- **`ref="gridRef"` typing**: the exposed `core` is a `ShallowRef<GridCore | null>` — unwrap with `.value`. Use `ShallowRef` to avoid deep reactivity over the core (which would be expensive).
- **SSR / Nuxt**: pass `:initial-width` / `:initial-height` so the server render isn't 0×0. `ResizeObserver` is gated by a `typeof` check.
- **Renderer-as-component prop typing**: `ColumnDefinition` from `@gp-grid/vue` widens the renderer fields to accept Components directly. If you import `ColumnDefinition` from `@gp-grid/core`, you'll lose this — use the one from `@gp-grid/vue`.
- **`renderToken` from `useGpGrid`**: a number that increments once per applied core batch. Cells are child components, so a non-reactive core read (or a columnar row's `rowData`) would otherwise never re-render; the cell reads `renderToken` to stay in sync. It is library-internal — do not use it as a change signal in application code.

## Working playground

A complete working example (1.5M rows, SFC-based renderers, mutations via `useGridData`, highlighting, dark mode, row drag) lives at `playgrounds/vite-vue/src/App.vue`. Renderers in `playgrounds/vite-vue/src/renderers/`. Read it whenever you need a real end-to-end pattern.
