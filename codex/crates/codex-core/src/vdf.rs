//! Hand-written Valve KeyValues (VDF) parser for Steam library and app manifests.

/// A KeyValues document. A map keeps its entries in file order and keeps duplicate keys.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Vdf {
    /// A scalar string value.
    Str(String),
    /// A map of key-value pairs in file order.
    Map(Vec<(String, Vdf)>),
}

/// Errors returned while parsing a Valve KeyValues (VDF) document.
#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum VdfError {
    /// Reached the end of input before a string, condition, or map closed.
    #[error("unexpected end of file")]
    UnexpectedEof,
    /// Encountered an unexpected character at the given byte offset.
    #[error("unexpected {found:?} at byte {offset}")]
    Unexpected {
        /// The unexpected character encountered.
        found: char,
        /// Zero-based byte offset of the character in the input.
        offset: usize,
    },
}

impl Vdf {
    /// The value of the first entry whose key matches, ASCII case-insensitive (Valve keys are).
    pub fn get(&self, key: &str) -> Option<&Vdf> {
        match self {
            Self::Str(_) => None,
            Self::Map(entries) => entries
                .iter()
                .find_map(|(k, v)| k.eq_ignore_ascii_case(key).then_some(v)),
        }
    }

    /// Returns the string slice if this value is [`Vdf::Str`].
    pub fn as_str(&self) -> Option<&str> {
        match self {
            Self::Str(value) => Some(value.as_str()),
            Self::Map(_) => None,
        }
    }

    /// A map's entries in file order; empty for a string.
    pub fn entries(&self) -> &[(String, Vdf)] {
        match self {
            Self::Str(_) => &[],
            Self::Map(entries) => entries.as_slice(),
        }
    }
}

/// Parses the whole text as the entries of an implicit root map.
pub fn parse(text: &str) -> Result<Vdf, VdfError> {
    let mut parser = Parser::new(text);
    parser.parse_entries(false).map(Vdf::Map)
}

struct Parser<'a> {
    src: &'a str,
    pos: usize,
}

impl<'a> Parser<'a> {
    fn new(src: &'a str) -> Self {
        let pos = if src.starts_with('\u{FEFF}') {
            '\u{FEFF}'.len_utf8()
        } else {
            0
        };
        Self { src, pos }
    }

    fn rest(&self) -> &'a str {
        self.src.get(self.pos..).unwrap_or("")
    }

    fn peek_char(&self) -> Option<char> {
        self.rest().chars().next()
    }

    fn next_char(&mut self) -> Option<(usize, char)> {
        let offset = self.pos;
        let ch = self.peek_char()?;
        self.pos = self.pos.saturating_add(ch.len_utf8());
        Some((offset, ch))
    }

    fn skip_ws_and_comments(&mut self) {
        loop {
            while self.peek_char().is_some_and(char::is_whitespace) {
                self.next_char();
            }
            if self.rest().starts_with("//") {
                while self.next_char().is_some_and(|(_, ch)| ch != '\n') {}
            } else {
                break;
            }
        }
    }

    fn skip_trailing_conditions(&mut self) -> Result<(), VdfError> {
        loop {
            self.skip_ws_and_comments();
            if self.peek_char() != Some('[') {
                return Ok(());
            }
            self.next_char();
            loop {
                match self.next_char() {
                    Some((_, ']')) => break,
                    Some(_) => {}
                    None => return Err(VdfError::UnexpectedEof),
                }
            }
        }
    }

    fn read_bare(&mut self) -> String {
        let start = self.pos;
        while self
            .peek_char()
            .is_some_and(|ch| !ch.is_whitespace() && !matches!(ch, '{' | '}' | '"'))
        {
            self.next_char();
        }
        self.src.get(start..self.pos).unwrap_or_default().to_owned()
    }

    fn read_quoted(&mut self) -> Result<String, VdfError> {
        self.next_char();
        let mut out = String::new();
        loop {
            match self.next_char() {
                None => return Err(VdfError::UnexpectedEof),
                Some((_, '"')) => return Ok(out),
                Some((_, '\\')) => match self.next_char() {
                    None => return Err(VdfError::UnexpectedEof),
                    Some((_, '\\')) => out.push('\\'),
                    Some((_, '"')) => out.push('"'),
                    Some((_, 'n')) => out.push('\n'),
                    Some((_, 't')) => out.push('\t'),
                    Some((_, other)) => {
                        out.push('\\');
                        out.push(other);
                    }
                },
                Some((_, ch)) => out.push(ch),
            }
        }
    }

    fn read_string(&mut self) -> Result<String, VdfError> {
        match self.peek_char() {
            Some('"') => self.read_quoted(),
            Some(_) => Ok(self.read_bare()),
            None => Err(VdfError::UnexpectedEof),
        }
    }

    fn parse_entries(&mut self, stop_on_rbrace: bool) -> Result<Vec<(String, Vdf)>, VdfError> {
        let mut entries = Vec::new();
        loop {
            self.skip_ws_and_comments();
            let Some(ch) = self.peek_char() else {
                return if stop_on_rbrace {
                    Err(VdfError::UnexpectedEof)
                } else {
                    Ok(entries)
                };
            };

            if ch == '}' {
                if stop_on_rbrace {
                    self.next_char();
                    return Ok(entries);
                }
                return Err(VdfError::Unexpected {
                    found: '}',
                    offset: self.pos,
                });
            }

            if ch == '{' {
                return Err(VdfError::Unexpected {
                    found: '{',
                    offset: self.pos,
                });
            }

            let key = self.read_string()?;
            self.skip_ws_and_comments();

            let value = match self.peek_char() {
                None => return Err(VdfError::UnexpectedEof),
                Some('}') => {
                    return Err(VdfError::Unexpected {
                        found: '}',
                        offset: self.pos,
                    });
                }
                Some('{') => {
                    self.next_char();
                    Vdf::Map(self.parse_entries(true)?)
                }
                Some(_) => Vdf::Str(self.read_string()?),
            };

            self.skip_trailing_conditions()?;
            entries.push((key, value));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nested_map_parsed_returns_inner_value() {
        let input = r#"
            "libraryfolders"
            {
                "0"
                {
                    "path" "C:\\FakeSteam"
                }
            }
        "#;

        let doc = parse(input).expect("valid nested map should parse");
        let path = doc
            .get("libraryfolders")
            .and_then(|folders| folders.get("0"))
            .and_then(|entry| entry.get("path"))
            .and_then(Vdf::as_str);

        assert_eq!(path, Some(r"C:\FakeSteam"));
    }

    #[test]
    fn escaped_path_in_quotes_unescapes_backslash() {
        let input = r#""path" "D:\\Lib""#;

        let doc = parse(input).expect("escaped path should parse");

        assert_eq!(doc.get("path").and_then(Vdf::as_str), Some(r"D:\Lib"));
    }

    #[test]
    fn line_comments_around_entries_are_skipped() {
        let input = "// header comment\n\"name\" \"Example\" // inline comment\n// trailing";

        let doc = parse(input).expect("comments should be skipped");

        assert_eq!(doc.get("name").and_then(Vdf::as_str), Some("Example"));
    }

    #[test]
    fn crlf_line_endings_parse_same_as_lf() {
        let lf = "\"AppState\"\n{\n\t\"appid\" \"1001\"\n\t\"name\" \"Synth\"\n}\n";
        let crlf = "\"AppState\"\r\n{\r\n\t\"appid\" \"1001\"\r\n\t\"name\" \"Synth\"\r\n}\r\n";

        let parsed_lf = parse(lf).expect("LF input should parse");
        let parsed_crlf = parse(crlf).expect("CRLF input should parse");

        assert_eq!(parsed_crlf, parsed_lf);
    }

    #[test]
    fn key_lookup_different_case_matches_first_entry() {
        let input = r#""AppState" { "InstallDir" "synth_dir" }"#;

        let doc = parse(input).expect("document should parse");
        let dir = doc
            .get("appstate")
            .and_then(|state| state.get("INSTALLDIR"))
            .and_then(Vdf::as_str);

        assert_eq!(dir, Some("synth_dir"));
    }

    #[test]
    fn duplicate_keys_in_map_both_kept_in_entries() {
        let input = "\"item\" \"first\"\n\"item\" \"second\"\n";

        let doc = parse(input).expect("duplicate keys should parse");

        assert_eq!(
            doc.entries(),
            &[
                ("item".to_owned(), Vdf::Str("first".to_owned())),
                ("item".to_owned(), Vdf::Str("second".to_owned())),
            ]
        );
        assert_eq!(doc.get("item").and_then(Vdf::as_str), Some("first"));
    }

    #[test]
    fn unterminated_brace_returns_unexpected_eof() {
        let input = "\"AppState\" { \"appid\" \"1001\"";

        let err = parse(input).expect_err("unterminated brace should fail");

        assert_eq!(err, VdfError::UnexpectedEof);
    }

    #[test]
    fn stray_closing_brace_returns_unexpected_error() {
        let input = "\"key\" \"val\" }";

        let err = parse(input).expect_err("stray brace should fail");

        assert_eq!(
            err,
            VdfError::Unexpected {
                found: '}',
                offset: 12,
            }
        );
    }

    #[test]
    fn empty_input_returns_empty_map() {
        let doc = parse("").expect("empty input should parse");

        assert_eq!(doc, Vdf::Map(Vec::new()));
        assert_eq!(doc.entries(), &[]);
    }

    #[test]
    fn bare_words_without_quotes_parse_as_strings_and_keys() {
        let input = "root { count 42 path C:/Games/Synth }";

        let doc = parse(input).expect("bare words should parse");
        let root = doc.get("root").expect("root map should exist");

        assert_eq!(root.get("count").and_then(Vdf::as_str), Some("42"));
        assert_eq!(
            root.get("path").and_then(Vdf::as_str),
            Some("C:/Games/Synth")
        );
    }

    #[test]
    fn utf8_bom_at_start_is_skipped() {
        let input = "\u{FEFF}\"key\" \"value\"";

        let doc = parse(input).expect("BOM-prefixed input should parse");

        assert_eq!(doc.get("key").and_then(Vdf::as_str), Some("value"));
    }

    #[test]
    fn trailing_condition_after_value_is_skipped() {
        let input = "\"os\" \"windows\" [$WIN32]\n\"arch\" \"64\"\n";

        let doc = parse(input).expect("trailing condition should be skipped");

        assert_eq!(doc.get("os").and_then(Vdf::as_str), Some("windows"));
        assert_eq!(doc.get("arch").and_then(Vdf::as_str), Some("64"));
    }
}
