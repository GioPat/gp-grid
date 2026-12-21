// packages/vue/src/renderers/headerControls.ts

import { h, type VNode } from "vue";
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

const svgIcon = (icon: GridIcon, width: number, height: number, className?: string): VNode =>
  h(
    "svg",
    {
      "aria-hidden": "true",
      class: className,
      width: String(width),
      height: String(height),
      viewBox: icon.viewBox ?? DEFAULT_ICON_VIEW_BOX,
    },
    [h("path", { d: icon.path, fill: "currentColor" })],
  );

const controlIcon = (custom: VNode | null | undefined, fallback: GridIcon): VNode =>
  h(
    "span",
    { class: "gp-grid-header-control-icon", "aria-hidden": "true" },
    [custom ?? svgIcon(fallback, 16, 16)],
  );

/** A press on a control must neither start a column move nor take focus from the grid. */
const guardPointerDown = (event: PointerEvent): void => {
  event.stopPropagation();
  event.preventDefault();
};

const activeClass = (base: string, active: boolean): string => (active ? `${base} active` : base);

/** The built-in controls of one header, bound to its params. */
export const createHeaderControls = (
  params: HeaderRendererParams,
  env: HeaderControlsEnv,
): HeaderControls<VNode | null> => ({
  label: () =>
    h("span", { class: "gp-grid-header-text" }, params.column.headerName ?? params.column.field),

  pin: (options) => {
    const name = nextHeaderPinLabel(params.pinned, env.rtl, env.labels);
    return h(
      "button",
      {
        type: "button",
        tabindex: -1,
        class: activeClass("gp-grid-pin-button", params.pinned !== null),
        "aria-label": name,
        "aria-pressed": params.pinned !== null,
        title: name,
        onPointerdown: guardPointerDown,
        onClick: (event: MouseEvent) => {
          event.stopPropagation();
          params.onPinChange(nextHeaderPin(params.pinned, env.rtl));
        },
      },
      [controlIcon(options?.icon, env.icons.pin)],
    );
  },

  sort: () => {
    if (params.sortable === false) return null;
    const { sortDirection, sortIndex } = params;
    const children: VNode[] = [
      h("span", { class: "gp-grid-sort-arrows-stack" }, [
        svgIcon(env.icons.sortAscending, 8, 6, activeClass("gp-grid-sort-arrow-up", sortDirection === "asc")),
        svgIcon(env.icons.sortDescending, 8, 6, activeClass("gp-grid-sort-arrow-down", sortDirection === "desc")),
      ]),
    ];
    if (sortIndex !== undefined && sortIndex > 0) {
      children.push(h("span", { class: "gp-grid-sort-index", "aria-hidden": "true" }, String(sortIndex)));
    }
    return h("span", { class: "gp-grid-sort-arrows" }, children);
  },

  filter: (options) => {
    if (params.filterable === false) return null;
    return h(
      "button",
      {
        type: "button",
        tabindex: -1,
        class: activeClass("gp-grid-filter-icon", params.hasFilter),
        "aria-label": headerFilterLabel(params.hasFilter, env.labels),
        "aria-haspopup": "dialog",
        "aria-expanded": env.filterOpen,
        onPointerdown: guardPointerDown,
        onClick: (event: MouseEvent) => {
          event.stopPropagation();
          params.onFilterClick();
        },
      },
      [controlIcon(options?.icon, env.icons.filter)],
    );
  },
});
