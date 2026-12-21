// packages/vue/src/renderers/headerRenderer.ts

import { h, Fragment, type VNode } from "vue";
import type {
  GridCore,
  GridIcons,
  ColumnDefinition,
  ColumnGroupDefinition,
  ColumnGroupHeaderParams,
  HeaderFragment,
  ResolvedColumn,
  SortDirection,
  HeaderRendererParams,
  GridLabels,
} from "@gp-grid/core";
import type {
  VueGroupHeaderRenderer,
  VueHeaderRenderer,
  VueHeaderRendererParams,
  VueHeaderRendererRegistry,
} from "../types";
import { createHeaderControls } from "./headerControls";
import { invokeRenderer } from "./utils";

const needsDistinctValues = (column: ColumnDefinition): boolean => {
  const dataType = column.cellDataType;
  return (
    dataType === "text" ||
    dataType === "boolean" ||
    dataType === "object"
  );
};

export interface RenderHeaderOptions {
  column: ColumnDefinition;
  colIndex: number;
  sortDirection?: SortDirection;
  sortIndex?: number;
  sortable: boolean;
  filterable: boolean;
  hasFilter: boolean;
  /** Whether this column's filter popup is open. */
  filterOpen: boolean;
  rtl: boolean;
  labels: GridLabels;
  icons: GridIcons;
  core: GridCore | null;
  container: HTMLDivElement | null;
  headerRenderers: VueHeaderRendererRegistry;
  globalHeaderRenderer?: VueHeaderRenderer;
}

const openFilterPopup = (options: RenderHeaderOptions): void => {
  const { column, colIndex, core, container } = options;
  const headerCell = container?.querySelector<HTMLElement>(`[data-col-index="${colIndex}"]`);
  if (headerCell === null || headerCell === undefined) return;
  const { top, left, width, height } = headerCell.getBoundingClientRect();
  core?.sortFilter.openFilterPopup(
    colIndex,
    { top, left, width, height },
    needsDistinctValues(column),
  );
};

const headerParams = (options: RenderHeaderOptions): VueHeaderRendererParams => {
  const { column, sortable, filterable, core } = options;
  const columnId = column.colId ?? column.field;
  const params: HeaderRendererParams = {
    column,
    columnId,
    colIndex: options.colIndex,
    sortDirection: options.sortDirection,
    sortIndex: options.sortIndex,
    sortable,
    filterable,
    hasFilter: options.hasFilter,
    pinned: column.pinned ?? null,
    onSort: (direction, addToExisting) => {
      if (sortable) void core?.sortFilter.setSort(columnId, direction, addToExisting);
    },
    onPinChange: (pinned) => {
      core?.columns.setPinned(columnId, pinned);
    },
    onFilterClick: () => {
      if (filterable) openFilterPopup(options);
    },
  };
  return { ...params, controls: createHeaderControls(params, options) };
};

const resolveRenderer = (
  column: ColumnDefinition,
  headerRenderers: VueHeaderRendererRegistry,
  globalHeaderRenderer: VueHeaderRenderer | undefined,
): VueHeaderRenderer | undefined => {
  const { headerRenderer } = column;
  if (headerRenderer === undefined || headerRenderer === null) return globalHeaderRenderer;
  if (typeof headerRenderer === "string") {
    return (headerRenderers[headerRenderer] as VueHeaderRenderer | undefined) ?? globalHeaderRenderer;
  }
  return headerRenderer as VueHeaderRenderer;
};

const renderDefaultHeader = (params: VueHeaderRendererParams): VNode => {
  const { controls } = params;
  const children = [controls.pin(), controls.label()];
  if (params.sortable || params.filterable) {
    children.push(h("span", { class: "gp-grid-header-icons" }, [controls.sort(), controls.filter()]));
  }
  return h(Fragment, children);
};

/** Header content: the column's renderer, the global one, or the default built from the controls. */
export function renderHeader(
  options: RenderHeaderOptions,
): VNode {
  const params = headerParams(options);
  const renderer = resolveRenderer(options.column, options.headerRenderers, options.globalHeaderRenderer);
  return renderer === undefined ? renderDefaultHeader(params) : invokeRenderer(renderer, params);
}

export interface RenderGroupHeaderOptions {
  fragment: HeaderFragment;
  /** The definition: from the core, or from the `columnGroups` prop before the core exists. */
  group: ColumnGroupDefinition | undefined;
  /** `ColumnLayoutSnapshot.columns`, which the fragment's leaves index. */
  layoutColumns: readonly ResolvedColumn[];
  headerRenderers: VueHeaderRendererRegistry;
}

const resolveGroupRenderer = (
  group: ColumnGroupDefinition,
  headerRenderers: VueHeaderRendererRegistry,
): VueGroupHeaderRenderer | undefined => {
  const { headerRenderer } = group;
  if (typeof headerRenderer === "function") {
    return (params) => headerRenderer(params) as VNode | string | null;
  }
  if (headerRenderer === undefined) return undefined;
  return headerRenderers[headerRenderer] as VueGroupHeaderRenderer | undefined;
};

const groupHeaderParams = (
  fragment: HeaderFragment,
  group: ColumnGroupDefinition,
  layoutColumns: readonly ResolvedColumn[],
): ColumnGroupHeaderParams => ({
  group,
  groupId: fragment.groupId,
  band: fragment.band,
  region: fragment.region,
  leafCount: fragment.leafCount,
  columnIds: layoutColumns
    .slice(fragment.firstDisplayIndex, fragment.firstDisplayIndex + fragment.leafCount)
    .map((column) => column.columnId),
});

/**
 * Render a group fragment through the group's renderer, resolved like a
 * column's, or as its `headerName ?? groupId` text.
 */
export function renderGroupHeader(options: RenderGroupHeaderOptions): VNode {
  const { fragment, group, layoutColumns, headerRenderers } = options;
  const renderer = group && resolveGroupRenderer(group, headerRenderers);
  if (group && renderer) {
    return invokeRenderer(renderer, groupHeaderParams(fragment, group, layoutColumns));
  }
  return h("span", { class: "gp-grid-header-text" }, group?.headerName ?? fragment.groupId);
}
