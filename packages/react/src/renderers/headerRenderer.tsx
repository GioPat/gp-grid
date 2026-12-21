// packages/react/src/renderers/headerRenderer.tsx

import React from "react";
import type {
  GridCore,
  GridIcons,
  ColumnDefinition,
  ColumnGroupDefinition,
  ColumnGroupHeaderParams,
  GridLabels,
  HeaderFragment,
  ResolvedColumn,
  SortDirection,
  HeaderRendererParams,
} from "@gp-grid/core";
import type {
  ReactGroupHeaderRenderer,
  ReactHeaderRenderer,
  ReactHeaderRendererParams,
  ReactHeaderRendererRegistry,
} from "../types";
import { createHeaderControls } from "./headerControls";

const needsDistinctValues = (column: ColumnDefinition): boolean => {
  const dataType = column.cellDataType;
  return (
    dataType === "text" ||
    dataType === "boolean" ||
    dataType === "object"
  );
};

export interface RenderHeaderOptions<TData> {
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
  /** Resolved labels and icons of the header controls. */
  labels: GridLabels;
  icons: GridIcons;
  coreRef: React.RefObject<GridCore<TData> | null>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  headerRenderers: ReactHeaderRendererRegistry;
  globalHeaderRenderer?: ReactHeaderRenderer;
}

const openFilterPopup = <TData,>(options: RenderHeaderOptions<TData>): void => {
  const { column, colIndex, coreRef, containerRef } = options;
  const headerCell = containerRef.current?.querySelector<HTMLElement>(
    `[data-col-index="${colIndex}"]`,
  );
  if (headerCell === null || headerCell === undefined) return;
  const { top, left, width, height } = headerCell.getBoundingClientRect();
  coreRef.current?.sortFilter.openFilterPopup(
    colIndex,
    { top, left, width, height },
    needsDistinctValues(column),
  );
};

const headerParams = <TData,>(options: RenderHeaderOptions<TData>): ReactHeaderRendererParams => {
  const { column, sortable, filterable, coreRef } = options;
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
      if (sortable) void coreRef.current?.sortFilter.setSort(columnId, direction, addToExisting);
    },
    onPinChange: (pinned) => {
      coreRef.current?.columns.setPinned(columnId, pinned);
    },
    onFilterClick: () => {
      if (filterable) openFilterPopup(options);
    },
  };
  return { ...params, controls: createHeaderControls(params, options) };
};

const resolveRenderer = (
  column: ColumnDefinition,
  headerRenderers: ReactHeaderRendererRegistry,
  globalHeaderRenderer: ReactHeaderRenderer | undefined,
): ReactHeaderRenderer | undefined => {
  const { headerRenderer } = column;
  if (typeof headerRenderer === "function") {
    return (params) => headerRenderer(params) as React.ReactNode;
  }
  const registered = headerRenderer === undefined
    ? undefined
    : (headerRenderers[headerRenderer] as ReactHeaderRenderer | undefined);
  return registered ?? globalHeaderRenderer;
};

const renderDefaultHeader = (params: ReactHeaderRendererParams): React.ReactNode => {
  const { controls } = params;
  return (
    <>
      {controls.pin()}
      {controls.label()}
      {(params.sortable || params.filterable) && (
        <span className="gp-grid-header-icons">
          {controls.sort()}
          {controls.filter()}
        </span>
      )}
    </>
  );
};

/** Header content: the column's renderer, the global one, or the default built from the controls. */
export function renderHeader<TData>(
  options: RenderHeaderOptions<TData>,
): React.ReactNode {
  const params = headerParams(options);
  const renderer = resolveRenderer(options.column, options.headerRenderers, options.globalHeaderRenderer);
  return renderer === undefined ? renderDefaultHeader(params) : renderer(params);
}

export interface RenderGroupHeaderOptions {
  fragment: HeaderFragment;
  /** The definition: from the core, or from the `columnGroups` prop before the core exists. */
  group: ColumnGroupDefinition | undefined;
  /** `ColumnLayoutSnapshot.columns`, which the fragment's leaves index. */
  layoutColumns: readonly ResolvedColumn[];
  headerRenderers: ReactHeaderRendererRegistry;
}

const resolveGroupRenderer = (
  group: ColumnGroupDefinition,
  headerRenderers: ReactHeaderRendererRegistry,
): ReactGroupHeaderRenderer | undefined => {
  const { headerRenderer } = group;
  if (typeof headerRenderer === "function") {
    return (params) => headerRenderer(params) as React.ReactNode;
  }
  if (headerRenderer === undefined) return undefined;
  return headerRenderers[headerRenderer] as ReactGroupHeaderRenderer | undefined;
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
export function renderGroupHeader(options: RenderGroupHeaderOptions): React.ReactNode {
  const { fragment, group, layoutColumns, headerRenderers } = options;
  const renderer = group && resolveGroupRenderer(group, headerRenderers);
  if (group && renderer) return renderer(groupHeaderParams(fragment, group, layoutColumns));
  return (
    <span className="gp-grid-header-text">{group?.headerName ?? fragment.groupId}</span>
  );
}
