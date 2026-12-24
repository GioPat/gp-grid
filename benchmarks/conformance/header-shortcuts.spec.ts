// benchmarks/conformance/header-shortcuts.spec.ts
// Alt+O, Alt+L and Alt+P on the active cell's column, the focus around the
// filter popup, and the live region that reports sort, filter and pin changes.

import { expect, test, type Page } from "@playwright/test";
import { cell, columnState, headerCell, openFixture, readHook, scrollBody, sortColumn } from "./helpers";

const NAME = 1;
const CITY = 2;

const activeCell = (page: Page): Promise<{ row: number; col: number } | null> =>
  readHook<{ row: number; col: number } | null>(page, "activeCell");

const expectAnnounced = (page: Page, message: string): Promise<void> =>
  expect(page.locator('.gp-grid-container [role="status"]')).toHaveText(message);

const focusIsOnGrid = (page: Page): Promise<boolean> =>
  page.evaluate(() => document.activeElement?.classList.contains("gp-grid-container") === true);

const focusIsInPopup = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const focused = document.activeElement;
    return focused?.closest(".gp-grid-filter-popup") !== null && focused?.matches("input, select, button") === true;
  });

const pinOf = async (page: Page, columnId: string): Promise<string | null | undefined> =>
  (await columnState(page)).find((column) => column.columnId === columnId)?.pinned;

const openFilterByKey = async (page: Page, title: string): Promise<void> => {
  await page.keyboard.press("Alt+KeyL");
  await expect(page.getByRole("dialog", { name: title })).toBeVisible();
  await expect.poll(() => focusIsInPopup(page)).toBe(true);
};

test("Alt+O cycles the sort and Alt+Shift+O adds a column to it", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  await cell(page, 0, NAME).click();
  await page.keyboard.press("Alt+KeyO");
  await expect(headerCell(page, NAME)).toHaveAttribute("aria-sort", "ascending");
  await expectAnnounced(page, "Name sorted ascending");

  await page.keyboard.press("Tab");
  await expect.poll(async () => (await activeCell(page))?.col).toBe(CITY);
  await page.keyboard.press("Alt+Shift+KeyO");
  await expectAnnounced(page, "City sorted ascending, priority 2");
  await expect(headerCell(page, NAME)).toHaveAttribute("aria-sort", "ascending");

  await page.keyboard.press("Alt+KeyO");
  await expectAnnounced(page, "City sorted descending");
  await page.keyboard.press("Alt+KeyO");
  await expectAnnounced(page, "Sort cleared");
  expect(await sortColumn(page)).toBeNull();
  expect(await focusIsOnGrid(page)).toBe(true);
  await expect(page.locator(".gp-grid-edit-input")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("Alt+L moves the focus into the popup and closing it gives it back", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  await cell(page, 2, NAME).click();
  await openFilterByKey(page, "Filter: Name");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await focusIsOnGrid(page)).toBe(true);

  await page.keyboard.press("ArrowDown");
  await expect.poll(() => activeCell(page)).toEqual({ row: 3, col: NAME });

  await openFilterByKey(page, "Filter: Name");
  await page.getByRole("dialog").getByRole("button", { name: "Clear" }).press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(() => focusIsOnGrid(page)).toBe(true);

  await page.getByTestId("apply-filter").click();
  await expectAnnounced(page, "Filter applied to City");
  expect(pageErrors).toEqual([]);
});

test("Alt+L reaches a column whose header is scrolled out of the window", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  await page.getByTestId("use-wide-columns").click();
  await expect(headerCell(page, 40)).toHaveCount(0);
  await cell(page, 0, NAME).click();
  await scrollBody(page, 0, 6_000);
  await expect(headerCell(page, NAME)).toHaveCount(0);

  await page.keyboard.press("Alt+KeyL");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect.poll(() => focusIsInPopup(page)).toBe(true);
  await expect(headerCell(page, NAME)).toBeInViewport();
  expect(pageErrors).toEqual([]);
});

test("Alt+P cycles the pin and the active cell follows its column", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  await cell(page, 0, CITY).click();
  for (const [pinned, message] of [
    ["start", "City pinned left"],
    ["end", "City pinned right"],
    [null, "City unpinned"],
  ] as const) {
    await page.keyboard.press("Alt+KeyP");
    await expect.poll(() => pinOf(page, "city")).toBe(pinned);
    await expectAnnounced(page, message);
  }
  await expect.poll(() => activeCell(page)).toEqual({ row: 0, col: CITY });
  expect(pageErrors).toEqual([]);
});

test("Alt+P starts from the physical left in RTL too", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  await page.getByTestId("toggle-rtl").click();
  await expect(page.locator(".gp-grid-container")).toHaveCSS("direction", "rtl");
  await cell(page, 0, NAME).click();
  await page.keyboard.press("Alt+KeyP");
  await expect.poll(() => pinOf(page, "name")).toBe("end");
  await expectAnnounced(page, "Name pinned left");
  expect(pageErrors).toEqual([]);
});

test("the live region stays mounted and each message replaces its content", async ({ page }, testInfo) => {
  const pageErrors = await openFixture(page, testInfo.project.name);
  const live = page.locator('.gp-grid-container [role="status"]');
  await expect(live).toHaveCount(1);
  await expect(live).toHaveText("");
  const region = await live.elementHandle();
  await cell(page, 0, NAME).click();

  await page.keyboard.press("Alt+KeyO");
  await expectAnnounced(page, "Name sorted ascending");
  const message = await live.locator("span").elementHandle();
  await page.keyboard.press("Alt+KeyO");
  await expectAnnounced(page, "Name sorted descending");

  expect(await region?.evaluate((node) => node.isConnected)).toBe(true);
  expect(await message?.evaluate((node) => node.isConnected)).toBe(false);
  expect(pageErrors).toEqual([]);
});
