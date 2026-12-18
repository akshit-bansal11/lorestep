//! Folder value types shared by the library and the UI.
use serde::Serialize;

use crate::error::UserError;

pub const MAX_FOLDER_NAME: usize = 64;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Folder {
    pub id: i64,
    pub parent_id: Option<i64>,
    pub name: String,
    pub position: f64,
}

/// One tick of the folder checklist: `game_id` is in `folder_id`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Membership {
    pub folder_id: i64,
    pub game_id: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct FoldersSnapshot {
    pub folders: Vec<Folder>,
    pub memberships: Vec<Membership>,
}

/// Trims; rejects empty, longer than 64 characters, or containing a control character.
pub fn clean_name(raw: &str) -> Result<String, UserError> {
    let name = raw.trim();
    if name.is_empty() {
        return Err(UserError::EmptyName);
    }
    if name.chars().count() > MAX_FOLDER_NAME {
        return Err(UserError::NameTooLong);
    }
    if name.chars().any(char::is_control) {
        return Err(UserError::NameInvalid);
    }
    Ok(name.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clean_name_trims_the_ends() {
        assert_eq!(clean_name("  Co-op \n").unwrap(), "Co-op");
    }

    #[test]
    fn clean_name_rejects_empty_and_blank() {
        assert_eq!(clean_name(""), Err(UserError::EmptyName));
        assert_eq!(clean_name("   "), Err(UserError::EmptyName));
    }

    #[test]
    fn clean_name_accepts_64_characters_and_rejects_65() {
        assert!(clean_name(&"é".repeat(64)).is_ok());
        assert_eq!(clean_name(&"é".repeat(65)), Err(UserError::NameTooLong));
    }

    #[test]
    fn clean_name_rejects_a_control_character_inside() {
        assert_eq!(clean_name("a\tb"), Err(UserError::NameInvalid));
    }
}
