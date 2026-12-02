// Must stay first: polyfills for older browsers (Chrome 103) before any app code runs.
import "./lib/legacyPolyfills";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { registerAppUpdates } from "@/lib/appUpdate";
import "./index.css";

registerAppUpdates();

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
