//! `application/x-www-form-urlencoded` (WHATWG URL standard): the authorize URL's query, token
//! request bodies, and the loopback callback's query.

const HEX: &[u8; 16] = b"0123456789ABCDEF";

/// `pairs` as `name=value&name=value`. Every byte outside `A-Z a-z 0-9 - . _ ~` is
/// percent-encoded, so the output is safe in a URL query and in a form body alike.
pub fn encode(pairs: &[(&str, &str)]) -> String {
    let mut out = String::new();
    for (i, (name, value)) in pairs.iter().enumerate() {
        if i > 0 {
            out.push('&');
        }
        push_encoded(&mut out, name);
        out.push('=');
        push_encoded(&mut out, value);
    }
    out
}

fn push_encoded(out: &mut String, s: &str) {
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || b"-._~".contains(&b) {
            out.push(char::from(b));
        } else {
            out.push('%');
            out.push(char::from(HEX[usize::from(b >> 4)]));
            out.push(char::from(HEX[usize::from(b & 15)]));
        }
    }
}

/// The pairs of `query` (without its `?`), decoded, in order; empty segments are skipped.
/// `None` on a broken `%` escape or a value that is not UTF-8.
pub fn decode(query: &str) -> Option<Vec<(String, String)>> {
    query
        .split('&')
        .filter(|segment| !segment.is_empty())
        .map(|segment| {
            let (name, value) = segment.split_once('=').unwrap_or((segment, ""));
            Some((decode_component(name)?, decode_component(value)?))
        })
        .collect()
}

fn decode_component(s: &str) -> Option<String> {
    let mut out = Vec::with_capacity(s.len());
    let mut bytes = s.bytes();
    while let Some(b) = bytes.next() {
        match b {
            b'+' => out.push(b' '),
            b'%' => {
                let hi = char::from(bytes.next()?).to_digit(16)?;
                let lo = char::from(bytes.next()?).to_digit(16)?;
                out.push(u8::try_from(hi * 16 + lo).ok()?);
            }
            _ => out.push(b),
        }
    }
    String::from_utf8(out).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_reserved_characters_and_spaces() {
        assert_eq!(
            encode(&[
                ("scope", "openid email offline_access"),
                ("redirect_uri", "http://127.0.0.1:5000/callback"),
                ("x", "a+b&c=d~é"),
            ]),
            "scope=openid%20email%20offline_access\
             &redirect_uri=http%3A%2F%2F127.0.0.1%3A5000%2Fcallback\
             &x=a%2Bb%26c%3Dd~%C3%A9"
        );
    }

    #[test]
    fn decode_reverses_encode_and_reads_plus_as_space() {
        let pairs = [("a b", "c&d=e"), ("é", ""), ("k", "~-._")];
        let decoded = decode(&encode(&pairs)).unwrap();
        let expected: Vec<(String, String)> = pairs
            .iter()
            .map(|(k, v)| ((*k).to_owned(), (*v).to_owned()))
            .collect();
        assert_eq!(decoded, expected);
        assert_eq!(
            decode("a=1+2&&b").unwrap(),
            [
                ("a".to_owned(), "1 2".to_owned()),
                ("b".to_owned(), String::new())
            ]
        );
    }

    #[test]
    fn broken_escapes_and_bad_utf8_are_refused() {
        for query in ["a=%", "a=%4", "a=%zz", "a=%ff", "%e9=1"] {
            assert_eq!(decode(query), None, "{query}");
        }
    }
}
