// packages/react/tests/auto-focus.test.tsx

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createClientDataSource, resolveGridLabels } from "@gp-grid/core";
import { Grid } from "../src/Grid";
import { TextFilterContent } from "../src/components/TextFilterContent";
import type { ColumnDefinition, GridRef, ReactEditRenderer } from "../src/types";

interface TestRow {
  id: number;
  city: string;
}

class MockResizeObserver {
  constructor(_callback: ResizeObserverCallback) {}
  observe() {}
  unobserve() {}
  disconnect() {}
}

const columns: ColumnDefinition[] = [
  { field: "city", cellDataType: "text", width: 160, editable: true, editRenderer: "city" },
];

const openEditor = async (editor: ReactEditRenderer): Promise<void> => {
  const gridRef: { current: GridRef<TestRow> | null } = { current: null };
  const dataSource = createClientDataSource<TestRow>([{ id: 1, city: "Rome" }], { getRowId: (row) => row.id });
  render(
    <Grid<TestRow>
      columns={columns}
      dataSource={dataSource}
      rowHeight={32}
      initialWidth={400}
      initialHeight={200}
      gridRef={gridRef}
      editRenderers={{ city: editor }}
    />,
  );
  await waitFor(() => expect(screen.getByText("Rome")).toBeTruthy());
  document.querySelector<HTMLElement>(".gp-grid-container")?.focus();
  act(() => {
    gridRef.current?.core?.edit.start(0, 0);
  });
  await waitFor(() => expect(document.querySelector(".city-editor")).toBeTruthy());
};

describe("autoFocus fields", () => {
  beforeEach(() => {
    global.ResizeObserver = MockResizeObserver;
  });

  it("focuses a custom editor that React focuses by itself", async () => {
    await openEditor(() => <input className="city-editor" autoFocus />);
    expect(document.activeElement?.className).toBe("city-editor");
  });

  it("focuses a custom editor whose renderer only sets the attribute, as Preact does", async () => {
    const markup = { __html: '<input class="city-editor" autofocus>' };
    await openEditor(() => <div dangerouslySetInnerHTML={markup} />);
    expect(document.activeElement?.className).toBe("city-editor");
  });

  it("leaves the focus on the grid when the editor asks for none", async () => {
    await openEditor(() => <input className="city-editor" />);
    expect(document.activeElement?.className).toContain("gp-grid-container");
  });

  it("focuses the first operator when the text filter switches to conditions", () => {
    const labels = resolveGridLabels();
    render(<TextFilterContent distinctValues={["Rome"]} labels={labels} onApply={vi.fn()} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: labels.conditionMode }));
    expect(document.activeElement).toBe(screen.getAllByRole("combobox")[0]);
  });
});
