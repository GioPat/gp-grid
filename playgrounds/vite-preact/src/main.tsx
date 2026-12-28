// Preact playground: renders the React playground's sources unchanged through
// preact/compat (see vite.config.ts), so @gp-grid/react is exercised exactly as
// a Preact user would consume it.
import { render } from "preact";
import "../../vite-react/src/index.css";
import "@gp-grid/react/dist/styles.css";
import "./preact.css";
import App, { type PlaygroundBrand } from "../../vite-react/src/App.tsx";
import { ConformanceApp } from "../../vite-react/src/ConformanceApp.tsx";
import preactLogo from "./assets/preact.svg";

const PREACT_BRAND: PlaygroundBrand = { name: "Preact", url: "https://preactjs.com", logo: preactLogo };

const isConformance = new URLSearchParams(window.location.search).has("conformance");

render(
  isConformance ? <ConformanceApp framework="preact" /> : <App brand={PREACT_BRAND} />,
  document.getElementById("root")!,
);
