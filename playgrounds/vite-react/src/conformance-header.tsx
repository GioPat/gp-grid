// playgrounds/vite-react/src/conformance-header.tsx
// Custom header of the header-controls specs: the built-in controls
// rearranged around a marker, no pin, and a custom filter icon.

import type { ReactHeaderRenderer } from "@gp-grid/react";

export const conformanceHeader: ReactHeaderRenderer = ({ controls, columnId }) => (
  <>
    {controls.filter({ icon: <span data-testid="custom-funnel">F</span> })}
    <span data-testid="custom-header-mark">{columnId}</span>
    {controls.label()}
    {controls.sort()}
  </>
);
