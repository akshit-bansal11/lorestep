import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/shell.css";
import "@/styles/sidebar.css";
import "@/styles/grid.css";
import "@/styles/action-bar.css";
import "@/styles/folder-tree.css";
import "@/styles/folder-toolbar.css";
import "@/styles/table.css";
import "@/styles/browse-bar.css";
import "@/styles/game-actions.css";
import App from "./App";

// The WebView default menu ("Save image as", "Inspect") is browser chrome, not part of the app.
document.addEventListener("contextmenu", (event) => event.preventDefault());

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
