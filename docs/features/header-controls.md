# Header controls

The default header is made of four built-in controls: the pin toggle, the
label, the sort indicator and the filter button. A custom header renderer
receives the same controls and places the ones it wants; a control it does not
use is not rendered.

| Control | Renders | Applies when |
|---|---|---|
| `label` | `headerName ?? field` in `.gp-grid-header-text` | always |
| `pin` | `<button class="gp-grid-pin-button">` cycling left, right, unpinned | always |
| `sort` | the stacked arrows and the multi-sort index | the column is sortable and `sortingEnabled` is on |
| `filter` | `<button class="gp-grid-filter-icon">` opening the filter popup | the column is filterable |

`sort` and `filter` return nothing when they do not apply. Sorting on a header
click, moving and resizing live on the `columnheader` around the renderer, so
they work whatever the renderer draws.

## React

`ReactHeaderRendererParams` is `HeaderRendererParams` plus `controls`. Import
`ColumnDefinition` from `@gp-grid/react` so an inline `headerRenderer` is typed
with it.

```tsx
import type { ReactHeaderRenderer } from "@gp-grid/react";

// Filter first, an extra icon, no pin button.
const headerRenderer: ReactHeaderRenderer = ({ controls, column }) => (
  <>
    {controls.filter()}
    <TypeIcon type={column.cellDataType} />
    {controls.label()}
    {controls.sort()}
  </>
);
```

## Vue

`VueHeaderRendererParams` adds `controls`, whose members return a `VNode` or
`null`. In a render function call them directly; in a component template each
one is usable as a component.

```ts
import { h, Fragment } from "vue";
import type { VueHeaderRendererParams } from "@gp-grid/vue";

const headerRenderer = ({ controls }: VueHeaderRendererParams) =>
  h(Fragment, [controls.filter(), controls.label(), controls.sort()]);
```

```vue
<script setup lang="ts">
import type { VNode } from "vue";
import type { HeaderControls } from "@gp-grid/vue";

defineOptions({ inheritAttrs: false });
defineProps<{ controls: HeaderControls<VNode | null> }>();
</script>

<template>
  <component :is="controls.filter" />
  <component :is="controls.label" />
  <component :is="controls.sort" />
</template>
```

## Angular

A template cannot call a function that returns a node, so the controls are
standalone components taking the template's params: `GridHeaderLabelComponent`,
`GridHeaderPinComponent`, `GridHeaderSortComponent` and
`GridHeaderFilterComponent`. They read the labels, icons and direction from the
grid they are rendered in.

```html
<ng-template #header let-params>
  <gp-grid-header-filter [params]="params" />
  <gp-grid-header-label [params]="params" />
  <gp-grid-header-sort [params]="params" />
</ng-template>
```

A custom template owns the whole cell content: the grid does not append the
sort arrows and the filter icon after it, so a template that wants them adds
`<gp-grid-header-sort>` and `<gp-grid-header-filter>`. `params.onFilterClick()`
opens the popup for a hand-built button.

## Icons

`icons` re-themes every header, default or custom, with SVG path data rendered
in `currentColor`:

```ts
const icons = {
  filter: { path: "M3 5h18l-7 8v6l-4 2v-8z" },
  sortAscending: { path: "M4 0L8 6H0Z", viewBox: "0 0 8 6" },
};
```

| Key | Default box | Rendered at |
|---|---|---|
| `pin` | `0 0 24 24` | 16 x 16 |
| `filter` | `0 0 24 24` | 16 x 16 |
| `sortAscending`, `sortDescending` | `0 0 8 6` | 8 x 6 |

Pass it as `icons={icons}` in React, `:icons="icons"` in Vue or
`[icons]="icons"` in Angular. `pinIcon` is deprecated in favour of `icons.pin`,
which wins when both are set.

When path data is not enough, `pin` and `filter` take an `icon` of their own.
The control keeps its button, name, state and pointer handling, and wraps the
icon in an `aria-hidden` element. The renderer picks the icon from its params:

```tsx
({ controls, hasFilter }) => controls.filter({ icon: <Funnel filled={hasFilter} /> })
```

```ts
({ controls, hasFilter }: VueHeaderRendererParams) =>
  controls.filter({ icon: h(Funnel, { filled: hasFilter }) })
```

```html
<gp-grid-header-filter [params]="params">
  <my-funnel [filled]="params.hasFilter" />
</gp-grid-header-filter>
```

`sort` takes no icon: it is not interactive, and `sortDirection` and
`sortIndex` are in the params for a renderer that draws its own indicator.

## Accessibility

- The primary sort column's `columnheader` carries `aria-sort`. A secondary
  sort column is described through `aria-describedby` with
  `labels.sortPriorityAscending` or `labels.sortPriorityDescending`
  (token `{priority}`). Both hold with a custom renderer.
- The filter control is a button named `labels.filterColumn`, or
  `labels.filterColumnActive` while the column has a filter, with
  `aria-haspopup="dialog"` and `aria-expanded`. The popup is a `dialog` named
  by `labels.filterTitle`.
- The pin toggle is named after its next action and carries `aria-pressed`.
- The controls have `tabindex="-1"`, so the grid stays a single tab stop. The
  [shortcuts](#keyboard) below do the same from the active cell.
- The multi-sort index and every icon are `aria-hidden`.

## Keyboard

The shortcuts act on the active cell's column, with the default header or a
custom one:

| Key | Action |
|---|---|
| Alt+O | Cycle the sort: ascending, descending, cleared |
| Alt+Shift+O | The same, added to the multi-sort like Shift+click |
| Alt+L | Open the filter popup and move the focus into it |
| Alt+P | Cycle the pin: left, right, unpinned. The active cell follows its column |

They match the physical key (`event.code`), because Option changes the typed
character on macOS. A column that is not sortable or filterable leaves its key
to the browser. When the popup closes, a focus inside it goes back to the grid.

A core-only adapter fills `KeyEventData.code` and, when `KeyboardResult` carries
`openFilterCol`, opens that column's popup: `openHeaderFilterFromKey` waits for
the header to mount and focuses the popup, `openHeaderFilter` opens it, and
`returnFocusFromFilter` runs before it closes.

## Announcements

Sort, filter and pin changes are read out through the grid's polite live region,
whether they come from a pointer, a key, a custom control or the API. A sort or
a filter is announced once its data has loaded, and a call that changes nothing
is silent. Restoring columns with `columns.setState` is not announced.

Every message is a label under `labels.announcements`:

| Label | Default |
|---|---|
| `sortedAscending`, `sortedDescending` | `{column} sorted ascending` / `descending` |
| `sortedAscendingPriority`, `sortedDescendingPriority` | `{column} sorted ascending, priority {priority}` / `descending` |
| `sortRemoved` | `{column} removed from the sort` |
| `sortCleared` | `Sort cleared` |
| `filterApplied`, `filterCleared` | `Filter applied to {column}`, `Filter cleared from {column}` |
| `pinnedLeft`, `pinnedRight`, `unpinned` | `{column} pinned left` / `pinned right` / `unpinned` |

Left and right are physical: a custom `MeasurementHost` reports the direction
through its optional `isRtl()`.

## Styling

The controls keep their classes wherever they are placed:
`.gp-grid-pin-button`, `.gp-grid-header-text`, `.gp-grid-sort-arrows`,
`.gp-grid-filter-icon`, and `.gp-grid-header-control-icon` around a control's
icon. The default header groups sort and filter in `.gp-grid-header-icons`,
which pushes them to the inline end; a custom header can reuse it.
