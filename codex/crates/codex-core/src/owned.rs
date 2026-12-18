//! Readers for games the user owns, installed or not.

pub mod epic_catalog;
pub mod galaxy;

/// `url`, trimmed, when it is an `https://` URL; anything else is dropped so the UI only loads secure images.
pub(crate) fn https_url(url: &str) -> Option<String> {
    let url = url.trim();
    (url.len() > "https://".len() && url.starts_with("https://")).then(|| url.to_owned())
}
