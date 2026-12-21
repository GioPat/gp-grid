# Integrating gp-grid in an Angular app

This file is the Angular-specific reference. Cross-framework concepts (column shape, data source choice, features, programmatic API, gotchas) live in `SKILL.md` — read that first if you haven't.

## Install

```bash
pnpm add @gp-grid/angular       # or npm install / yarn add / bun add
```

Peer requirements: `@angular/common` and `@angular/core` `>= 18.0.0` (signals + standalone components are required).

Import the stylesheet **once**. Either in a global stylesheet:

```css
/* src/styles.css */
@import "@gp-grid/angular/dist/styles.css";
```

…or list it in `angular.json` under `architect.build.options.styles`:

```json
"styles": [
  "src/styles.css",
  "node_modules/@gp-grid/angular/dist/styles.css"
]
```

## Minimal grid

```ts
import { Component } from "@angular/core";
import { GpGridComponent } from "@gp-grid/angular";
import type { AngularColumnDefinition } from "@gp-grid/angular";

interface Person {
  id: number;
  name: string;
  age: number;
}

@Component({
  selector: "app-people-grid",
  standalone: true,
  imports: [GpGridComponent],
  template: `
    <div style="width: 100%; height: 400px">
      <gp-grid
        [columns]="columns"
        [rows]="rows"
        [rowHeight]="36"
      />
    </div>
  `,
})
export class PeopleGridComponent {
  protected readonly rows: Person[] = [
    { id: 1, name: "Alice", age: 30 },
    { id: 2, name: "Bob",   age: 25 },
  ];

  protected readonly columns: AngularColumnDefinition[] = [
    { field: "id",   cellDataType: "number", headerName: "ID",   width: 80 },
    { field: "name", cellDataType: "text",   headerName: "Name", width: 200 },
    { field: "age",  cellDataType: "number", headerName: "Age",  width: 100 },
  ];
}
```

`GpGridComponent` is a **standalone** component — import it directly in your component's `imports` array (no `NgModule` needed). The `<gp-grid>` selector exists. The host element must be wrapped in (or be) something with explicit dimensions.

`AngularColumnDefinition` extends the core's `ColumnDefinition` to also accept `TemplateRef` for renderers — see "Custom renderers" below. For columns without custom renderers, the two are interchangeable.

## Mutable data — `createGridData` (simplest)

For one-off use within a component:

```ts
import { Component } from "@angular/core";
import { GpGridComponent, createGridData } from "@gp-grid/angular";
import type { AngularColumnDefinition } from "@gp-grid/angular";

@Component({
  selector: "app-people-grid",
  standalone: true,
  imports: [GpGridComponent],
  template: `
    <div style="width: 100%; height: 400px">
      <gp-grid
        [columns]="columns"
        [dataSource]="grid.dataSource"
        [rowHeight]="36"
      />
    </div>
    <button (click)="grid.addRows([{ id: 99, name: 'Carol', age: 28 }])">Add</button>
    <button (click)="grid.updateRow(1, { age: 31 })">Bump Alice</button>
  `,
})
export class PeopleGridComponent {
  protected readonly grid = createGridData<Person>(
    [
      { id: 1, name: "Alice", age: 30 },
      { id: 2, name: "Bob",   age: 25 },
    ],
    { getRowId: (row) => row.id },
  );

  protected readonly columns: AngularColumnDefinition[] = [/* ... */];
}
```

`createGridData` returns `{ dataSource, updateRow, addRows, removeRows, updateCell, clear, getRowById, getTotalRowCount, flushTransactions }`. `getRowId` is required for any mutation.

## Mutable data — `provideGridData` + `injectGridData` (DI-friendly)

For lifecycle-managed cleanup, testability, or sharing the same data source across nested components, use Angular DI:

```ts
import { Component } from "@angular/core";
import {
  GpGridComponent,
  provideGridData,
  injectGridData,
} from "@gp-grid/angular";
import type { AngularColumnDefinition } from "@gp-grid/angular";

@Component({
  selector: "app-people-grid",
  standalone: true,
  imports: [GpGridComponent],
  providers: [
    provideGridData<Person>({
      getRowId: (row) => row.id,
      initialData: [
        { id: 1, name: "Alice", age: 30 },
        { id: 2, name: "Bob",   age: 25 },
      ],
    }),
  ],
  template: `
    <div style="width: 100%; height: 400px">
      <gp-grid
        [columns]="columns"
        [dataSource]="grid.dataSource"
        [rowHeight]="36"
      />
    </div>
    <button (click)="grid.addRows([{ id: 99, name: 'Carol', age: 28 }])">Add</button>
  `,
})
export class PeopleGridComponent {
  protected readonly grid = injectGridData<Person>();
  protected readonly columns: AngularColumnDefinition[] = [/* ... */];
}
```

Register `provideGridData` on the **consuming component** (not in a parent injector or `bootstrapApplication`) so each component instance gets its own data source. The service implements `OnDestroy` and clears the data source automatically.

## Server data — `createServerDataSource`

```ts
import { Component, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import {
  GpGridComponent,
  createServerDataSource,
  type DataSourceRequest,
  type DataSourceResponse,
} from "@gp-grid/angular";
import type { AngularColumnDefinition } from "@gp-grid/angular";
import { firstValueFrom } from "rxjs";

interface User { id: number; name: string; email: string }

@Component({
  selector: "app-users-grid",
  standalone: true,
  imports: [GpGridComponent],
  template: `
    <div style="width: 100%; height: 600px">
      <gp-grid
        [columns]="columns"
        [dataSource]="dataSource"
        [rowHeight]="36"
      />
    </div>
  `,
})
export class UsersGridComponent {
  private readonly http = inject(HttpClient);

  protected readonly dataSource = createServerDataSource<User>(async (req: DataSourceRequest) => {
    // DataSourceRequest exposes `range: { startRow, endRow }` (endRow exclusive),
    // NOT a `pagination` field. Derive page/pageSize from the range.
    const pageSize = req.range.endRow - req.range.startRow;
    const pageIndex = Math.floor(req.range.startRow / pageSize);
    let params: Record<string, string> = {
      page: String(pageIndex),
      pageSize: String(pageSize),
    };
    if (req.sort?.length) {
      params["sortBy"] = req.sort.map((s) => `${s.colId}:${s.direction}`).join(",");
    }
    if (req.filter) {
      // Conditions live inside explicit groups; preserve both combination levels for compound filters.
      for (const [field, model] of Object.entries(req.filter)) {
        const value = model.groups[0]?.conditions[0]?.value;
        if (value !== undefined) params[`f_${field}`] = String(value);
      }
    }
    const data = await firstValueFrom(
      this.http.get<{ items: User[]; total: number }>("/api/users", { params }),
    );
    return { rows: data.items, totalRows: data.total };
  });

  protected readonly columns: AngularColumnDefinition[] = [/* ... */];
}
```

Initialize once as a class field (or in the constructor / `ngOnInit`) so the data source identity is stable across change detection cycles.

**Tune the page cache via the `[rowLoading]` input on `<gp-grid>`, NOT as a second arg to `createServerDataSource`.** `createServerDataSource(queryFn, options?)` only accepts `{ loadMode? }`; cache config is a grid-level concern:

```ts
protected readonly rowLoading: RowLoadingOptions = {
  cache: { eviction: "balanced", pageSize: 100, prefetchPages: 1, maxPages: 20 },
};
```

```html
<gp-grid [columns]="columns" [dataSource]="dataSource" [rowLoading]="rowLoading" [rowHeight]="36" />
```

Import `RowLoadingOptions` from `@gp-grid/angular`.

## Custom renderers — `TemplateRef`

Angular renderers are `TemplateRef`s declared in the same component template. The grid passes the renderer params as the implicit context, accessed via `let-params` or destructuring:

```ts
import {
  Component,
  ViewChild,
  AfterViewInit,
  ChangeDetectorRef,
  inject,
} from "@angular/core";
import {
  GpGridComponent,
  GridHeaderFilterComponent,
  GridHeaderSortComponent,
} from "@gp-grid/angular";
import type {
  AngularColumnDefinition,
  CellRendererTemplate,
  HeaderRendererTemplate,
  EditRendererTemplate,
  EditRendererParams,
} from "@gp-grid/angular";

@Component({
  selector: "app-people-grid",
  standalone: true,
  imports: [GpGridComponent, GridHeaderFilterComponent, GridHeaderSortComponent],
  template: `
    <ng-template #ageBadge let-params>
      <span [class]="ageTone(params.value)" style="padding: 2px 8px; border-radius: 12px">
        {{ params.value }}
      </span>
    </ng-template>

    <!-- A custom header owns the whole cell: place the built-in controls it should keep. -->
    <ng-template #cityHeader let-params>
      <strong>🏙 {{ params.column.headerName }}</strong>
      <gp-grid-header-sort [params]="params" />
      <gp-grid-header-filter [params]="params" />
    </ng-template>

    <ng-template #cityEditor let-params>
      <select
        autofocus
        [value]="params.initialValue"
        (change)="onCityEditChange($event, params)"
        (keydown)="onCityEditKeyDown($event, params)"
      >
        @for (city of cityOptions; track city) {
          <option [value]="city">{{ city }}</option>
        }
      </select>
    </ng-template>

    <div style="width: 100%; height: 400px">
      <gp-grid [columns]="columns" [dataSource]="grid.dataSource" [rowHeight]="36" />
    </div>
  `,
})
export class PeopleGridComponent implements AfterViewInit {
  @ViewChild("ageBadge",   { static: true }) ageBadge!: CellRendererTemplate;
  @ViewChild("cityHeader", { static: true }) cityHeader!: HeaderRendererTemplate;
  @ViewChild("cityEditor", { static: true }) cityEditor!: EditRendererTemplate;

  protected readonly cityOptions = ["New York", "London", "Paris", "Tokyo"];
  protected readonly grid = createGridData<Person>(/* ... */);

  protected columns: AngularColumnDefinition[] = [];

  private readonly cdr = inject(ChangeDetectorRef);

  ngAfterViewInit(): void {
    // Build columns AFTER ViewChild templates resolve, then run CD once.
    this.columns = [
      { field: "id",   cellDataType: "number", headerName: "ID",   width: 80 },
      { field: "name", cellDataType: "text",   headerName: "Name", width: 200, editable: true },
      {
        field: "age",
        cellDataType: "number",
        headerName: "Age",
        width: 100,
        cellRenderer: this.ageBadge,
      },
      {
        field: "city",
        cellDataType: "text",
        headerName: "City",
        width: 150,
        editable: true,
        headerRenderer: this.cityHeader,
        editRenderer: this.cityEditor,
      },
    ];
    this.cdr.detectChanges();
  }

  protected ageTone(value: number): string {
    if (value < 30) return "young";
    if (value < 50) return "mid";
    return "senior";
  }

  protected onCityEditChange(event: Event, params: EditRendererParams): void {
    const value = (event.target as HTMLSelectElement).value;
    params.onValueChange(value);
    params.onCommit();
  }

  protected onCityEditKeyDown(event: KeyboardEvent, params: EditRendererParams): void {
    event.stopPropagation(); // don't let the grid hijack arrow keys mid-edit
    if (event.key === "Escape") params.onCancel();
    else if (event.key === "Enter") params.onCommit();
  }
}
```

Important details:

- **Templates are resolved at `AfterViewInit`** with `{ static: true }`. Build the columns array there, then call `cdr.detectChanges()` to push the new columns into the grid input. Building columns in the constructor or class fields gives `undefined` template refs.
- **`let-params`** receives the full renderer params object. Use property access in the template (`params.value`, `params.rowData`, `params.column`, `params.columnId`, etc.); `params.columnId` is the normalized `colId ?? field` and `params.rowId` is present when the row has a stable id.
- **Header templates own the whole header cell.** The built-in controls are standalone components that take the template's params: `<gp-grid-header-label>`, `<gp-grid-header-pin>`, `<gp-grid-header-sort>` and `<gp-grid-header-filter>` (`GridHeaderLabelComponent`, `GridHeaderPinComponent`, `GridHeaderSortComponent`, `GridHeaderFilterComponent`). One that is not placed is not rendered; content projected into the pin or filter component replaces its icon. `params.onFilterClick()`, `params.onSort(direction, addToExisting)` and `params.onPinChange(pinned)` drive fully custom controls.
- **For edit renderers**, call `event.stopPropagation()` in `keydown` so the grid's keyboard handler doesn't intercept arrow keys / Enter while the user types in the editor.
- **Column TemplateRef changes**: if you reassign `this.columns` later, run `cdr.detectChanges()` (or use signals — see below) so Angular pushes the new array into the `[columns]` input. Reassignment reconciles by column id (`colId ?? field`) without recreating the core — sort, filter, scroll and each surviving column's user state survive, and a new array reference is never a reset. To control that state yourself, bind `[columnState]` (`ColumnStateUpdate[]`); the component applies it through `core.columns.setState` whenever it changes.

`AngularColumnDefinition` accepts three forms for each renderer:

- `string` — registry key (paired with `[cellRenderers]="{ key: tpl }"` input)
- `TemplateRef<{ $implicit: CellRendererParams }>` — direct reference (most common)
- `(params: CellRendererParams) => unknown` — render function

The TemplateRef form is by far the most idiomatic in Angular.

### Filter renderers

`filterRenderer` is different: it is an `AngularFilterRenderer = { content, clear }` object (or a key of `[filterRenderers]`), not a single template. `content` is a `FilterContentTemplate` whose context is `FilterRendererParams`; `clear` is required: `'default'` (the grid's Clear button), a `FilterClearTemplate` (context `FilterClearParams`: `clear()`, `hasFilter`, `labels`) or `null`. Only templates render; a function definition is ignored like a function header renderer.

```ts
@Component({
  selector: "app-search-filter",
  standalone: true,
  template: `
    <div class="gp-grid-filter-content">
      <input #search class="gp-grid-filter-search" [placeholder]="params().labels.searchPlaceholder"
        (keydown.enter)="apply(search.value)" />
      <div class="gp-grid-filter-buttons">
        <button type="button" (click)="params().close()">Cancel</button>
        <button type="button" class="gp-grid-filter-btn-apply" (click)="apply(search.value)">{{ params().labels.apply }}</button>
      </div>
    </div>
  `,
})
export class SearchFilterComponent {
  params = input.required<FilterRendererParams>();

  protected apply(value: string): void {
    this.params().apply(value.trim() === "" ? null : {
      groups: [{ conditions: [{ type: "text", operator: "contains", value }], combination: "and" }],
      combination: "and",
    });
  }
}

// In the grid's host component (imports: [GpGridComponent, SearchFilterComponent]):
//   <ng-template #searchFilter let-params><app-search-filter [params]="params" /></ng-template>
@ViewChild("searchFilter", { static: true }) searchFilter!: FilterContentTemplate;
// in ngAfterViewInit:
{ field: "bio", cellDataType: "text", width: 260, filterRenderer: { content: this.searchFilter, clear: "default" } }
```

The content view is recreated per column, so state inside it resets when the popup moves. Escape and click-outside close the popup as with the built-in content.

## Signals-friendly columns (alternative)

If you prefer signals over `cdr.detectChanges()`, drive `columns` from a `signal` that you set in `AfterViewInit`:

```ts
columns = signal<AngularColumnDefinition[]>([]);

ngAfterViewInit(): void {
  this.columns.set([
    { field: "id", cellDataType: "number", headerName: "ID", width: 80 },
    { field: "age", cellDataType: "number", headerName: "Age", width: 100, cellRenderer: this.ageBadge },
    /* ... */
  ]);
}
```

Template: `<gp-grid [columns]="columns()" ... />`. The `<gp-grid>` inputs are signal-based, so this composes naturally.

## Listening to changes

The component exposes `(onRowDragEnd)`, `(onCellValueChanged)`, `(onWriteRejected)`, `(onWriteCommitted)`, `(onColumnResized)`, `(onRowResized)`, `(onColumnMoved)`, `(onColumnPinned)`, `(onFrozenRowsChanged)`, `(onColumnSchemaRejected)` outputs:

```html
<gp-grid
  [columns]="columns"
  [dataSource]="grid.dataSource"
  [rowHeight]="36"
  [getRowId]="getRowId"
  [columnOverscan]="240"
  [freezeRows]="freezeRows"
  (onCellValueChanged)="onCellValueChanged($event)"
  (onWriteRejected)="onWriteRejected($event)"
  (onWriteCommitted)="onWriteCommitted($event)"
  (onRowDragEnd)="onRowDragEnd($event)"
  (onColumnResized)="onColumnResized($event)"
  (onColumnMoved)="onColumnMoved($event)"
  (onColumnPinned)="onColumnPinned($event)"
  (onFrozenRowsChanged)="onFrozenRowsChanged($event)"
/>
```

Output payloads:

- `onCellValueChanged: CellValueChangedEvent<TData>` — full event from core
- `onWriteRejected: CellWriteRejectedEvent` — a read-only source refused a write; `operation` names the entry point
- `onWriteCommitted: WriteCommittedEvent` — once per write command (edit, paste, fill, `cells.setValue`, undo, redo): `operation`, `changes` by record id, `skipped` with reasons; needs `[getRowId]`
- `onRowDragEnd: { rowId: RowId; fromViewIndex: number; toViewIndex: number }`
- `onColumnResized: { columnId: string; width: number; viewIndex: number }`
- `onColumnMoved: { columnId: string; fromViewIndex: number; toViewIndex: number }`
- `onColumnPinned: { columnId: string; pinned: "start" | "end" | null }` — fired by `columns.setPinned`, the header toggle or a cross-region drag
- `onFrozenRowsChanged: FrozenRowsState` — `{ requestedCount, effectiveCount, limit }`; not fired for the initial resolution

`pinned: "start"` / `"end"` on a definition pins it against that edge; the
controlled `[columnState]` form is `{ columnId, pinned }`. At runtime call
`this.grid.core?.columns.setPinned(id, pin)`. A pin that does not fit the
viewport renders in the scrolling center until it is admitted, so persist the
request but read the effective `region` from `columns.getState()`.
`[columnOverscan]` (default `240` px) is how far past each clip edge center
columns stay mounted; an open editor keeps its column mounted regardless. The
default pin action cycles through physical left, physical right and unpinned;
its labels are `pinLeftColumn`, `pinRightColumn` and `unpinColumn`. See
[docs/features/column-pinning.md](../../../../docs/features/column-pinning.md).

Frozen rows: `[freezeRows]="{ count: 3 }"` keeps the first displayed rows below
the header (defaults `maxCount 100`, `minSuffixHeight 64`). `count` is a request
— `this.grid.core?.frozenRows.get()` answers
`{ requestedCount, effectiveCount, limit }` where `limit` is
`"maxCount" | "viewport" | "cache" | null`. A changed input is applied at
runtime through `core.frozenRows.set`, so the component is not recreated and the
scroll position is corrected to keep the visible suffix anchored; a reduced
prefix is announced through `labels.frozenRowsLimited`. See
[docs/features/frozen-rows.md](../../../../docs/features/frozen-rows.md).

`getRowId` is **required** when listening to `onCellValueChanged`. Pass it as `[getRowId]` (a function reference). The component also exposes a `core` getter (`@ViewChild(GpGridComponent)`), so you can `await this.grid.core?.refresh()` after a columnar source adopts a revision.

## Localization and text wrapping

Override any user-visible string with the `labels` input (`GridLabelOverrides`); unspecified labels keep their English defaults:

```ts
import { GpGridComponent } from "@gp-grid/angular";
import type { GridLabelOverrides } from "@gp-grid/angular";

protected readonly labels: GridLabelOverrides = {
  filterTitle: "Filtra: {column}", // {column} is replaced with the header name
  and: "E",
  apply: "Applica",
  emptyState: "Nessun dato",
};
```

```html
<gp-grid [columns]="columns" [rows]="rows" [rowHeight]="36" [labels]="labels" />
```

`GridLabelOverrides` covers the whole filter popup plus the grid chrome (empty state, error prefix). Its nested `operators` object is partial too, so `operators: { contains: "Contiene" }` changes only that dropdown label.

Long text: by default a cell truncates with an ellipsis and shows the full value in a native tooltip. Add `wrapText: true` to a column to wrap onto new lines instead (clipped to the fixed row height):

```ts
const columns: AngularColumnDefinition[] = [
  { field: "bio", cellDataType: "text", width: 300, wrapText: true },
];
```

## Programmatic API

Get the `GridCore` through the component's public `get core()` accessor:

```ts
@ViewChild(GpGridComponent) private grid?: GpGridComponent;

this.grid?.core?.sortFilter.setSort("name", "asc");
```

For the common operations (sort, filter, edit), you'll usually drive them via `[columns]` / `[dataSource]` inputs and `output()` events instead of imperative calls.

## Row heights

Rows are `rowHeight` px tall unless you set a height by row identity through the
exposed core (no remount), or the user resizes or fits a row (next section):

```ts
this.grid?.core?.rowHeights.set([{ rowId: 2, height: 96 }]);
this.grid?.core?.rowHeights.reset([2]);   // or reset() for all of them
this.grid?.core?.rowHeights.getOverrides();
```

`height` must be finite and `> 0`; `set` is all or nothing (a bad entry throws a
`RangeError` naming the row and applies nothing). With `getRowId` a height
follows its row through sort, filter, refresh and paging, and an ID whose page
has not loaded waits for its row; without it, an integer `rowId` addresses a view
index and is dropped at the next data revision. Applying a height anchors the row
at the clip top and corrects the scroll in the same batch, so the viewport does
not jump. See [docs/features/row-heights.md](../../../../docs/features/row-heights.md).

## Row resize and auto-fit

```html
<gp-grid
  [columns]="columns"
  [dataSource]="grid.dataSource"
  [rowHeight]="32"
  [getRowId]="getRowId"
  [rowResize]="true"
  [autoFit]="{ maxColumnWidth: 400 }"
  (onRowResized)="saveHeight($event.rowId, $event.height)"
/>
```

```ts
// Fit the mounted cells once. Call it after the render that follows a column
// change — in the same task it returns "stale" and applies nothing.
requestAnimationFrame(() => this.grid?.core?.columns.fit());
this.grid?.core?.rowHeights.fit([2, 3]);
this.grid?.core?.columns.setState([{ columnId: "name", width: null }]); // drop a width
```

A double-click on a row or column edge fits it; Alt+Enter / Alt+Shift+Enter do
the same for the active cell. The handles are pointer-only. `[rowResize]` is
reactive, `[autoFit]` is read at creation. See
[docs/features/auto-fit.md](../../../../docs/features/auto-fit.md).

## Column groups

```ts
import type { AngularColumnGroupChild } from "@gp-grid/angular";

protected readonly columnGroups: AngularColumnGroupChild[] = [
  "id",
  { groupId: "person", headerName: "Person", children: [
    { groupId: "basics", headerName: "Basics", children: ["name", "age"] },
    "city",
  ] },
];
```

```html
<gp-grid
  [columns]="columns"
  [columnGroups]="columnGroups"
  [headerBandHeights]="[40]"
  (onColumnSchemaRejected)="schemaError.set($event.message)"
/>
```

Every column is referenced once, ungrouped ones at the root. `[columnGroups]` and
`[headerBandHeights]` apply at runtime. A group's `headerRenderer` is a
`TemplateRef` (`GroupHeaderRendererTemplate`, `$implicit: ColumnGroupHeaderParams`)
or a key of `[headerRenderers]`; a function renderer is ignored. A rejected
hierarchy leaves the previous one on screen; the input is re-applied with every
later `columns` change, so put a valid one back. See
[docs/features/column-groups.md](../../../../docs/features/column-groups.md).

## Row grouping

```ts
import { Component, ViewChild } from "@angular/core";
import {
  GpGridComponent,
  createRowGrouping,
  type RowGroupToggledEvent,
  type RowGroupingRejection,
} from "@gp-grid/angular";

@Component({
  standalone: true,
  imports: [GpGridComponent],
  templateUrl: "./sales.component.html",
})
export class SalesComponent {
  @ViewChild(GpGridComponent) private grid?: GpGridComponent;

  // A field, created once: a new object regroups.
  protected readonly grouping = createRowGrouping({
    dimensions: [{ field: "country" }, { field: "city" }],
    measures: [
      { field: "amount", aggregate: "sum" },
      { field: "score", aggregate: "avg" },
    ],
    grandTotal: "top",
  });

  protected expandAll(): void {
    this.grid?.core?.rowGroups.setExpanded(null, true);
  }

  protected onToggled(event: RowGroupToggledEvent): void {
    console.log(event.rowId, event.expanded);
  }

  protected onRejected(rejection: RowGroupingRejection): void {
    console.warn(rejection.reason, rejection.field);
  }
}
```

```html
<ng-template #groupLabel let-params>
  <strong>{{ params.label }}</strong>
</ng-template>

<button (click)="expandAll()">Expand all</button>
<gp-grid
  [columns]="columns"
  [rows]="sales"
  [rowHeight]="32"
  [getRowId]="getRowId"
  [rowGrouping]="grouping"
  groupLabelColumn="country"
  [groupLabelRenderer]="groupLabel"
  (onRowGroupToggled)="onToggled($event)"
  (onRowGroupingRejected)="onRejected($event)"
/>
```

Group rows are rows of cells: the label column shows the expander and the label,
and each aggregate renders under the column named by its measure's `field`.
`[groupLabelRenderer]` is a `GroupLabelRendererTemplate` whose `$implicit` is
`{ row, viewIndex, label, toggle }`. A cell template gets `rowKind` on an
aggregate cell, where `rowData` is undefined, and is not rendered for a group
cell with no aggregate. `[rowGrouping]` is reactive, but its published typing
does not accept `null`: cast to ungroup (`null as unknown as RowGrouping`). The
grouping needs every row resident (`[rows]`, a client source or
`createGridData`); a server source is rejected with `partial-source`.
`GroupToggleComponent` and `GroupLabelComponent`, the label cell's parts, are
exported. See
[docs/features/row-grouping.md](../../../../docs/features/row-grouping.md).

## Server grouping

```ts
import { Component, OnDestroy } from "@angular/core";
import { GpGridComponent, createServerGroupingSource } from "@gp-grid/angular";
import { salesService } from "./sales-service"; // a ServerGroupingService<Sale>

@Component({
  standalone: true,
  imports: [GpGridComponent],
  // No [rowGrouping]: it would be rejected as hierarchical-source.
  template: `
    <gp-grid [columns]="columns" [dataSource]="source" [rowHeight]="32" groupLabelColumn="country" />
  `,
})
export class SalesComponent implements OnDestroy {
  protected readonly columns = columns;

  // A field, created once: one source per grid.
  protected readonly source = createServerGroupingSource(salesService, {
    dimensions: [{ field: "country" }, { field: "city" }],
    measures: [
      { field: "amount", aggregate: "sum" },
      { field: "score", aggregate: "avg" },
    ],
    getRowId: (row) => row.id,
    grandTotal: "top",
  });

  // The grid never destroys a source bound to [dataSource].
  ngOnDestroy(): void {
    this.source.destroy();
  }
}
```

The service implements `fetchChildren` and `fetchLeaves` (see the SKILL.md
"Server grouping" section for the contract and what a transport must encode).
Rows not loaded yet render as `.gp-grid-row--loading`; a group whose page
failed collapses with `row.error` and retries when expanded again. The source is
read-only unless created with `writable: true`. `grid.core?.rowGroups` and
`(onRowGroupToggled)` work as for local grouping. See
[docs/features/server-grouping.md](../../../../docs/features/server-grouping.md).

## Pivot

```ts
import { Component, OnDestroy, signal } from "@angular/core";
import { GpGridComponent, PIVOT_LABEL_COLUMN_ID, buildPivotSchema, createClientDataSource, createPivotSource, type PivotConfig } from "@gp-grid/angular";

const config: PivotConfig = {
  rows: [{ field: "region" }, { field: "city" }],
  pivots: [{ field: "year" }, { field: "quarter" }],
  measures: [{ field: "amount", aggregate: "sum" }],
  rowTotals: true,
  grandTotal: "top",
};

@Component({
  standalone: true,
  imports: [GpGridComponent],
  // No [rowGrouping]: it would be rejected as hierarchical-source.
  template: `
    <gp-grid [columns]="schema().columns" [columnGroups]="schema().columnGroups" [dataSource]="source"
      [rowHeight]="32" [groupLabelColumn]="labelColumnId" />
  `,
})
export class SalesPivotComponent implements OnDestroy {
  protected readonly labelColumnId = PIVOT_LABEL_COLUMN_ID;
  // A field, created once: one source per grid.
  protected readonly source = createPivotSource(createClientDataSource(sales), config);
  protected readonly schema = signal(this.source.getSchema() ?? buildPivotSchema([], config));
  private readonly stop = this.source.subscribeSchema((next) => this.schema.set(next));

  ngOnDestroy(): void {
    this.stop();
    this.source.destroy();
  }
}
```

The source is read-only, keeps expansion by id across queries and does not
watch its inner source: call `grid.core?.refresh()` after changing the records. A
childless terminal row shows no expander and ignores toggles. Rejections, the
precomputed path (`buildPivotSchema` plus your own `HierarchicalRowAccess`)
and the ids are in the SKILL.md "Pivot" section. See
[docs/features/pivot.md](../../../../docs/features/pivot.md).

## Writes, undo and redo

```html
<gp-grid [columns]="columns" [dataSource]="source" [rowHeight]="32" [getRowId]="getRowId"
  [history]="{ maxEntries: 100 }" (onWriteCommitted)="onWriteCommitted($event)" />
```

`[history]` is creation-only and needs `[getRowId]`; the `core` getter's
`history.undo()` / `redo()` write an entry back by record id, and Ctrl+Z,
Ctrl+Y and Ctrl+Shift+Z do the same while no editor is open. See the SKILL.md
"Writes, undo and redo" section and [docs/features/writes-and-history.md](../../../../docs/features/writes-and-history.md).

## Highlighting

```ts
import type { HighlightingOptions } from "@gp-grid/angular";

protected readonly highlighting: HighlightingOptions = {
  computeRowClasses:    (ctx) => (ctx.isHovered ? ["pg-row--hover"] : []),
  computeColumnClasses: (ctx) => (ctx.isHovered ? ["pg-col--hover"] : []),
};
```

```html
<gp-grid
  [columns]="columns"
  [dataSource]="grid.dataSource"
  [rowHeight]="36"
  [highlighting]="highlighting"
/>
```

```css
/* Global stylesheet (NOT a component-scoped stylesheet) — gp-grid renders cells outside Angular's view encapsulation by default for these classes. Use ViewEncapsulation.None on the component, or move the styles to a global file. */
.gp-grid-row.pg-row--hover .gp-grid-cell { background: rgba(59, 130, 246, 0.2) !important; }
.pg-col--hover { background: rgba(16, 185, 129, 0.2) !important; }
```

## All `<gp-grid>` inputs / outputs (cheatsheet)

Inputs:

| Input | Type | Default |
|---|---|---|
| `[columns]` | `AngularColumnDefinition[]` | required |
| `[columnState]` | `ColumnStateUpdate[]` | `null` |
| `[columnOverscan]` | `number` | `240` |
| `[freezeRows]` | `FreezeRowsOptions \| undefined` | `undefined` |
| `[rows]` | `unknown[]` | `[]` |
| `[dataSource]` | `DataSource<unknown> \| null` | `null` |
| `[getRowId]` | `((row: unknown) => RowId) \| null` | `null` |
| `[rowHeight]` | `number` | `32` |
| `[headerHeight]` | `number` | `32` |
| `[headerBandHeights]` | `readonly number[]` | `undefined` |
| `[columnGroups]` | `readonly AngularColumnGroupChild[]` | `undefined` |
| `[columnGroupLimits]` | `ColumnGroupLimits` | `undefined` (64 / 100,000 / 100,000), creation-only |
| `[rowResize]` | `boolean` | `false` |
| `[autoFit]` | `AutoFitOptions` | `undefined` (600 / `rowHeight` / `10 × rowHeight`), creation-only |
| `[darkMode]` | `boolean` | `false` |
| `[cellRenderers]` | `Record<string, CellRendererTemplate>` | `{}` |
| `[headerRenderers]` | `HeaderRendererRegistry` (column and group templates) | `{}` |
| `[filterRenderers]` | `Record<string, AngularFilterRenderer>` | `{}` |
| `[editRenderers]` | `Record<string, EditRendererTemplate>` | `{}` |
| `[cellRenderer]` | `CellRendererTemplate \| null` | `null` |
| `[headerRenderer]` | `HeaderRendererTemplate \| null` | `null` |
| `[filterRenderer]` | `AngularFilterRenderer \| null` (global fallback) | `null` |
| `[icons]` | `Partial<GridIcons>` (`pin`, `filter`, `sortAscending`, `sortDescending`) | built-in SVGs |
| `[pinIcon]` | `GridIcon` (deprecated, use `[icons]`) | — |
| `[editRenderer]` | `EditRendererTemplate \| null` | `null` |
| `[highlighting]` | `HighlightingOptions \| null` | `null` |
| `[rowDragEntireRow]` | `boolean` | `false` |
| `[overscan]` | `number` | `3` |
| `[rowLoading]` | `RowLoadingOptions \| null` | `null` |
| `[sortingEnabled]` | `boolean` | `true` |
| `[wheelDampening]` | `number` | `0.1` |
| `[rowGrouping]` | `RowGrouping` | `undefined` (flat) |
| `[groupLabelColumn]` | `string` | `undefined` (first displayed column) |
| `[groupLabelRenderer]` | `GroupLabelRendererTemplate` | `null` |
| `[labels]` | `GridLabelOverrides` | English defaults |

Outputs:

| Output | Payload |
|---|---|
| `(onRowDragEnd)` | `{ rowId: RowId; fromViewIndex: number; toViewIndex: number }` |
| `(onCellValueChanged)` | `CellValueChangedEvent<unknown>` |
| `(onWriteRejected)` | `CellWriteRejectedEvent` |
| `(onWriteCommitted)` | `WriteCommittedEvent` |
| `(onColumnResized)` | `{ columnId: string; width: number; viewIndex: number }` |
| `(onColumnMoved)` | `{ columnId: string; fromViewIndex: number; toViewIndex: number }` |
| `(onColumnPinned)` | `{ columnId: string; pinned: "start" \| "end" \| null }` |
| `(onFrozenRowsChanged)` | `FrozenRowsState` — `{ requestedCount, effectiveCount, limit }` |
| `(onRowResized)` | `{ rowId: RowId; height: number; viewIndex: number }` |
| `(onColumnSchemaRejected)` | `ColumnSchemaError` — `{ code, source, id?, limit?, message }` |
| `(onRowGroupToggled)` | `{ rowId: RowId; expanded: boolean }` |
| `(onRowGroupingRejected)` | `RowGroupingRejection` — `{ reason, field? }` |

## Angular-specific gotchas

- **TemplateRef columns built in constructor / class fields** → templates are `undefined`. Build columns in `ngAfterViewInit` and call `cdr.detectChanges()` (or use a signal).
- **Edit renderer doesn't capture keys** → call `event.stopPropagation()` in the `(keydown)` handler so the grid's global key handler doesn't fire while the user types.
- **Highlight CSS in component-scoped stylesheet with default encapsulation** → won't apply to grid cells. Move to a global stylesheet or set `encapsulation: ViewEncapsulation.None` on the component.
- **`provideGridData` registered at the root injector** → all `<gp-grid>` instances share one data source. Register it on each consuming component instead.
- **SSR (Angular Universal)**: the wrapper checks `isPlatformBrowser` before touching `document` and `ResizeObserver`. Just don't try to use the imperative `core` API during SSR. The core is created in `ngOnInit`, so a server render can already contain loaded rows, including collapsed group rows (`role="treegrid"`) under row grouping.
- **Strict templates and optional inputs**: the published input typings drop `undefined` (ng-packagr builds them without `strictNullChecks`). Cast an absent `columnGroups` (`undefined as unknown as AngularColumnGroupChild[]`) and bind `[]` for no `headerBandHeights` — an empty `columnGroups` array is a hierarchy that misses every column and is rejected. `rowGrouping` and `groupLabelRenderer` drop `null` the same way: cast (`null as unknown as RowGrouping`) to ungroup.
- **OnPush change detection**: the component uses `ChangeDetectionStrategy.OnPush` and signals internally. Mutating an array passed to `[columns]` won't trigger CD — replace it (`this.columns = [...this.columns, newCol]`) or use a signal.

## Working playground

A complete working example (1.5M rows, signal-driven dark mode toggle, TemplateRef renderers, `provideGridData` / `injectGridData`, custom city editor, highlighting) lives at `playgrounds/angular/src/app/app.ts` (with template at `app.html`). Read it whenever you need a real end-to-end pattern.
