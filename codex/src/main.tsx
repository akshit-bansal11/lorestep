import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/shell.css";
import "@/styles/nav-rail.css";
import "@/styles/grid.css";
import "@/styles/detail-pane.css";
import "@/styles/run-check.css";
import "@/styles/info.css";
import "@/styles/folder-tree.css";
import "@/styles/folder-toolbar.css";
import "@/styles/table.css";
import "@/styles/command-bar.css";
import "@/styles/game-actions.css";
import "@/styles/custom-dialog.css";
import "@/styles/sign-in.css";
import AuthGate from "@/components/auth/AuthGate";
import { installNativeShell } from "@/lib/shell/native-shell";

installNativeShell();

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <AuthGate />
    </StrictMode>,
  );
}
