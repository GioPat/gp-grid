// packages/core/src/adapter/header-filter.ts
// Opening a header's filter popup, by pointer or by keyboard, and moving the
// focus into it and back.

import type { GridCore } from "../grid-core";
import type { ColumnDefinition } from "../types";

const POPUP_SELECTOR = ".gp-grid-filter-popup";
const FOCUSABLE_SELECTOR =
  'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Frames a scrolled-away header or a new popup gets to mount. */
const MOUNT_FRAMES = 20;

const needsDistinctValues = ({ cellDataType }: ColumnDefinition): boolean =>
  cellDataType === "text" || cellDataType === "boolean" || cellDataType === "object";

const findHeaderCell = (root: HTMLElement, colIndex: number): HTMLElement | null =>
  root.querySelector<HTMLElement>(`.gp-grid-header-cell[data-col-index="${colIndex}"]`);

/** Runs `use` with what `find` returns, now or on the first frame it exists. */
const whenMounted = <T>(find: () => T | null, use: (found: T) => void, frames = MOUNT_FRAMES): void => {
  const found = find();
  if (found !== null) {
    use(found);
    return;
  }
  if (frames > 0) requestAnimationFrame(() => whenMounted(find, use, frames - 1));
};

/** A popup is hidden until it is positioned, and a hidden control takes no focus. */
const findVisibleControl = (root: HTMLElement): HTMLElement | null => {
  const popup = root.querySelector<HTMLElement>(POPUP_SELECTOR);
  if (popup === null || getComputedStyle(popup).visibility === "hidden") return null;
  if (popup.contains(document.activeElement)) return document.activeElement as HTMLElement;
  return popup.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
};

/** Opens (or toggles) the filter popup of a mounted header. */
export const openHeaderFilter = <TData>(
  core: GridCore<TData> | null,
  root: HTMLElement | null,
  colIndex: number,
): void => {
  const column = core?.columns.get()[colIndex];
  const headerCell = root === null ? null : findHeaderCell(root, colIndex);
  if (core === null || column === undefined || headerCell === null) return;
  const { top, left, width, height } = headerCell.getBoundingClientRect();
  core.sortFilter.openFilterPopup(colIndex, { top, left, width, height }, needsDistinctValues(column));
};

/**
 * Opens a filter popup for a key press: waits for the header the grid just
 * scrolled to, then moves the focus to the popup's first control.
 */
export const openHeaderFilterFromKey = (
  root: HTMLElement | null,
  colIndex: number,
  open: (headerCell: HTMLElement) => void,
): void => {
  if (root === null) return;
  whenMounted(
    () => findHeaderCell(root, colIndex),
    (headerCell) => {
      open(headerCell);
      whenMounted(() => findVisibleControl(root), (control) => control.focus({ preventScroll: true }));
    },
  );
};

/** Call before a popup closes: a focus inside it goes back to the grid. */
export const returnFocusFromFilter = (root: HTMLElement | null): void => {
  const popup = root?.querySelector(POPUP_SELECTOR);
  if (popup?.contains(document.activeElement)) root?.focus({ preventScroll: true });
};
