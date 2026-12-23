// packages/core/src/input/header-keys.ts
// Alt+O, Alt+L and Alt+P: the header actions of the active cell's column.

import type { GridCore } from "../grid-core";
import type { ColumnPin, SortDirection } from "../types";
import type { CellPosition } from "../types/basic";
import type { KeyEventData } from "../types/input";
import { nextHeaderPin } from "../header-controls";

export type HeaderKeyAction =
  | { kind: "sort"; columnId: string; direction: SortDirection | null; addToExisting: boolean }
  | { kind: "filter"; colIndex: number }
  | { kind: "pin"; columnId: string; pinned: ColumnPin | null };

type HeaderKeyKind = HeaderKeyAction["kind"];

// By `code`, not `key`: on macOS Option+O types "ø".
const HEADER_KEYS = new Map<string, HeaderKeyKind>([
  ["KeyO", "sort"],
  ["KeyL", "filter"],
  ["KeyP", "pin"],
]);

export const cycleSortDirection = (
  current: SortDirection | null | undefined,
): SortDirection | null => {
  if (current == null) return "asc";
  if (current === "asc") return "desc";
  return null;
};

/** The header action a key asks for; Shift is only bound with the sort key. */
export const headerKeyKind = (event: KeyEventData): HeaderKeyKind | null => {
  // AltGr reports Ctrl+Alt on Windows and types a character.
  if (event.altKey !== true || event.ctrlKey || event.metaKey) return null;
  const kind = HEADER_KEYS.get(event.code ?? "") ?? null;
  return event.shiftKey && kind !== "sort" ? null : kind;
};

/** `null` means the column has no such action, and the key is left to the browser. */
export const resolveHeaderKey = <TData>(
  core: GridCore<TData>,
  kind: HeaderKeyKind,
  activeCell: CellPosition | null,
  options: { shiftKey: boolean; rtl: boolean },
): HeaderKeyAction | null => {
  const colIndex = activeCell?.col ?? -1;
  const column = core.columns.get()[colIndex];
  if (column === undefined) return null;
  const { sortFilter } = core;
  const columnId = column.colId ?? column.field;
  if (kind === "filter") {
    return sortFilter.isColumnFilterable(colIndex) ? { kind, colIndex } : null;
  }
  if (kind === "pin") {
    return { kind, columnId, pinned: nextHeaderPin(column.pinned ?? null, options.rtl) };
  }
  if (sortFilter.isColumnSortable(colIndex) === false) return null;
  const current = sortFilter.getSortModel().find((sort) => sort.colId === columnId)?.direction;
  return { kind, columnId, direction: cycleSortDirection(current), addToExisting: options.shiftKey };
};
