// playgrounds/vite-react/src/demo-header.tsx
// The ID column's own header, and "Custom headers": the built-in controls rearranged around a data-type
// badge, with a filter icon of its own and no pin toggle.

import type { ReactHeaderRenderer } from "@gp-grid/react";

const TYPE_BADGES: Record<string, string> = {
  number: "#",
  text: "Aa",
  boolean: "?",
};

const Funnel = ({ filled }: { filled: boolean }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill={filled ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
  >
    <path d="M3 5h18l-7 8v6l-4 2v-8z" />
  </svg>
);

export const demoHeader: ReactHeaderRenderer = ({ controls, column, hasFilter }) => (
  <>
    {controls.filter({ icon: <Funnel filled={hasFilter} /> })}
    <span className="demo-header-type">{TYPE_BADGES[column.cellDataType] ?? "@"}</span>
    {controls.label()}
    {controls.sort()}
  </>
);

const KEY_PATH = "M14 2a8 8 0 0 0-7.7 10.3L2 16.6V22h5.4v-3h3v-3l1.3-1.3A8 8 0 1 0 14 2zm3 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4z";
const LENS_PATH = "M10 2a8 8 0 1 0 4.9 14.3l5.4 5.4 1.4-1.4-5.4-5.4A8 8 0 0 0 10 2zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12z";
const LOCK_PATH = "M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z";

const Glyph = ({ path }: { path: string }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);

/** Set on the ID column itself, so it wins over the grid-level "Custom headers". */
export const idHeader: ReactHeaderRenderer = ({ controls, sortDirection }) => (
  <>
    <span className="demo-id-header-key">
      <Glyph path={KEY_PATH} />
    </span>
    {controls.label()}
    <span className="gp-grid-header-icons">
      {sortDirection && controls.sort()}
      {controls.filter({ icon: <Glyph path={LENS_PATH} /> })}
      {controls.pin({ icon: <Glyph path={LOCK_PATH} /> })}
    </span>
  </>
);
