// packages/react/tests/header-controls.test.tsx
// The built-in header controls: handed to custom renderers, used by the
// default header, and the sort state the `columnheader` exposes around them.

import { describe, it, expect, beforeEach } from "vitest";
import type { MutableRefObject } from "react";
import { render, fireEvent, waitFor, act } from "@testing-library/react";
import { Grid } from "../src/Grid";
import type { ColumnDefinition, GridProps, GridRef, ReactHeaderRenderer } from "../src";

interface TestRow {
  id: number;
  name: string;
  age: number;
}

const rowData: TestRow[] = [
  { id: 1, name: "Alice", age: 30 },
  { id: 2, name: "Bob", age: 25 },
];

const columns: ColumnDefinition[] = [
  { field: "id", cellDataType: "number", width: 80 },
  { field: "name", cellDataType: "text", width: 150 },
  { field: "age", cellDataType: "number", width: 80 },
];

class MockResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const mount = async (
  overrides?: Partial<GridProps<TestRow>>,
): Promise<MutableRefObject<GridRef<TestRow> | null>> => {
  const gridRef: MutableRefObject<GridRef<TestRow> | null> = { current: null };
  render(<Grid columns={columns} rowData={rowData} rowHeight={32} gridRef={gridRef} {...overrides} />);
  await waitFor(() => expect(document.querySelectorAll(".gp-grid-header-cell").length).toBe(3));
  return gridRef;
};

const header = (colIndex: number): HTMLElement => {
  const cell = document.querySelector<HTMLElement>(`.gp-grid-header-cell[data-col-index="${colIndex}"]`);
  if (cell === null) throw new Error(`header ${colIndex} is not mounted`);
  return cell;
};

const control = (colIndex: number, selector: string): HTMLElement => {
  const element = header(colIndex).querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`${selector} is missing in header ${colIndex}`);
  return element;
};

const press = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.pointerDown(element);
    fireEvent.click(element);
  });
};

const setSort = async (
  gridRef: MutableRefObject<GridRef<TestRow> | null>,
  colId: string,
  direction: "asc" | "desc",
  addToExisting = false,
): Promise<void> => {
  await act(async () => {
    await gridRef.current?.core?.sortFilter.setSort(colId, direction, addToExisting);
  });
};

const classesOfChildren = (element: HTMLElement): string[] =>
  Array.from(element.children).map((child) => child.className);

describe("header controls", () => {
  beforeEach(() => {
    global.ResizeObserver = MockResizeObserver;
  });

  it("builds the default header from pin, label, sort and filter", async () => {
    await mount();
    expect(classesOfChildren(header(1))).toEqual([
      "gp-grid-pin-button",
      "gp-grid-header-text",
      "gp-grid-header-icons",
      "gp-grid-header-resize-handle",
    ]);
    expect(classesOfChildren(control(1, ".gp-grid-header-icons"))).toEqual([
      "gp-grid-sort-arrows",
      "gp-grid-filter-icon",
    ]);
  });

  it("lets a custom renderer place, reorder and omit the controls", async () => {
    const headerRenderer: ReactHeaderRenderer = ({ controls, column }) => (
      <>
        {controls.filter()}
        <i data-testid="mine">{column.field}</i>
        {controls.label()}
        {controls.sort()}
      </>
    );
    await mount({ headerRenderer });
    expect(Array.from(header(1).children).map((child) => child.className || child.tagName)).toEqual([
      "gp-grid-filter-icon",
      "I",
      "gp-grid-header-text",
      "gp-grid-sort-arrows",
      "gp-grid-header-resize-handle",
    ]);
    expect(header(1).querySelector(".gp-grid-pin-button")).toBeNull();
  });

  it("returns null for sort and filter when they do not apply", async () => {
    const headerRenderer: ReactHeaderRenderer = ({ controls }) => (
      <>
        <b data-sort={String(controls.sort() === null)} data-filter={String(controls.filter() === null)} />
        {controls.sort()}
        {controls.filter()}
      </>
    );
    const restricted: ColumnDefinition[] = [
      { field: "id", cellDataType: "number", width: 80, sortable: false },
      { field: "name", cellDataType: "text", width: 150, filterable: false },
      { field: "age", cellDataType: "number", width: 80 },
    ];
    await mount({ headerRenderer, columns: restricted, sortingEnabled: false });
    const flags = [0, 1, 2].map((index) => {
      const probe = control(index, "b");
      return [probe.dataset.sort, probe.dataset.filter];
    });
    expect(flags).toEqual([["true", "false"], ["true", "true"], ["true", "false"]]);
    expect(document.querySelector(".gp-grid-sort-arrows")).toBeNull();
  });

  it("keeps the header controls out of the tab order", async () => {
    await mount();
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".gp-grid-header button"));
    expect(buttons.length).toBe(6);
    expect(buttons.every((button) => button.tabIndex === -1)).toBe(true);
  });

  it("exposes the filter as a named popup button and toggles it without reopening", async () => {
    await mount({ labels: { filterColumn: "Filtra", filterColumnActive: "Filtra (attivo)" } });
    const filter = (): HTMLElement => control(1, ".gp-grid-filter-icon");
    expect(filter().tagName).toBe("BUTTON");
    expect(filter().getAttribute("aria-label")).toBe("Filtra");
    expect(filter().getAttribute("aria-haspopup")).toBe("dialog");
    expect(filter().getAttribute("aria-expanded")).toBe("false");

    await press(filter());
    await waitFor(() => expect(filter().getAttribute("aria-expanded")).toBe("true"));
    expect(control(2, ".gp-grid-filter-icon").getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector(".gp-grid-filter-popup")?.getAttribute("role")).toBe("dialog");

    await press(filter());
    await waitFor(() => expect(document.querySelector(".gp-grid-filter-popup")).toBeNull());
    expect(filter().getAttribute("aria-expanded")).toBe("false");
  });

  it("does not sort or move the column when a control is pressed", async () => {
    await mount();
    await press(control(1, ".gp-grid-filter-icon"));
    await press(control(1, ".gp-grid-pin-button"));
    expect(document.querySelector("[aria-sort]")).toBeNull();
  });

  it("keeps a control's name, state and behaviour around a custom icon", async () => {
    const headerRenderer: ReactHeaderRenderer = ({ controls, hasFilter }) => (
      <>
        {controls.pin({ icon: <em data-testid="pin" /> })}
        {controls.filter({ icon: <em data-testid="funnel" data-on={String(hasFilter)} /> })}
      </>
    );
    const gridRef = await mount({ headerRenderer });
    const filter = (): HTMLElement => control(1, ".gp-grid-filter-icon");
    const icon = filter().firstElementChild;
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(icon?.querySelector("em")).not.toBeNull();
    expect(filter().querySelector("svg")).toBeNull();
    expect(filter().getAttribute("aria-label")).toBe("Filter");

    await act(async () => {
      await gridRef.current?.core?.sortFilter.setFilter("name", {
        conditions: [{ type: "text", operator: "contains", value: "a" }],
        combination: "and",
      });
    });
    await waitFor(() => expect(filter().classList.contains("active")).toBe(true));
    expect(filter().getAttribute("aria-label")).toBe("Filter (active)");

    await press(control(1, ".gp-grid-pin-button"));
    // Pinning moves the column to the start region, so it is found by state.
    await waitFor(() => expect(document.querySelector('.gp-grid-pin-button[aria-pressed="true"]')).not.toBeNull());
    const pinned = document.querySelector('.gp-grid-pin-button[aria-pressed="true"]');
    expect(pinned?.getAttribute("aria-label")).toBe("Pin right");
    expect(pinned?.classList.contains("active")).toBe(true);
  });

  it("re-themes every header through the icons option", async () => {
    const filterIcon = { path: "M0 0h4v4z", viewBox: "0 0 4 4" };
    const up = { path: "M0 4h4L2 0z", viewBox: "0 0 4 4" };
    await mount({ icons: { filter: filterIcon, sortAscending: up }, pinIcon: { path: "M9 9h1v1z" } });
    expect(control(1, ".gp-grid-filter-icon path").getAttribute("d")).toBe(filterIcon.path);
    expect(control(1, ".gp-grid-filter-icon svg").getAttribute("viewBox")).toBe("0 0 4 4");
    expect(control(1, ".gp-grid-sort-arrow-up path").getAttribute("d")).toBe(up.path);
    expect(control(1, ".gp-grid-sort-arrow-down path").getAttribute("d")).toBe("M4 6L0 0H8L4 6Z");
    expect(control(1, ".gp-grid-pin-button path").getAttribute("d")).toBe("M9 9h1v1z");
  });

  it("puts aria-sort on the primary sort column and describes the secondary ones", async () => {
    const custom: ReactHeaderRenderer = ({ column }) => <i>{column.field}</i>;
    const mixed: ColumnDefinition[] = [columns[0], { ...columns[1], headerRenderer: custom }, columns[2]];
    const gridRef = await mount({ columns: mixed, labels: { sortPriorityDescending: "Desc, {priority}" } });

    await setSort(gridRef, "name", "asc");
    await waitFor(() => expect(header(1).getAttribute("aria-sort")).toBe("ascending"));
    expect(header(1).getAttribute("aria-describedby")).toBeNull();

    await setSort(gridRef, "age", "desc", true);
    await waitFor(() => expect(header(2).getAttribute("aria-describedby")).not.toBeNull());
    expect(document.querySelectorAll("[aria-sort]").length).toBe(1);
    expect(header(2).getAttribute("aria-sort")).toBeNull();
    const description = document.getElementById(header(2).getAttribute("aria-describedby") ?? "");
    expect(description?.textContent).toBe("Desc, 2");
    expect(description?.getAttribute("aria-hidden")).toBe("true");
    expect(control(2, ".gp-grid-sort-index").getAttribute("aria-hidden")).toBe("true");

    await setSort(gridRef, "id", "desc");
    await waitFor(() => expect(header(0).getAttribute("aria-sort")).toBe("descending"));
    expect(header(1).getAttribute("aria-sort")).toBeNull();
    expect(header(2).getAttribute("aria-describedby")).toBeNull();
  });
});
