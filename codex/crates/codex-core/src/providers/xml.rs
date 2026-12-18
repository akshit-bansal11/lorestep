//! Just enough XML reading for the one-value-per-tag files stores leave next to their games.

/// The trimmed text of the first `<tag>…</tag>`; `None` when absent or empty.
pub(crate) fn xml_text<'a>(xml: &'a str, tag: &str) -> Option<&'a str> {
    let rest = &xml[xml.find(&format!("<{tag}>"))? + tag.len() + 2..];
    let text = rest[..rest.find(&format!("</{tag}>"))?].trim();
    (!text.is_empty()).then_some(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_of_first_tag() {
        assert_eq!(xml_text("<a><b> 1 </b><b>2</b></a>", "b"), Some("1"));
    }

    #[test]
    fn absent_unclosed_or_empty_tag_is_none() {
        assert_eq!(xml_text("<a></a>", "b"), None);
        assert_eq!(xml_text("<b>1", "b"), None);
        assert_eq!(xml_text("<b> </b>", "b"), None);
    }
}
