import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/landing.css";
import "./styles/templates-page.css";
import "./styles/editor.css";
import "./styles/motion.css";
import "./styles/templates.css";
import "./styles/design-panel.css";
import "./styles/sections.css";
import "./styles/command-menu.css";
import "./styles/import.css";
import "./styles/portfolio.css";
import { mountApp } from "./ui/app";

const root = document.getElementById("app");
if (!root) throw new Error("Missing #app");
mountApp(root);

// Offline support: cache the app shell after the first visit. Production builds only.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Offline support is a bonus; the app works fine without it.
    });
  });
}
