// packages/core/src/header-controls.ts
// Logic shared by the wrappers' header controls and `columnheader` state, so
// the three of them expose the same names, cycle and ARIA.

import { formatLabel } from "./i18n";
import type { GridLabels } from "./i18n";
import type { ColumnPin, SortDirection } from "./types";

/** The pin that sits on the physical left. */
export const inlineStartPin = (rtl: boolean): ColumnPin => (rtl ? "end" : "start");

/** Pin the toggle moves to: unpinned, physical left, physical right, unpinned. */
export const nextHeaderPin = (pinned: ColumnPin | null, rtl: boolean): ColumnPin | null => {
  const left = inlineStartPin(rtl);
  if (pinned === null) return left;
  if (pinned === left) return rtl ? "start" : "end";
  return null;
};

/** Accessible name of the pin toggle: the action its next press performs. */
export const nextHeaderPinLabel = (
  pinned: ColumnPin | null,
  rtl: boolean,
  labels: GridLabels,
): string => {
  if (pinned === null) return labels.pinLeftColumn;
  if (pinned === inlineStartPin(rtl)) return labels.pinRightColumn;
  return labels.unpinColumn;
};

/** Accessible name of the filter control. */
export const headerFilterLabel = (hasFilter: boolean, labels: GridLabels): string =>
  hasFilter ? labels.filterColumnActive : labels.filterColumn;

export interface HeaderSortState {
  sortDirection?: SortDirection;
  sortIndex?: number;
}

export interface HeaderSortA11y {
  /** `aria-sort` of the primary sort column; ARIA allows it on one header only. */
  ariaSort: "ascending" | "descending" | undefined;
  /** Direction and priority of a secondary sort column, for `aria-describedby`. */
  description: string | undefined;
}

const NO_SORT: HeaderSortA11y = { ariaSort: undefined, description: undefined };

export const resolveHeaderSortA11y = (
  header: HeaderSortState | undefined,
  labels: GridLabels,
): HeaderSortA11y => {
  const direction = header?.sortDirection;
  const priority = header?.sortIndex ?? 1;
  if (direction === undefined) return NO_SORT;
  if (priority <= 1) {
    return { ariaSort: direction === "asc" ? "ascending" : "descending", description: undefined };
  }
  const template = direction === "asc" ? labels.sortPriorityAscending : labels.sortPriorityDescending;
  return { ariaSort: undefined, description: formatLabel(template, { priority }) };
};

/** Id of a header's hidden sort description, derived from the header's id. */
export const headerSortDescriptionId = (headerId: string): string => `${headerId}-sort`;

/** Space-separated id list for `aria-describedby`, or `undefined` when empty. */
export const joinIdRefs = (...ids: ReadonlyArray<string | null | undefined>): string | undefined => {
  const present = ids.filter((id) => id !== undefined && id !== null && id !== "");
  return present.length > 0 ? present.join(" ") : undefined;
};
