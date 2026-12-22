// benchmarks/conformance/header-controls.spec.ts
// The built-in header controls and the sort state of the `columnheader`,
// in the default header and in a custom one that rearranges them.

import { expect, test, type Locator, type Page } from "@playwright/test";
import { headerCell, openFixture } from "./helpers";

const NAME = 1;
const CITY = 2;

const filterButton = (page: Page, layoutIndex: number): Locator =>
  headerCell(page, layoutIndex).locator(".gp-grid-filter-icon");

const sortedHeaders = (page: Page): Locator => page.locator(".gp-grid-header-cell[aria-sort]");

/** The popup arms its outside-press and Escape listeners one frame after opening. */
const settle = (page: Page): Promise<void> =>
  page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));

/** Opens the popup from a control, then closes it from the same control. */
const expectToggles = async (page: Page, filter: Locator, title: string): Promise<void> => {
  const popup = page.getByRole("dialog", { name: title });
  await expect(filter).toHaveAttribute("aria-expanded", "false");
  await filter.click();
  await expect(popup).toBeVisible();
  await expect(filter).toHaveAttribute("aria-expanded", "true");
  await settle(page);
  await filter.click();
  await expect(popup).toHaveCount(0);
  await settle(page);
  await expect(popup).toHaveCount(0);
  await expect(filter).toHaveAttribute("aria-expanded", "false");
};

test("the columnheader exposes the sort state", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  const name = headerCell(page, NAME);
  const city = headerCell(page, CITY);
  await expect(sortedHeaders(page)).toHaveCount(0);

  await name.click();
  await expect(name).toHaveAttribute("aria-sort", "ascending");
  await expect(name).toHaveAccessibleDescription("");

  await city.click({ modifiers: ["Shift"] });
  await expect(city).toHaveAccessibleDescription("Sorted ascending, priority 2");
  await expect(sortedHeaders(page)).toHaveCount(1);
  await expect(name).toHaveAttribute("aria-sort", "ascending");
  await expect(city.locator(".gp-grid-sort-index")).toHaveAttribute("aria-hidden", "true");
  await expect(city).toHaveAccessibleName(/City/);
  await expect(city).not.toHaveAccessibleName(/priority/);
  expect(pageErrors).toEqual([]);
});

test("the default controls are named, out of the tab order and do not sort", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  const filter = filterButton(page, NAME);
  await expect(filter).toHaveRole("button");
  await expect(filter).toHaveAccessibleName("Filter");
  await expect(filter).toHaveAttribute("aria-haspopup", "dialog");
  await expectToggles(page, filter, "Filter: Name");
  await expect(filterButton(page, CITY)).toHaveAttribute("aria-expanded", "false");

  const tabIndexes = await page.locator(".gp-grid-header button")
    .evaluateAll((buttons) => buttons.map((button) => (button as HTMLElement).tabIndex));
  expect(tabIndexes.length).toBeGreaterThan(0);
  expect(new Set(tabIndexes)).toEqual(new Set([-1]));
  // Tab moves the active cell: focus stays on the grid and never enters a header control.
  await page.locator(".gp-grid-container").focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.className)).toContain("gp-grid-container");

  await page.getByTestId("apply-filter").click();
  await expect(filterButton(page, CITY)).toHaveAccessibleName("Filter (active)");
  await expect(filterButton(page, CITY)).toHaveClass(/active/);

  const pin = page.getByRole("columnheader", { name: /Name/ }).locator(".gp-grid-pin-button");
  await pin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(sortedHeaders(page)).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("an application's global button styles leave the controls alone", async ({ page }, testInfo) => {
  await openFixture(page, testInfo.project.name);
  await page.addStyleTag({
    content: "button { border: 3px solid red; border-radius: 9px; background: red; color: red; }",
  });
  for (const control of [".gp-grid-filter-icon", ".gp-grid-pin-button"]) {
    const button = headerCell(page, NAME).locator(control);
    await expect(button).toHaveCSS("border-top-width", "0px");
    await expect(button).toHaveCSS("border-top-left-radius", "4px");
    await expect(button).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(button).not.toHaveCSS("color", "rgb(255, 0, 0)");
  }
});

test("a custom header places the controls and keeps their behaviour", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  await page.getByTestId("toggle-custom-headers").click();
  const name = headerCell(page, NAME);
  await expect(name.getByTestId("custom-header-mark")).toHaveText("name");

  const parts = ".gp-grid-pin-button, .gp-grid-filter-icon, [data-testid='custom-header-mark'], .gp-grid-header-text, .gp-grid-sort-arrows";
  const order = await name.locator(parts)
    .evaluateAll((elements) => elements.map((element) =>
      element.getAttribute("data-testid") ?? element.className.split(" ")[0]));
  expect(order).toEqual(["gp-grid-filter-icon", "custom-header-mark", "gp-grid-header-text", "gp-grid-sort-arrows"]);

  const filter = filterButton(page, NAME);
  await expect(filter.getByTestId("custom-funnel")).toBeVisible();
  await expect(filter.locator("svg")).toHaveCount(0);
  await expect(filter.locator(".gp-grid-header-control-icon")).toHaveAttribute("aria-hidden", "true");
  await expect(filter).toHaveAccessibleName("Filter");
  await expectToggles(page, filter, "Filter: Name");
  await expect(sortedHeaders(page)).toHaveCount(0);

  await name.getByTestId("custom-header-mark").click();
  await expect(name).toHaveAttribute("aria-sort", "ascending");
  await expect(name.locator(".gp-grid-sort-arrow-up.active")).toHaveCount(1);
  await expect(page.locator('[data-cell-row="0"][data-cell-col="1"]')).toContainText("Row 000");

  await page.getByTestId("toggle-custom-headers").click();
  await expect(name.locator(".gp-grid-pin-button")).toHaveCount(1);
  await expect(name).toHaveAttribute("aria-sort", "ascending");
  expect(pageErrors).toEqual([]);
});
