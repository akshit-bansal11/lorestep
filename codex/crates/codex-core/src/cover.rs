//! The user's own cover images: checked, then copied into Codex's covers folder.
use std::fs::{self, File};
use std::io::Read;
use std::path::{Component, Path, PathBuf};

use crate::error::{CoreError, UserError};
use crate::game::Game;
use crate::library::Library;

/// Largest cover Codex accepts: 20 MB.
pub const MAX_COVER_BYTES: u64 = 20 * 1024 * 1024;

/// The extension for a PNG, JPEG or WebP, judged by its first bytes and never by its name.
pub fn sniff(head: &[u8]) -> Option<&'static str> {
    if head.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]) {
        Some("png")
    } else if head.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("jpg")
    } else if head.len() >= 12 && &head[..4] == b"RIFF" && &head[8..12] == b"WEBP" {
        Some("webp")
    } else {
        None
    }
}

fn io_err(path: &Path, source: std::io::Error) -> CoreError {
    CoreError::Io {
        path: path.to_path_buf(),
        source,
    }
}

/// Copies `src` to `<covers_dir>\<game_id>.<ext>` through a temp file and a rename, so a
/// crash never leaves half an image under the final name. `src` is only read.
pub fn import(src: &Path, covers_dir: &Path, game_id: i64) -> Result<PathBuf, CoreError> {
    if !src.is_absolute() || !src.is_file() {
        return Err(UserError::GamePathInvalid.into());
    }
    let mut bytes = Vec::new();
    File::open(src)
        .and_then(|f| f.take(MAX_COVER_BYTES + 1).read_to_end(&mut bytes))
        .map_err(|e| io_err(src, e))?;
    if bytes.len() as u64 > MAX_COVER_BYTES {
        return Err(UserError::CoverTooLarge.into());
    }
    let ext = sniff(&bytes).ok_or(UserError::CoverNotImage)?;
    fs::create_dir_all(covers_dir).map_err(|e| io_err(covers_dir, e))?;
    let target = covers_dir.join(format!("{game_id}.{ext}"));
    let temp = covers_dir.join(format!("{game_id}.{ext}.tmp"));
    fs::write(&temp, &bytes).map_err(|e| io_err(&temp, e))?;
    if let Err(e) = fs::rename(&temp, &target) {
        let _ = fs::remove_file(&temp);
        return Err(io_err(&target, e));
    }
    Ok(target)
}

/// Deletes a cover Codex copied. A path outside `covers_dir`, or one with a `..` or `.` step that
/// could climb out of it, is never touched.
pub fn discard(covers_dir: &Path, path: &str) {
    let path = Path::new(path);
    let plain = path
        .components()
        .all(|c| !matches!(c, Component::ParentDir | Component::CurDir));
    if plain && path.starts_with(covers_dir) {
        let _ = fs::remove_file(path);
    }
}

fn old_cover(library: &Library, id: i64) -> Result<Option<String>, CoreError> {
    let game = library.game(id)?.ok_or(UserError::GameNotFound)?;
    Ok(game.custom_cover_path)
}

/// Makes the image at `src` the cover of game `id`. A previous cover under another extension goes.
pub fn set(library: &Library, id: i64, src: &Path, covers_dir: &Path) -> Result<Game, CoreError> {
    let old = old_cover(library, id)?;
    let target = import(src, covers_dir, id)?;
    let game = library.set_custom_cover(id, Some(target.to_string_lossy().as_ref()))?;
    if let Some(old) = old.filter(|o| Path::new(o) != target) {
        discard(covers_dir, &old);
    }
    Ok(game)
}

/// Back to the store's cover.
pub fn reset(library: &Library, id: i64, covers_dir: &Path) -> Result<Game, CoreError> {
    let old = old_cover(library, id)?;
    let game = library.set_custom_cover(id, None)?;
    if let Some(old) = old {
        discard(covers_dir, &old);
    }
    Ok(game)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::custom::CustomFields;

    const PNG: [u8; 12] = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];

    fn image(dir: &Path, name: &str, bytes: &[u8]) -> PathBuf {
        let path = dir.join(name);
        fs::write(&path, bytes).unwrap();
        path
    }

    fn webp() -> Vec<u8> {
        let mut b = b"RIFF".to_vec();
        b.extend([0, 0, 0, 0]);
        b.extend(b"WEBPVP8 ");
        b
    }

    #[test]
    fn magic_bytes_pick_the_extension_not_the_name() {
        assert_eq!(sniff(&PNG), Some("png"));
        assert_eq!(sniff(&[0xFF, 0xD8, 0xFF, 0xE0, 0, 0]), Some("jpg"));
        assert_eq!(sniff(&webp()), Some("webp"));
        assert_eq!(sniff(b"GIF89a......"), None);
        assert_eq!(sniff(b"RIFF....WAVE"), None);
        assert_eq!(sniff(b""), None);
    }

    #[test]
    fn a_renamed_non_image_is_refused() {
        let src = tempfile::tempdir().unwrap();
        let covers = tempfile::tempdir().unwrap();
        let fake = image(src.path(), "cover.png", b"MZ not an image at all");

        let result = import(&fake, covers.path(), 1);

        assert!(matches!(
            result,
            Err(CoreError::User(UserError::CoverNotImage))
        ));
        assert_eq!(fs::read_dir(covers.path()).unwrap().count(), 0);
    }

    #[test]
    fn a_cover_over_20_mb_is_refused() {
        let src = tempfile::tempdir().unwrap();
        let covers = tempfile::tempdir().unwrap();
        let mut big = PNG.to_vec();
        big.resize(usize::try_from(MAX_COVER_BYTES).unwrap() + 1, 0);
        let path = image(src.path(), "big.png", &big);

        let result = import(&path, covers.path(), 1);

        assert!(matches!(
            result,
            Err(CoreError::User(UserError::CoverTooLarge))
        ));
    }

    #[test]
    fn import_copies_under_the_game_id_and_leaves_no_temp_file() {
        let src = tempfile::tempdir().unwrap();
        let covers = tempfile::tempdir().unwrap();
        let path = image(src.path(), "any-name.bin", &PNG);

        let target = import(&path, covers.path(), 7).unwrap();

        assert_eq!(target, covers.path().join("7.png"));
        assert_eq!(fs::read(&target).unwrap(), PNG);
        assert!(path.exists());
        assert_eq!(fs::read_dir(covers.path()).unwrap().count(), 1);
    }

    fn library_with_custom() -> (Library, i64, tempfile::TempDir) {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("game.exe");
        fs::write(&exe, b"x").unwrap();
        let lib = Library::open_in_memory().unwrap();
        let game = lib
            .add_custom(&CustomFields {
                title: "Mine".to_owned(),
                path: exe.to_string_lossy().into_owned(),
                args: String::new(),
                work_dir: String::new(),
            })
            .unwrap();
        (lib, game.id, dir)
    }

    #[test]
    fn set_stores_the_path_and_a_new_extension_removes_the_old_file() {
        let (lib, id, dir) = library_with_custom();
        let covers = tempfile::tempdir().unwrap();
        let png = image(dir.path(), "a.png", &PNG);
        let jpg = image(dir.path(), "b.jpg", &[0xFF, 0xD8, 0xFF, 0xE0]);

        let first = set(&lib, id, &png, covers.path()).unwrap();
        let second = set(&lib, id, &jpg, covers.path()).unwrap();

        assert_eq!(
            first.custom_cover_path.as_deref(),
            Some(covers.path().join(format!("{id}.png")).to_str().unwrap())
        );
        assert_eq!(
            second.custom_cover_path.as_deref(),
            Some(covers.path().join(format!("{id}.jpg")).to_str().unwrap())
        );
        assert!(second.custom_cover_rev.is_some());
        assert!(!covers.path().join(format!("{id}.png")).exists());
    }

    #[test]
    fn reset_clears_the_column_and_deletes_the_copy_only() {
        let (lib, id, dir) = library_with_custom();
        let covers = tempfile::tempdir().unwrap();
        let png = image(dir.path(), "a.png", &PNG);
        set(&lib, id, &png, covers.path()).unwrap();

        let game = reset(&lib, id, covers.path()).unwrap();

        assert_eq!(game.custom_cover_path, None);
        assert_eq!(fs::read_dir(covers.path()).unwrap().count(), 0);
        assert!(png.exists());
    }

    #[test]
    fn discard_refuses_a_dotdot_path_that_climbs_out() {
        let outside = tempfile::tempdir().unwrap();
        let covers = tempfile::tempdir().unwrap();
        let keep = image(outside.path(), "keep.png", &PNG);
        let sneaky = covers
            .path()
            .join("..")
            .join(outside.path().file_name().unwrap());
        let sneaky = sneaky.join("keep.png");

        discard(covers.path(), &sneaky.to_string_lossy());

        assert!(keep.exists());
    }

    #[test]
    fn discard_never_deletes_outside_the_covers_folder() {
        let outside = tempfile::tempdir().unwrap();
        let covers = tempfile::tempdir().unwrap();
        let keep = image(outside.path(), "keep.png", &PNG);

        discard(covers.path(), &keep.to_string_lossy());

        assert!(keep.exists());
    }
}
