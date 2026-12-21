// playgrounds/vite-react/src/demo-header.tsx
// "Custom headers": the built-in controls rearranged around a data-type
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
