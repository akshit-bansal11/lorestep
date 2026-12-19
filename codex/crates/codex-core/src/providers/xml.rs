//! Just enough XML reading for the one-value-per-tag files stores leave next to their games.

/// The trimmed text of the first `<tag>…</tag>`; `None` when absent or empty.
pub(crate) fn xml_text<'a>(xml: &'a str, tag: &str) -> Option<&'a str> {
    let rest = &xml[xml.find(&format!("<{tag}>"))? + tag.len() + 2..];
    let text = rest[..rest.find(&format!("</{tag}>"))?].trim();
    (!text.is_empty()).then_some(text)
}

/// The value of `attr` on the first `<tag …>` element, e.g. `Id` on `<Application Id="Game">`.
pub(crate) fn xml_attr<'a>(xml: &'a str, tag: &str, attr: &str) -> Option<&'a str> {
    let open = format!("<{tag}");
    let mut from = 0;
    while let Some(at) = xml[from..].find(&open) {
        let rest = &xml[from + at + open.len()..];
        from += at + open.len();
        if !rest.starts_with(char::is_whitespace) {
            continue;
        }
        let head = &rest[..rest.find('>')?];
        let value = &head[head.find(&format!(" {attr}=\""))? + attr.len() + 3..];
        return Some(&value[..value.find('"')?]);
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_of_first_tag() {
        assert_eq!(xml_text("<a><b> 1 </b><b>2</b></a>", "b"), Some("1"));
    }

    #[test]
    fn attribute_of_first_matching_element() {
        let xml = r#"<Applications><Application Id="Game" Executable="a.exe"/></Applications>"#;
        assert_eq!(xml_attr(xml, "Application", "Id"), Some("Game"));
        assert_eq!(xml_attr(xml, "Application", "Executable"), Some("a.exe"));
    }

    #[test]
    fn attribute_lookup_ignores_longer_tag_and_attribute_names() {
        let xml = r#"<Applications Id="x"><Application EntryId="y" Id="z">"#;
        assert_eq!(xml_attr(xml, "Application", "Id"), Some("z"));
        assert_eq!(xml_attr(xml, "Application", "Missing"), None);
    }

    #[test]
    fn absent_unclosed_or_empty_tag_is_none() {
        assert_eq!(xml_text("<a></a>", "b"), None);
        assert_eq!(xml_text("<b>1", "b"), None);
        assert_eq!(xml_text("<b> </b>", "b"), None);
    }
}
