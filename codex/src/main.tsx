import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/shell.css";
import "@/styles/nav-rail.css";
import "@/styles/grid.css";
import "@/styles/detail-pane.css";
import "@/styles/folder-tree.css";
import "@/styles/folder-toolbar.css";
import "@/styles/table.css";
import "@/styles/command-bar.css";
import "@/styles/game-actions.css";
import "@/styles/custom-dialog.css";
import { installNativeShell } from "@/lib/shell/native-shell";
import App from "./App";

installNativeShell();

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
