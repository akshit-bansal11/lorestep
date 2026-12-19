//! Base64 (RFC 4648) in the two alphabets Codex meets: standard (`+`, `/`) for Epic's catalog
//! cache, URL-safe (`-`, `_`) for PKCE and JWTs.

const STANDARD: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const URL_SAFE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/// Which characters stand for 62 and 63.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Alphabet {
    Standard,
    UrlSafe,
}

impl Alphabet {
    fn table(self) -> &'static [u8; 64] {
        match self {
            Self::Standard => STANDARD,
            Self::UrlSafe => URL_SAFE,
        }
    }
}

/// `bytes` in `alphabet`, with `=` padding when `pad`.
pub(crate) fn encode(bytes: &[u8], alphabet: Alphabet, pad: bool) -> String {
    let table = alphabet.table();
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = chunk
            .iter()
            .enumerate()
            .fold(0_u32, |n, (i, &b)| n | u32::from(b) << (16 - 8 * i));
        for i in 0..=chunk.len() {
            out.push(char::from(table[(n >> (18 - 6 * i)) as usize & 63]));
        }
        if pad {
            out.extend(std::iter::repeat_n('=', 3 - chunk.len()));
        }
    }
    out
}

/// `text` decoded from `alphabet`; ASCII whitespace is skipped and `=` padding is optional.
/// `None` on any other byte (the other alphabet's 62 and 63 included), on data after padding,
/// or on a dangling single character.
pub(crate) fn decode(text: &[u8], alphabet: Alphabet) -> Option<Vec<u8>> {
    let table = alphabet.table();
    let mut out = Vec::with_capacity(text.len() / 4 * 3);
    let (mut acc, mut bits, mut padded) = (0_u32, 0_u32, false);
    for &b in text {
        let value = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            _ if b == table[62] => 62,
            _ if b == table[63] => 63,
            b'=' => {
                padded = true;
                continue;
            }
            _ if b.is_ascii_whitespace() => continue,
            _ => return None,
        };
        if padded {
            return None;
        }
        acc = (acc << 6) | u32::from(value);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits).to_le_bytes()[0]);
            acc &= (1 << bits) - 1;
        }
    }
    (bits < 6).then_some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc_4648_vectors_encode_in_both_alphabets() {
        let vectors = [
            ("", ""),
            ("f", "Zg=="),
            ("fo", "Zm8="),
            ("foo", "Zm9v"),
            ("foob", "Zm9vYg=="),
            ("fooba", "Zm9vYmE="),
            ("foobar", "Zm9vYmFy"),
        ];
        for (plain, encoded) in vectors {
            assert_eq!(encode(plain.as_bytes(), Alphabet::Standard, true), encoded);
            assert_eq!(
                encode(plain.as_bytes(), Alphabet::UrlSafe, false),
                encoded.trim_end_matches('=')
            );
        }
    }

    #[test]
    fn url_safe_uses_dash_and_underscore_and_no_padding() {
        let bytes = [0xfb, 0xff, 0xbf];
        assert_eq!(encode(&bytes, Alphabet::Standard, true), "+/+/");
        assert_eq!(encode(&bytes, Alphabet::UrlSafe, false), "-_-_");
        assert_eq!(decode(b"-_-_", Alphabet::UrlSafe), Some(bytes.to_vec()));
        assert_eq!(decode(b"-_-_", Alphabet::Standard), None);
        assert_eq!(decode(b"+/+/", Alphabet::UrlSafe), None);
    }

    #[test]
    fn round_trips_with_and_without_padding_and_whitespace() {
        for text in ["", "a", "ab", "abc", "abcd", "Test catalog ~?>"] {
            let encoded = encode(text.as_bytes(), Alphabet::Standard, true);
            let unpadded = encoded.trim_end_matches('=');
            let wrapped = format!(
                "{}\r\n{}\n",
                &encoded[..encoded.len() / 2],
                &encoded[encoded.len() / 2..]
            );

            for input in [encoded.as_str(), unpadded, wrapped.as_str()] {
                assert_eq!(
                    decode(input.as_bytes(), Alphabet::Standard).as_deref(),
                    Some(text.as_bytes())
                );
            }
        }
        assert_eq!(decode(b"TWFu", Alphabet::Standard), Some(b"Man".to_vec()));
    }

    #[test]
    fn rejects_bad_bytes_data_after_padding_and_a_dangling_char() {
        assert_eq!(decode(b"TW!u", Alphabet::Standard), None);
        assert_eq!(decode(b"TQ==TQ==", Alphabet::Standard), None);
        assert_eq!(decode(b"TWFuT", Alphabet::Standard), None);
    }
}
