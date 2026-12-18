//! The sign-in state machine. Pure: [`Status::next`] is the only way a status changes, and the
//! page sees each status as `auth://changed`. No status ever holds a token.

use serde::Serialize;

/// Where sign-in stands. The library opens only in `SignedIn` and `Offline`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "state", rename_all = "kebab-case")]
pub enum Status {
    /// The build has no OAuth client id; sign-in cannot start.
    Unconfigured,
    /// A refresh token is stored and is being tried at start-up.
    Checking,
    /// Nothing stored. `message` says why, when a sign-in just ended.
    SignedOut {
        message: Option<String>,
    },
    /// The browser is open; waiting for the loopback callback.
    SigningIn,
    SignedIn {
        email: String,
    },
    /// A refresh token is stored but Lorestep can't be reached; the library stays open.
    Offline {
        email: String,
    },
    /// The last sign-in failed; the page offers a retry.
    Error {
        message: String,
    },
}

/// Something that happened to the session.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Event {
    /// The user started a sign-in.
    Started,
    /// The sign-in finished.
    SignedIn { email: String },
    /// The sign-in failed.
    Failed { message: String },
    /// The user cancelled the sign-in, or denied it in the browser.
    Cancelled,
    /// A refresh worked.
    Refreshed { email: String },
    /// A refresh could not reach Lorestep (or Lorestep failed); the stored token is kept.
    Unreachable { email: String },
    /// Lorestep refused the stored token; it has been deleted.
    Ended { message: String },
    /// The user signed out.
    SignedOut,
}

impl Status {
    /// The status at start-up: `stored` is the email next to a stored refresh token, if any.
    pub fn initial(configured: bool, stored: Option<String>) -> Self {
        match (configured, stored) {
            (false, _) => Self::Unconfigured,
            (true, Some(_)) => Self::Checking,
            (true, None) => Self::SignedOut { message: None },
        }
    }

    /// True while there is a session behind the status: the library may open.
    pub fn opens_library(&self) -> bool {
        matches!(self, Self::SignedIn { .. } | Self::Offline { .. })
    }

    /// True while a stored refresh token is in play (start-up check, signed in, offline).
    fn has_session(&self) -> bool {
        matches!(
            self,
            Self::Checking | Self::SignedIn { .. } | Self::Offline { .. }
        )
    }

    /// The status after `event`. An event that does not fit the current status (a late answer
    /// from a sign-in the user already cancelled, say) changes nothing.
    pub fn next(&self, event: Event) -> Self {
        if *self == Self::Unconfigured {
            return Self::Unconfigured;
        }
        let signing_in = *self == Self::SigningIn;
        let idle = matches!(self, Self::SignedOut { .. } | Self::Error { .. });
        match event {
            Event::Started if idle => Self::SigningIn,
            Event::SignedIn { email } if signing_in => Self::SignedIn { email },
            Event::Failed { message } if signing_in => Self::Error { message },
            Event::Cancelled if signing_in => Self::SignedOut { message: None },
            Event::Refreshed { email } if self.has_session() => Self::SignedIn { email },
            Event::Unreachable { email } if self.has_session() => Self::Offline { email },
            Event::Ended { message } if self.has_session() => Self::SignedOut {
                message: Some(message),
            },
            Event::SignedOut => Self::SignedOut { message: None },
            _ => self.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn email() -> String {
        "ada@example.test".to_owned()
    }

    fn signed_in() -> Status {
        Status::SignedIn { email: email() }
    }

    #[test]
    fn start_up_follows_the_build_and_the_stored_token() {
        assert_eq!(Status::initial(false, Some(email())), Status::Unconfigured);
        assert_eq!(Status::initial(true, Some(email())), Status::Checking);
        assert_eq!(
            Status::initial(true, None),
            Status::SignedOut { message: None }
        );
    }

    #[test]
    fn a_sign_in_runs_from_signed_out_or_error_to_signed_in() {
        let out = Status::SignedOut { message: None };
        let waiting = out.next(Event::Started);
        assert_eq!(waiting, Status::SigningIn);
        assert_eq!(
            waiting.next(Event::SignedIn { email: email() }),
            signed_in()
        );
        let error = Status::Error {
            message: "x".to_owned(),
        };
        assert_eq!(error.next(Event::Started), Status::SigningIn);
    }

    #[test]
    fn a_sign_in_can_fail_or_be_cancelled() {
        let failed = Status::SigningIn.next(Event::Failed {
            message: "nope".to_owned(),
        });
        assert_eq!(
            failed,
            Status::Error {
                message: "nope".to_owned()
            }
        );
        assert_eq!(
            Status::SigningIn.next(Event::Cancelled),
            Status::SignedOut { message: None }
        );
    }

    #[test]
    fn late_sign_in_events_change_nothing() {
        let out = Status::SignedOut { message: None };
        assert_eq!(out.next(Event::SignedIn { email: email() }), out);
        assert_eq!(signed_in().next(Event::Started), signed_in());
        assert_eq!(Status::SigningIn.next(Event::Started), Status::SigningIn);
        assert_eq!(Status::Checking.next(Event::Started), Status::Checking);
    }

    #[test]
    fn refreshes_move_between_signed_in_and_offline() {
        let offline = Status::Offline { email: email() };
        assert_eq!(
            Status::Checking.next(Event::Unreachable { email: email() }),
            offline
        );
        assert_eq!(
            signed_in().next(Event::Unreachable { email: email() }),
            offline
        );
        assert_eq!(
            offline.next(Event::Refreshed { email: email() }),
            signed_in()
        );
        assert_eq!(
            Status::Checking.next(Event::Refreshed { email: email() }),
            signed_in()
        );
    }

    #[test]
    fn a_refused_token_signs_out_with_a_reason() {
        let ended = Event::Ended {
            message: "ended".to_owned(),
        };
        for from in [
            Status::Checking,
            signed_in(),
            Status::Offline { email: email() },
        ] {
            assert_eq!(
                from.next(ended.clone()),
                Status::SignedOut {
                    message: Some("ended".to_owned())
                }
            );
        }
        let out = Status::SignedOut { message: None };
        assert_eq!(out.next(Event::Refreshed { email: email() }), out);
    }

    #[test]
    fn sign_out_always_signs_out_and_unconfigured_never_moves() {
        for from in [
            Status::SigningIn,
            signed_in(),
            Status::Offline { email: email() },
        ] {
            assert_eq!(
                from.next(Event::SignedOut),
                Status::SignedOut { message: None }
            );
        }
        for event in [
            Event::Started,
            Event::SignedOut,
            Event::Refreshed { email: email() },
        ] {
            assert_eq!(Status::Unconfigured.next(event), Status::Unconfigured);
        }
    }

    #[test]
    fn only_signed_in_and_offline_open_the_library() {
        assert!(signed_in().opens_library());
        assert!(Status::Offline { email: email() }.opens_library());
        assert!(!Status::Checking.opens_library());
        assert!(!Status::SigningIn.opens_library());
    }

    #[test]
    fn the_page_sees_a_tagged_object() {
        let json = serde_json::to_value(Status::Offline { email: email() }).unwrap();
        assert_eq!(
            json,
            serde_json::json!({"state": "offline", "email": email()})
        );
        let json = serde_json::to_value(Status::SignedOut { message: None }).unwrap();
        assert_eq!(
            json,
            serde_json::json!({"state": "signed-out", "message": null})
        );
    }
}
