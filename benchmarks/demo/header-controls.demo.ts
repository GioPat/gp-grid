// benchmarks/demo/header-controls.demo.ts
// Show the default header, swap in a custom one that rearranges the built-in
// controls around its own icons, then sort and filter through it.

import {
  caption, click, describeDemo, finish, hover, openDemo, pause, pressControl, test,
} from "./helpers";

test("header-controls", async ({ page }, testInfo) => {
  describeDemo(testInfo, {
    scope: "header-controls",
    title: "Composable header controls",
    summary: "A custom header keeps the built-in pin, sort and filter controls and decides where each one goes.",
    talkingPoints: [
      "the default header is built from the same four controls a custom renderer receives",
      "a control keeps its accessible name, state and popup wherever it is placed, even around a custom icon",
      "the sort state lives on the column header itself, so any indicator stays accessible",
    ],
    keywords: ["header controls", "header renderer", "custom header", "icons", "aria-sort"],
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

  await finish(page, pageErrors);
});
