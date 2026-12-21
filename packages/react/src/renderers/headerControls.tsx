// packages/react/src/renderers/headerControls.tsx

import React from "react";
import {
  DEFAULT_ICON_VIEW_BOX,
  headerFilterLabel,
  nextHeaderPin,
  nextHeaderPinLabel,
} from "@gp-grid/core";
import type {
  GridIcon,
  GridIcons,
  GridLabels,
  HeaderControls,
  HeaderRendererParams,
} from "@gp-grid/core";

export interface HeaderControlsEnv {
  rtl: boolean;
  labels: GridLabels;
  icons: GridIcons;
  /** Whether this column's filter popup is open. */
  filterOpen: boolean;
}

const svgIcon = (icon: GridIcon, width: number, height: number, className?: string): React.ReactNode => (
  <svg
    aria-hidden="true"
    className={className}
    width={width}
    height={height}
    viewBox={icon.viewBox ?? DEFAULT_ICON_VIEW_BOX}
  >
    <path d={icon.path} fill="currentColor" />
  </svg>
);

const controlIcon = (custom: React.ReactNode, fallback: GridIcon): React.ReactNode => (
  <span className="gp-grid-header-control-icon" aria-hidden="true">
    {custom ?? svgIcon(fallback, 16, 16)}
  </span>
);

/** A press on a control must neither start a column move nor take focus from the grid. */
const guardPointerDown = (event: React.PointerEvent): void => {
  event.stopPropagation();
  event.preventDefault();
};

const activeClass = (base: string, active: boolean): string => (active ? `${base} active` : base);

/** The built-in controls of one header, bound to its params. */
export const createHeaderControls = (
  params: HeaderRendererParams,
  env: HeaderControlsEnv,
): HeaderControls<React.ReactNode> => ({
  label: () => (
    <span className="gp-grid-header-text">
      {params.column.headerName ?? params.column.field}
    </span>
  ),

  pin: (options) => {
    const name = nextHeaderPinLabel(params.pinned, env.rtl, env.labels);
    return (
      <button
        type="button"
        tabIndex={-1}
        className={activeClass("gp-grid-pin-button", params.pinned !== null)}
        aria-label={name}
        aria-pressed={params.pinned !== null}
        title={name}
        onPointerDown={guardPointerDown}
        onClick={(event) => {
          event.stopPropagation();
          params.onPinChange(nextHeaderPin(params.pinned, env.rtl));
        }}
      >
        {controlIcon(options?.icon, env.icons.pin)}
      </button>
    );
  },

  sort: () => {
    if (params.sortable === false) return null;
    const { sortDirection, sortIndex } = params;
    return (
      <span className="gp-grid-sort-arrows">
        <span className="gp-grid-sort-arrows-stack">
          {svgIcon(env.icons.sortAscending, 8, 6, activeClass("gp-grid-sort-arrow-up", sortDirection === "asc"))}
          {svgIcon(env.icons.sortDescending, 8, 6, activeClass("gp-grid-sort-arrow-down", sortDirection === "desc"))}
        </span>
        {sortIndex !== undefined && sortIndex > 0 && (
          <span className="gp-grid-sort-index" aria-hidden="true">{sortIndex}</span>
        )}
      </span>
    );
  },

  filter: (options) => {
    if (params.filterable === false) return null;
    return (
      <button
        type="button"
        tabIndex={-1}
        className={activeClass("gp-grid-filter-icon", params.hasFilter)}
        aria-label={headerFilterLabel(params.hasFilter, env.labels)}
        aria-haspopup="dialog"
        aria-expanded={env.filterOpen}
        onPointerDown={guardPointerDown}
        onClick={(event) => {
          event.stopPropagation();
          params.onFilterClick();
        }}
      >
        {controlIcon(options?.icon, env.icons.filter)}
      </button>
    );
  },
});
