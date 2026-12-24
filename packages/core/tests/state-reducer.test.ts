// packages/core/tests/state-reducer.test.ts

import { describe, it, expect, beforeEach } from "vitest";
import { applyInstruction } from "../src/state-reducer";
import type {
  SlotData,
  HeaderData,
} from "../src/types/ui-state";
import type {
  ColumnDefinition,
  GridInstruction,
} from "../src/types";

interface Row {
  id: number;
  name: string;
}

const column: ColumnDefinition = {
  field: "name",
  cellDataType: "text",
  width: 120,
};

describe("applyInstruction", () => {
  let slots: Map<string, SlotData<Row>>;
  let headers: Map<string, HeaderData>;

  beforeEach(() => {
    slots = new Map();
    headers = new Map();
  });

  describe("slot lifecycle", () => {
    it("creates a slot with default values and returns null", () => {
      const result = applyInstruction<Row>(
        { type: "CREATE_SLOT", slotId: "s1", generation: 0 },
        slots,
        headers,
      );

      expect(result).toBeNull();
      expect(slots.size).toBe(1);
      const slot = slots.get("s1");
      expect(slot).toEqual({
        slotId: "s1",
        rowIndex: -1,
        rowData: undefined,
        generation: 0,
        translateY: 0,
        height: 0,
        region: "suffix",
        loading: false,
      });
    });

    it("destroys an existing slot", () => {
      slots.set("s1", {
        slotId: "s1",
        rowIndex: 0,
        rowData: { id: 1, name: "a" },
        generation: 1,
        translateY: 0,
        height: 32,
        region: "suffix",
        loading: false,
      });

      const result = applyInstruction<Row>(
        { type: "DESTROY_SLOT", slotId: "s1" },
        slots,
        headers,
      );

      expect(result).toBeNull();
      expect(slots.has("s1")).toBe(false);
    });

    it("destroying a non-existent slot is a no-op", () => {
      const result = applyInstruction<Row>(
        { type: "DESTROY_SLOT", slotId: "missing" },
        slots,
        headers,
      );

      expect(result).toBeNull();
      expect(slots.size).toBe(0);
    });

    it("assigns rowIndex and rowData onto an existing slot, preserving translateY", () => {
      slots.set("s1", {
        slotId: "s1",
        rowIndex: -1,
        rowData: {} as Row,
        generation: 0,
        translateY: 64,
        height: 32,
        region: "suffix",
        loading: false,
      });

      const rowData: Row = { id: 42, name: "Alice" };
      const result = applyInstruction<Row>(
        {
          type: "ASSIGN_SLOT",
          slotId: "s1",
          rowIndex: 3,
          rowData,
          generation: 7,
        },
        slots,
        headers,
      );

      expect(result).toBeNull();
      expect(slots.get("s1")).toEqual({
        slotId: "s1",
        rowIndex: 3,
        rowData,
        generation: 7,
        translateY: 64,
        height: 32,
        region: "suffix",
        loading: false,
      });
    });

    it("keeps the region and loading fields an instruction carries", () => {
      applyInstruction<Row>(
        { type: "CREATE_SLOT", slotId: "s1", generation: 0, region: "frozen", loading: true },
        slots,
        headers,
      );
      expect(slots.get("s1")).toMatchObject({ region: "frozen", loading: true });

      applyInstruction<Row>(
        { type: "ASSIGN_SLOT", slotId: "s1", rowIndex: 2, rowData: undefined, generation: 1 },
        slots,
        headers,
      );
      // The defaults apply on every assign: an unfrozen row returns to suffix.
      expect(slots.get("s1")).toMatchObject({ region: "suffix", loading: false });
    });

    it("sets the hierarchy row an instruction carries and drops it when absent", () => {
      applyInstruction<Row>({ type: "CREATE_SLOT", slotId: "s1", generation: 0 }, slots, headers);
      const row = { kind: "group", id: "g", depth: 0, expanded: false, childCount: 1, leafCount: 2, field: "name", value: "x" } as const;
      applyInstruction<Row>(
        { type: "ASSIGN_SLOT", slotId: "s1", rowIndex: 0, rowData: undefined, generation: 1, row },
        slots,
        headers,
      );
      expect(slots.get("s1")?.row).toEqual(row);

      applyInstruction<Row>(
        { type: "ASSIGN_SLOT", slotId: "s1", rowIndex: 1, rowData: undefined, generation: 2 },
        slots,
        headers,
      );
      expect("row" in slots.get("s1")!).toBe(false);
    });

    it("ASSIGN_SLOT on an unknown slot id is ignored", () => {
      const result = applyInstruction<Row>(
        {
          type: "ASSIGN_SLOT",
          slotId: "missing",
          rowIndex: 1,
          rowData: { id: 1, name: "x" },
          generation: 2,
        },
        slots,
        headers,
      );

      expect(result).toBeNull();
      expect(slots.size).toBe(0);
    });

    it("moves a slot's translateY and height while preserving other fields", () => {
      slots.set("s1", {
        slotId: "s1",
        rowIndex: 2,
        rowData: { id: 2, name: "b" },
        generation: 1,
        translateY: 0,
        height: 32,
        region: "suffix",
        loading: false,
      });

      const result = applyInstruction<Row>(
        { type: "MOVE_SLOT", slotId: "s1", translateY: 256, height: 48 },
        slots,
        headers,
      );

      expect(result).toBeNull();
      expect(slots.get("s1")?.translateY).toBe(256);
      expect(slots.get("s1")?.height).toBe(48);
      expect(slots.get("s1")?.rowIndex).toBe(2);
      expect(slots.get("s1")?.rowData).toEqual({ id: 2, name: "b" });
    });

    it("a height-only MOVE_SLOT keeps the position", () => {
      slots.set("s1", {
        slotId: "s1",
        rowIndex: 2,
        rowData: { id: 2, name: "b" },
        generation: 1,
        translateY: 64,
        height: 32,
        region: "suffix",
        loading: false,
      });

      applyInstruction<Row>(
        { type: "MOVE_SLOT", slotId: "s1", translateY: 64, height: 96 },
        slots,
        headers,
      );

      expect(slots.get("s1")?.translateY).toBe(64);
      expect(slots.get("s1")?.height).toBe(96);
    });

    it("MOVE_SLOT on an unknown slot id is ignored", () => {
      const result = applyInstruction<Row>(
        { type: "MOVE_SLOT", slotId: "missing", translateY: 10, height: 32 },
        slots,
        headers,
      );

      expect(result).toBeNull();
      expect(slots.size).toBe(0);
    });
  });

  describe("scroll / selection / hover / edit", () => {
    it("SCROLL_TO returns pendingScrollTop", () => {
      const result = applyInstruction<Row>(
        { type: "SCROLL_TO", scrollTop: 512 },
        slots,
        headers,
      );
      expect(result).toEqual({ pendingScrollTop: 512 });
    });

    it("SCROLL_TO leaves an omitted axis out of the changes", () => {
      const horizontal = applyInstruction<Row>(
        { type: "SCROLL_TO", scrollLeft: 120 },
        slots,
        headers,
      );
      expect(horizontal).toStrictEqual({ pendingScrollLeft: 120 });

      const vertical = applyInstruction<Row>(
        { type: "SCROLL_TO", scrollTop: 512 },
        slots,
        headers,
      );
      expect(vertical).toStrictEqual({ pendingScrollTop: 512 });
    });

    it("SET_ACTIVE_CELL returns the provided position", () => {
      const result = applyInstruction<Row>(
        { type: "SET_ACTIVE_CELL", position: { row: 2, col: 3 } },
        slots,
        headers,
      );
      expect(result).toEqual({ activeCell: { row: 2, col: 3 } });
    });

    it("SET_ACTIVE_CELL with null clears the active cell", () => {
      const result = applyInstruction<Row>(
        { type: "SET_ACTIVE_CELL", position: null },
        slots,
        headers,
      );
      expect(result).toEqual({ activeCell: null });
    });

    it("SET_SELECTION_RANGE returns the range", () => {
      const range = { start: { row: 0, col: 0 }, end: { row: 1, col: 1 } };
      const result = applyInstruction<Row>(
        { type: "SET_SELECTION_RANGE", range },
        slots,
        headers,
      );
      expect(result).toEqual({ selectionRange: range });
    });

    it("SET_SELECTION_RANGE with null clears the range", () => {
      const result = applyInstruction<Row>(
        { type: "SET_SELECTION_RANGE", range: null },
        slots,
        headers,
      );
      expect(result).toEqual({ selectionRange: null });
    });

    it("UPDATE_VISIBLE_RANGE returns range and rowsWrapperOffset", () => {
      const result = applyInstruction<Row>(
        {
          type: "UPDATE_VISIBLE_RANGE",
          start: 10,
          end: 40,
          rowsWrapperOffset: 320,
        },
        slots,
        headers,
      );
      expect(result).toEqual({
        visibleRowRange: { start: 10, end: 40 },
        rowsWrapperOffset: 320,
      });
    });

    it("SET_HOVER_POSITION returns the position", () => {
      const result = applyInstruction<Row>(
        { type: "SET_HOVER_POSITION", position: { row: 4, col: 1 } },
        slots,
        headers,
      );
      expect(result).toEqual({ hoverPosition: { row: 4, col: 1 } });
    });

    it("SET_HOVER_POSITION with null clears hover", () => {
      const result = applyInstruction<Row>(
        { type: "SET_HOVER_POSITION", position: null },
        slots,
        headers,
      );
      expect(result).toEqual({ hoverPosition: null });
    });

    it("START_EDIT returns an editingCell with row/col/initialValue", () => {
      const result = applyInstruction<Row>(
        { type: "START_EDIT", row: 1, col: 2, initialValue: "hello" },
        slots,
        headers,
      );
      expect(result).toEqual({
        editingCell: { row: 1, col: 2, initialValue: "hello" },
      });
    });

    it("STOP_EDIT clears the editingCell", () => {
      const result = applyInstruction<Row>(
        { type: "STOP_EDIT" },
        slots,
        headers,
      );
      expect(result).toEqual({ editingCell: null });
    });
  });

  describe("layout / headers", () => {
    it("SET_CONTENT_SIZE returns width/height/viewport/offset", () => {
      const result = applyInstruction<Row>(
        {
          type: "SET_CONTENT_SIZE",
          width: 800,
          height: 10_000,
          viewportWidth: 800,
          viewportHeight: 600,
          rowsWrapperOffset: 1280,
        },
        slots,
        headers,
      );
      expect(result).toEqual({
        contentWidth: 800,
        contentHeight: 10_000,
        viewportWidth: 800,
        viewportHeight: 600,
        rowsWrapperOffset: 1280,
      });
    });

    it("UPDATE_HEADER stores header data under columnId and returns null", () => {
      const result = applyInstruction<Row>(
        {
          type: "UPDATE_HEADER",
          columnId: "name",
          column,
          sortDirection: "asc",
          sortIndex: 0,
          hasFilter: true,
        },
        slots,
        headers,
      );
      expect(result).toBeNull();
      expect(headers.get("name")).toEqual({
        column,
        sortDirection: "asc",
        sortIndex: 0,
        hasFilter: true,
      });
    });

    it("UPDATE_HEADER overwrites a previously stored header", () => {
      headers.set("name", {
        column,
        sortDirection: "desc",
        sortIndex: 1,
        hasFilter: true,
      });

      applyInstruction<Row>(
        {
          type: "UPDATE_HEADER",
          columnId: "name",
          column,
          hasFilter: false,
        },
        slots,
        headers,
      );

      expect(headers.get("name")).toEqual({
        column,
        sortDirection: undefined,
        sortIndex: undefined,
        hasFilter: false,
      });
    });

    it("REMOVE_HEADERS drops only the named columns", () => {
      headers.set("a", { column, hasFilter: false });
      headers.set("b", { column, hasFilter: false });

      const result = applyInstruction<Row>(
        { type: "REMOVE_HEADERS", columnIds: ["a"] },
        slots,
        headers,
      );

      expect(result).toBeNull();
      expect(headers.has("a")).toBe(false);
      expect(headers.has("b")).toBe(true);
    });
  });

  describe("filter popup", () => {
    it("OPEN_FILTER_POPUP returns a fully-populated filterPopup", () => {
      const anchorRect = { top: 10, left: 20, width: 100, height: 24 };
      const result = applyInstruction<Row>(
        {
          type: "OPEN_FILTER_POPUP",
          colIndex: 1,
          column,
          anchorRect,
          distinctValues: ["a", "b"],
          currentFilter: undefined,
        },
        slots,
        headers,
      );
      expect(result).toEqual({
        filterPopup: {
          isOpen: true,
          colIndex: 1,
          column,
          anchorRect,
          distinctValues: ["a", "b"],
          currentFilter: undefined,
        },
      });
    });

    it("CLOSE_FILTER_POPUP clears the popup", () => {
      const result = applyInstruction<Row>(
        { type: "CLOSE_FILTER_POPUP" },
        slots,
        headers,
      );
      expect(result).toEqual({ filterPopup: null });
    });
  });

  describe("data loading", () => {
    it("DATA_LOADING sets isLoading true and clears error", () => {
      const result = applyInstruction<Row>(
        { type: "DATA_LOADING" },
        slots,
        headers,
      );
      expect(result).toEqual({ isLoading: true, error: null });
    });

    it("DATA_LOADED sets isLoading false and totalRows", () => {
      const result = applyInstruction<Row>(
        { type: "DATA_LOADED", totalRows: 123 },
        slots,
        headers,
      );
      expect(result).toEqual({ isLoading: false, totalRows: 123, hierarchical: false });
    });

    it("DATA_LOADED mirrors hierarchical and a flat load clears it", () => {
      expect(
        applyInstruction<Row>({ type: "DATA_LOADED", totalRows: 3, hierarchical: true }, slots, headers),
      ).toMatchObject({ hierarchical: true });
      expect(
        applyInstruction<Row>({ type: "DATA_LOADED", totalRows: 3 }, slots, headers),
      ).toMatchObject({ hierarchical: false });
    });

    it("DATA_ERROR sets isLoading false and records error", () => {
      const result = applyInstruction<Row>(
        { type: "DATA_ERROR", error: "boom" },
        slots,
        headers,
      );
      expect(result).toEqual({ isLoading: false, error: "boom" });
    });
  });

  describe("columns", () => {
    it("COLUMNS_CHANGED returns the new columns array", () => {
      const columns: ColumnDefinition[] = [
        column,
        { field: "id", cellDataType: "number", width: 60 },
      ];
      const result = applyInstruction<Row>(
        { type: "COLUMNS_CHANGED", columns },
        slots,
        headers,
      );
      expect(result).toEqual({ columns });
    });

    it("SET_COLUMN_WINDOW and COLUMNS_CHANGED report the committed revision", () => {
      const layout = {
        revision: 2,
        mode: "fit" as const,
        totalWidth: 120,
        regions: {
          centerStart: 0,
          centerEnd: 1,
          startWidth: 0,
          endWidth: 0,
          endOffset: 120,
          centerViewportWidth: 400,
        },
        columns: [],
      };
      const window = {
        layout,
        range: { start: 0, end: 0 },
        start: [],
        center: [],
        end: [],
      };

      expect(applyInstruction<Row>(
        { type: "SET_COLUMN_WINDOW", window, revision: 9 },
        slots,
        headers,
      )).toEqual({ columnWindow: window, geometryRevision: 9 });

      expect(applyInstruction<Row>(
        { type: "COLUMNS_CHANGED", columns: [column], layout, revision: 10 },
        slots,
        headers,
      )).toEqual({ columns: [column], layout, geometryRevision: 10 });
    });
  });

  describe("row regions and announcements", () => {
    const rowRegions = {
      frozenCount: 3,
      frozenExtent: 96,
      suffixViewportHeight: 224,
      frozen: { requestedCount: 5, effectiveCount: 3, limit: "viewport" as const },
    };

    it("SET_ROW_REGIONS publishes the layout with the committed revision", () => {
      expect(applyInstruction<Row>(
        { type: "SET_ROW_REGIONS", regions: rowRegions, revision: 11 },
        slots,
        headers,
      )).toEqual({ rowRegions, geometryRevision: 11 });
    });

    it("SET_HEADER_BANDS publishes the bands with the committed revision", () => {
      const bands = { count: 2, heights: [36, 48], offsets: [0, 36], totalHeight: 84 };
      expect(applyInstruction<Row>(
        { type: "SET_HEADER_BANDS", bands, revision: 12 },
        slots,
        headers,
      )).toEqual({ headerBands: bands, geometryRevision: 12 });
    });

    it("SET_ANNOUNCEMENT publishes the message and its clear", () => {
      const announcement = { id: 1, message: "3 of 5 rows frozen", revision: 11 };
      expect(applyInstruction<Row>(
        { type: "SET_ANNOUNCEMENT", announcement, revision: 11 },
        slots,
        headers,
      )).toEqual({ announcement });

      expect(applyInstruction<Row>(
        { type: "SET_ANNOUNCEMENT", announcement: null, revision: 12 },
        slots,
        headers,
      )).toEqual({ announcement: null });
    });
  });

  describe("instructions without reducer-side effects", () => {
    const passthroughInstructions: GridInstruction[] = [
      { type: "START_FILL", sourceRange: { start: { row: 0, col: 0 }, end: { row: 0, col: 0 } } },
      { type: "UPDATE_FILL", targetRow: 1, targetCol: 1 },
      { type: "COMMIT_FILL", filledCells: [] },
      { type: "CANCEL_FILL" },
      { type: "COMMIT_EDIT", row: 0, col: 0, value: "v" },
    ];

    it.each(passthroughInstructions)(
      "returns null and does not mutate maps for %o",
      (instruction) => {
        const result = applyInstruction<Row>(instruction, slots, headers);
        expect(result).toBeNull();
        expect(slots.size).toBe(0);
        expect(headers.size).toBe(0);
      },
    );
  });
});
