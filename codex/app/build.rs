fn main() {
    let commands = &[
        "get_library",
        "rescan",
        "launch_game",
        "get_setting",
        "set_setting",
        "get_folders",
        "create_folder",
        "rename_folder",
        "move_folder",
        "delete_folder",
        "set_folder_membership",
        "set_rating",
        "set_hidden",
        "pick_game_file",
        "add_custom_game",
        "get_custom_game",
        "update_custom_game",
        "remove_custom_game",
        "set_cover",
        "reset_cover",
    ];
    let attrs = tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(commands));
    if let Err(e) = tauri_build::try_build(attrs) {
        panic!("tauri build failed: {e:#}");
    }
}
