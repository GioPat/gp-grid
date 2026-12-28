import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

// The preset aliases react and react-dom to preact/compat.
export default defineConfig({
  plugins: [preact()],
  build: {
    sourcemap: true,
  },
  resolve: {
    // @gp-grid/react and the vite-react sources live outside this package, so
    // the aliased imports have to resolve to this package's copy of Preact.
    dedupe: ["preact"],
  },
  server: {
    allowedHosts: true,
  },
});
