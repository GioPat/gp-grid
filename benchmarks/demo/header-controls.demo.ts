// benchmarks/demo/header-controls.demo.ts
// Show the default header, swap in a custom one that rearranges the built-in
// controls around its own icons, then sort and filter through it with the
// pointer and from the keyboard.

import {
  caption, cell, click, describeDemo, finish, hover, openDemo, pause, pressControl, test,
} from "./helpers";

const NAME = 1;

test("header-controls", async ({ page }, testInfo) => {
  describeDemo(testInfo, {
    scope: "header-controls",
    title: "Composable header controls",
    summary: "A custom header keeps the built-in pin, sort and filter controls and decides where each one goes.",
    talkingPoints: [
      "the default header is built from the same four controls a custom renderer receives",
      "a control keeps its accessible name, state and popup wherever it is placed, even around a custom icon",
      "Alt+O, Alt+L and Alt+P sort, filter and pin the active column without leaving the keyboard",
      "the sort state lives on the column header itself, so any indicator stays accessible",
    ],
    keywords: ["header controls", "header renderer", "custom header", "icons", "aria-sort", "keyboard", "shortcuts", "announcements"],
  });
  const pageErrors = await openDemo(page, testInfo);
  const nameHeader = page.locator(".gp-grid-header-cell", { hasText: "Name" }).first();

  await caption(page, "The default header: pin, label, sort, filter");
  await hover(page, nameHeader);
  await pause(1000);

  await caption(page, "A custom header rearranges the same controls");
  await pressControl(page, "Custom headers");
  await pause(1300);

  await caption(page, "They still sort and filter");
  await click(page, nameHeader.locator(".gp-grid-header-text"));
  await pause(900);
  await click(page, nameHeader.locator(".gp-grid-filter-icon"));
  await pause(1500);
  await click(page, nameHeader.locator(".gp-grid-filter-icon"));
  await pause(600);

  await caption(page, "Alt+O sorts from the keyboard");
  await click(page, cell(page, 2, NAME));
  await page.keyboard.press("Alt+KeyO");
  await pause(1200);

  await caption(page, "Alt+L opens the filter, ready to type");
  await page.keyboard.press("Alt+KeyL");
  await pause(900);
  await page.keyboard.type("Mario", { delay: 110 });
  await pause(1200);
  await page.keyboard.press("Escape");
  await pause(500);

  await finish(page, pageErrors);
});
