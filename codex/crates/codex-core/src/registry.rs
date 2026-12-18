//! Reading values installers leave in the registry. A missing key or value is `None`/empty, never an error.

use std::io;

use winreg::RegKey;
use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};

pub enum Hive {
    CurrentUser,
    LocalMachine,
}

fn open(hive: &Hive, subkey: &str) -> io::Result<Option<RegKey>> {
    let root = RegKey::predef(match hive {
        Hive::CurrentUser => HKEY_CURRENT_USER,
        Hive::LocalMachine => HKEY_LOCAL_MACHINE,
    });
    match root.open_subkey(subkey) {
        Ok(key) => Ok(Some(key)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

/// The `REG_SZ` value `value` under `<hive>\<subkey>`; `Ok(None)` when the key or value does not exist.
pub fn read_string(hive: Hive, subkey: &str, value: &str) -> io::Result<Option<String>> {
    let Some(key) = open(&hive, subkey)? else {
        return Ok(None);
    };
    match key.get_value::<String, _>(value) {
        Ok(v) => Ok(Some(v)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

/// Names of the direct subkeys of `<hive>\<subkey>`; empty when the key does not exist.
pub fn subkey_names(hive: Hive, subkey: &str) -> io::Result<Vec<String>> {
    match open(&hive, subkey)? {
        Some(key) => key.enum_keys().collect(),
        None => Ok(Vec::new()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A throwaway key under HKCU, deleted on drop so a failed assertion still cleans up.
    struct TestKey {
        path: String,
    }

    impl TestKey {
        fn new(name: &str) -> io::Result<Self> {
            let path = format!(
                r"Software\LorestepCodexTest-{}\{name}",
                std::process::id()
            );
            let root = RegKey::predef(HKEY_CURRENT_USER);
            let (key, _) = root.create_subkey(&path)?;
            key.set_value("Alpha", &"one")?;
            key.set_value("Beta", &"two")?;
            key.create_subkey("ChildA")?;
            key.create_subkey("ChildB")?;
            Ok(Self { path })
        }
    }

    impl Drop for TestKey {
        fn drop(&mut self) {
            let parent = self.path.split('\\').take(2).collect::<Vec<_>>().join("\\");
            // Best effort: nothing useful to do if cleanup fails inside drop.
            let _ = RegKey::predef(HKEY_CURRENT_USER).delete_subkey_all(parent);
        }
    }

    #[test]
    fn read_string_existing_value_returns_it() -> io::Result<()> {
        let key = TestKey::new("read-existing")?;
        let got = read_string(Hive::CurrentUser, &key.path, "Beta")?;
        assert_eq!(got, Some("two".to_string()));
        Ok(())
    }

    #[test]
    fn read_string_missing_value_returns_none() -> io::Result<()> {
        let key = TestKey::new("read-missing-value")?;
        let got = read_string(Hive::CurrentUser, &key.path, "Nope")?;
        assert_eq!(got, None);
        Ok(())
    }

    #[test]
    fn read_string_missing_key_returns_none() -> io::Result<()> {
        let path = format!(r"Software\LorestepCodexTest-{}\absent", std::process::id());
        let got = read_string(Hive::CurrentUser, &path, "Alpha")?;
        assert_eq!(got, None);
        Ok(())
    }

    #[test]
    fn subkey_names_lists_direct_subkeys() -> io::Result<()> {
        let key = TestKey::new("subkeys")?;
        let mut got = subkey_names(Hive::CurrentUser, &key.path)?;
        got.sort();
        assert_eq!(got, vec!["ChildA".to_string(), "ChildB".to_string()]);
        Ok(())
    }

    #[test]
    fn subkey_names_missing_key_is_empty() -> io::Result<()> {
        let path = format!(r"Software\LorestepCodexTest-{}\absent2", std::process::id());
        let got = subkey_names(Hive::CurrentUser, &path)?;
        assert!(got.is_empty());
        Ok(())
    }
}
