//! Lorestep Codex desktop app: a thin Tauri shell over `codex-core`.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{WebviewUrl, WebviewWindowBuilder};

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title(codex_core::APP_NAME)
                .inner_size(1100.0, 720.0)
                .min_inner_size(800.0, 520.0)
                .center()
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Lorestep Codex failed to start");
}
