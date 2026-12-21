// packages/core/tests/header-controls.test.ts

import { describe, it, expect } from "vitest";
import {
  defaultGridIcons,
  defaultGridLabels,
  headerFilterLabel,
  headerSortDescriptionId,
  joinIdRefs,
  nextHeaderPin,
  nextHeaderPinLabel,
  resolveGridIcons,
  resolveGridLabels,
  resolveHeaderSortA11y,
} from "../src";
import type { ColumnPin } from "../src";

const cycle = (rtl: boolean): Array<ColumnPin | null> => {
  const first = nextHeaderPin(null, rtl);
  const second = nextHeaderPin(first, rtl);
  return [first, second, nextHeaderPin(second, rtl)];
};

describe("pin toggle", () => {
  it("cycles physical left, physical right, unpinned in both directions", () => {
    expect(cycle(false)).toEqual(["start", "end", null]);
    expect(cycle(true)).toEqual(["end", "start", null]);
  });

  it("names the action of the next press", () => {
    const labels = defaultGridLabels;
    expect(nextHeaderPinLabel(null, false, labels)).toBe("Pin left");
    expect(nextHeaderPinLabel("start", false, labels)).toBe("Pin right");
    expect(nextHeaderPinLabel("end", false, labels)).toBe("Unpin");
    expect(nextHeaderPinLabel("end", true, labels)).toBe("Pin right");
    expect(nextHeaderPinLabel("start", true, labels)).toBe("Unpin");
  });
});

describe("filter control name", () => {
  it("tells an active filter apart without relying on colour", () => {
    const labels = resolveGridLabels({ filterColumn: "Filtra", filterColumnActive: "Filtra (attivo)" });
    expect(headerFilterLabel(false, labels)).toBe("Filtra");
    expect(headerFilterLabel(true, labels)).toBe("Filtra (attivo)");
  });
});

describe("resolveHeaderSortA11y", () => {
  const labels = defaultGridLabels;

  it("has no state for an unsorted or unknown header", () => {
    expect(resolveHeaderSortA11y(undefined, labels)).toEqual({ ariaSort: undefined, description: undefined });
    expect(resolveHeaderSortA11y({ sortIndex: 2 }, labels).description).toBeUndefined();
  });

  it("puts aria-sort on the primary sort column only", () => {
    expect(resolveHeaderSortA11y({ sortDirection: "asc", sortIndex: 1 }, labels).ariaSort).toBe("ascending");
    expect(resolveHeaderSortA11y({ sortDirection: "desc" }, labels).ariaSort).toBe("descending");
    expect(resolveHeaderSortA11y({ sortDirection: "desc", sortIndex: 2 }, labels).ariaSort).toBeUndefined();
  });

  it("describes a secondary sort column with its direction and priority", () => {
    expect(resolveHeaderSortA11y({ sortDirection: "desc", sortIndex: 2 }, labels).description)
      .toBe("Sorted descending, priority 2");
    const custom = resolveGridLabels({ sortPriorityAscending: "Crescente, {priority}" });
    expect(resolveHeaderSortA11y({ sortDirection: "asc", sortIndex: 3 }, custom).description)
      .toBe("Crescente, 3");
  });
});

describe("id references", () => {
  it("derives the description id from the header id", () => {
    expect(headerSortDescriptionId("g1-h-price")).toBe("g1-h-price-sort");
  });

  it("joins the present ids and is undefined when none is", () => {
    expect(joinIdRefs("a", undefined, "b", null, "")).toBe("a b");
    expect(joinIdRefs(undefined, "")).toBeUndefined();
  });
});

describe("resolveGridIcons", () => {
  const custom = { path: "M0 0h1v1z" };

  it("returns the defaults without overrides", () => {
    expect(resolveGridIcons()).toEqual(defaultGridIcons);
  });

  it("overrides one icon and keeps the others", () => {
    const icons = resolveGridIcons({ filter: custom });
    expect(icons.filter).toBe(custom);
    expect(icons.sortAscending).toBe(defaultGridIcons.sortAscending);
  });

  it("accepts the deprecated pinIcon, and icons.pin wins over it", () => {
    const other = { path: "M1 1h2v2z" };
    expect(resolveGridIcons(undefined, custom).pin).toBe(custom);
    expect(resolveGridIcons({ pin: other }, custom).pin).toBe(other);
    expect(resolveGridIcons({ pin: undefined }, custom).pin).toBe(custom);
  });
});
