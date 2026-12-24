// packages/core/tests/header-keys.test.ts
// Alt+O, Alt+L and Alt+P on the active cell's column, and the messages that
// sort, filter and pin changes announce.

import { describe, it, expect, vi } from "vitest";
import { GridCore } from "../src/grid-core";
import { createClientDataSource } from "../src/data-source";
import type { ColumnDefinition, GridCoreOptions, GridInstruction } from "../src/types";
import type { KeyEventData } from "../src/types/input";

interface Row {
  id: number;
}

const columns = (): ColumnDefinition[] => [
  { field: "a", cellDataType: "text", width: 100, headerName: "Name", editable: true },
  { field: "b", cellDataType: "text", width: 100, headerName: "City" },
  { field: "locked", cellDataType: "text", width: 100, sortable: false, filterable: false, editable: true },
];

const setup = async (options: Partial<GridCoreOptions<Row>> = {}, rtl = false) => {
  const grid = new GridCore<Row>({
    columns: columns(),
    dataSource: createClientDataSource(Array.from({ length: 20 }, (_, id) => ({ id }))),
    rowHeight: 32,
    getRowId: (row) => row.id,
    measurementHost: { measureRows: () => null, measureColumns: () => null, isRtl: () => rtl },
    ...options,
  });
  await grid.initialize();
  grid.setViewport(0, 0, 1_000, 320);
  const messages: string[] = [];
  grid.onBatchInstruction((batch: GridInstruction[]) => {
    for (const instruction of batch) {
      if (instruction.type === "SET_ANNOUNCEMENT" && instruction.announcement !== null) {
        messages.push(instruction.announcement.message);
      }
    }
  });
  const announcedIds: number[] = [];
  grid.onBatchInstruction((batch: GridInstruction[]) => {
    for (const instruction of batch) {
      if (instruction.type === "SET_ANNOUNCEMENT" && instruction.announcement !== null) {
        announcedIds.push(instruction.announcement.id);
      }
    }
  });
  const press = (code: string, event: Partial<KeyEventData> = {}) =>
    grid.input.handleKeyDown(
      { key: "ø", code, altKey: true, shiftKey: false, ctrlKey: false, metaKey: false, ...event },
      grid.selection.getActiveCell(),
      null,
      false,
    );
  const settled = async (count: number): Promise<void> => {
    await vi.waitFor(() => expect(messages).toHaveLength(count));
  };
  const pinOf = (columnId: string) =>
    grid.columns.getState().find((state) => state.columnId === columnId)?.pinned;
  return { grid, messages, announcedIds, press, settled, pinOf };
};

describe("sort key", () => {
  it("cycles the active column and announces each step", async () => {
    const { grid, messages, press, settled } = await setup();
    grid.selection.startSelection({ row: 0, col: 0 });
    expect(press("KeyO")).toEqual({ preventDefault: true });
    await settled(1);
    press("KeyO");
    await settled(2);
    press("KeyO");
    await settled(3);
    expect(grid.sortFilter.getSortModel()).toEqual([]);
    expect(messages).toEqual(["Name sorted ascending", "Name sorted descending", "Sort cleared"]);
  });

  it("adds to the multi-sort with Shift and names the priority", async () => {
    const { grid, messages, press, settled } = await setup();
    await grid.sortFilter.setSort("a", "asc");
    grid.selection.startSelection({ row: 0, col: 1 });
    press("KeyO", { shiftKey: true });
    await settled(2);
    expect(grid.sortFilter.getSortModel()).toEqual([
      { colId: "a", direction: "asc" },
      { colId: "b", direction: "asc" },
    ]);
    await grid.sortFilter.setSort("a", null, true);
    expect(messages.slice(1)).toEqual(["City sorted ascending, priority 2", "Name removed from the sort"]);
  });
});

describe("pin key", () => {
  it.each([
    { rtl: false, pins: ["start", "end", null] },
    { rtl: true, pins: ["end", "start", null] },
  ])("cycles left, right, unpinned with rtl=$rtl", async ({ rtl, pins }) => {
    const { grid, messages, press, pinOf } = await setup({}, rtl);
    grid.selection.startSelection({ row: 2, col: 1 });
    for (const pinned of pins) {
      const result = press("KeyP");
      expect(result.preventDefault).toBe(true);
      expect(pinOf("b")).toBe(pinned);
      const active = grid.selection.getActiveCell();
      expect(result.scrollToCell).toEqual(active);
      expect(grid.columns.get()[active?.col ?? -1]?.field).toBe("b");
    }
    expect(messages).toEqual(["City pinned left", "City pinned right", "City unpinned"]);
  });
});

describe("filter key", () => {
  it("asks the wrapper to open the active column's popup", async () => {
    const { grid, press } = await setup();
    grid.selection.startSelection({ row: 3, col: 1 });
    expect(press("KeyL")).toEqual({
      preventDefault: true,
      scrollToCell: { row: 3, col: 1 },
      openFilterCol: 1,
    });
  });
});

describe("keys left to the browser", () => {
  it("does nothing without an active cell", async () => {
    const { press } = await setup();
    for (const code of ["KeyO", "KeyL", "KeyP"]) expect(press(code)).toEqual({ preventDefault: false });
  });

  it("neither sorts, filters nor edits a column without the feature", async () => {
    const { grid, press } = await setup();
    grid.selection.startSelection({ row: 0, col: 2 });
    for (const code of ["KeyO", "KeyL"]) expect(press(code)).toEqual({ preventDefault: false });
    expect(grid.edit.getState()).toBeNull();
  });

  it("ignores AltGr, Shift on the unbound keys and an open editor", async () => {
    const { grid, press, pinOf } = await setup();
    grid.selection.startSelection({ row: 0, col: 1 });
    press("KeyP", { ctrlKey: true });
    press("KeyP", { shiftKey: true });
    press("KeyL", { shiftKey: true });
    grid.input.handleKeyDown(
      { key: "p", code: "KeyP", altKey: true, shiftKey: false, ctrlKey: false, metaKey: false },
      { row: 0, col: 1 },
      { row: 0, col: 1 },
      false,
    );
    expect(pinOf("b")).toBeNull();
  });
});

describe("announcements", () => {
  it("covers filters set through the API, and stays quiet when nothing changed", async () => {
    const { grid, messages } = await setup({
      labels: { announcements: { filterApplied: "Filtro su {column}" } },
    });
    await grid.sortFilter.setSort("a", null);
    await grid.sortFilter.setFilter("b", null);
    grid.columns.setPinned("b", null);
    expect(messages).toEqual([]);
    await grid.sortFilter.setFilter("b", "x");
    await grid.sortFilter.setFilter("b", null);
    expect(messages).toEqual(["Filtro su City", "Filter cleared from City"]);
  });

  it("gives a repeated message a new id, so it is read again", async () => {
    const { grid, messages, announcedIds } = await setup();
    await grid.sortFilter.setFilter("b", "x");
    await grid.sortFilter.setFilter("b", "y");
    expect(messages).toEqual(["Filter applied to City", "Filter applied to City"]);
    expect(new Set(announcedIds).size).toBe(2);
  });
});
