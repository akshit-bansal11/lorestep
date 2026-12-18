fn main() {
    let commands = &[
        "get_library",
        "rescan",
        "launch_game",
        "get_setting",
        "set_setting",
    ];
    let attrs = tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(commands));
    if let Err(e) = tauri_build::try_build(attrs) {
        panic!("tauri build failed: {e:#}");
    }
}
