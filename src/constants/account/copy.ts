/** Every string the account page shows, so wording is reviewed in one place (UX-12). */
export const ACCOUNT_COPY = {
  title: "Account",
  profile: {
    title: "Profile",
  },
  verify: {
    unverified: "Your email is not verified.",
    send: "Send code",
    again: "Send a new code",
    label: "Verification code",
    submit: "Verify",
    sending: "Sending…",
    verifying: "Verifying…",
    sent: "We sent a code to your email. It expires after a few minutes.",
    badCode: "Type the code from the email, digits only.",
    done: "Email verified.",
  },
  devices: {
    title: "Signed-in devices",
    body: "Each browser or extension signed in to your account. Signing one out ends its session at once.",
    unknown: "Unknown device",
    current: "This device",
    signedIn: "Signed in {created}, expires {expires}",
    signOut: "Sign out",
    signOutLabel: "Sign out {device}",
    signingOut: "Signing out…",
    none: "No other devices are signed in.",
    notFresh:
      "You signed in a while ago. Sign out and sign in again to see and manage your devices.",
    unavailable: "The device list did not load. Try again later.",
  },
  export: {
    title: "Export your data",
    body: "Download your profile, entries, streaming links, lists, list items and requests as one JSON file. Passwords and sign-in tokens are never included.",
    action: "Download JSON export",
  },
  erase: {
    title: "Delete account",
    body: "Permanently deletes your account, every entry, list and list item, and signs out every device. This cannot be undone and nothing is kept for restore. Export your data first if you want a copy.",
    label: "Type {email} to confirm",
    submit: "Delete account and all data",
    pending: "Deleting…",
  },
};
