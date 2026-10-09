import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { isDesktop } from "@/services/window";
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist-mono/400.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@/styles/index.css";
import App from "./App";

// In a browser there is no native window, so the app draws a desktop behind itself.
if (!isDesktop()) document.documentElement.classList.add("is-browser");
else if ("opalineHost" in window) document.documentElement.classList.add("is-electron");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
