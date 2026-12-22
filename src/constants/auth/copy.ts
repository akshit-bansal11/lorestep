/** Every string the auth screens show, so wording is reviewed in one place (UX-SPEC). */
export const AUTH_COPY = {
  signIn: {
    title: "Sign in",
    lead: "An account keeps a library of what you watch and play, with lists, on every device.",

    submit: "Sign in",
    pending: "Signing in…",
    done: "Signed in. Taking you to the site…",
    forgot: "Forgot your password?",
    switchPrompt: "No account yet?",
    switchLink: "Create one",
  },
  signUp: {
    title: "Create an account",
    lead: "Tracking on this site needs an account. The browser extension works without one."
,
    submit: "Create account",
    pending: "Creating account…",
    done: "Account created. Taking you to the site…",
    switchPrompt: "Already have an account?",
    switchLink: "Sign in",
  },
  resetRequest: {
    title: "Reset your password",
    lead: "Enter your email and we will send a link to choose a new password.",
    submit: "Send reset link",
    pending: "Sending…",
    done: "If that address has an account, a reset link is on its way. It expires in one hour.",
    unavailable: "Password reset by email is not available right now.",
    backPrompt: "Remembered it?",
    backLink: "Sign in",
  },
  resetNew: {
    title: "Choose a new password",
    lead: "Pick a password you do not use anywhere else.",
    submit: "Save new password",
    pending: "Saving…",
    done: "Password changed. Every other session was signed out.",
    doneLink: "Sign in with it",
    badLink: "This reset link is invalid or has expired. Request a new one below.",
  },
  fields: {
    name: "Name",
    email: "Email",
    password: "Password",
    newPassword: "New password",
    passwordHint: "At least {min} characters. A long phrase works well.",
  },
  oauth: {
    github: "Continue with GitHub",
    google: "Continue with Google",
    divider: "or use your email",
    pending: "Redirecting…",
  },
  signedOut: {
    benefit: "With an account you can mark your progress here and keep it on every device.",
    link: "Create an account",
  },
  menu: {

    signIn: "Sign in",
    open: "Account menu",
    signedInAs: "Signed in as",
    library: "Library",
    lists: "Lists",
    account: "Account",
    signOut: "Sign out",
    signingOut: "Signing out…",
  },
  errors: {
    emailRequired: "Enter your email address.",
    emailInvalid: "Enter a valid email address, like name@example.com.",
    nameRequired: "Enter a name. It is shown on your account.",
    nameTooLong: "Use at most {max} characters for the name.",
    passwordRequired: "Enter your password.",
    passwordShort: "Use at least {min} characters.",
    passwordLong: "Use at most {max} characters.",
    credentials: "That email and password do not match an account.",
    signUpFailed: "We could not create that account. If you already have one, sign in instead.",
    compromised: "This password has appeared in a data breach. Choose a different one.",
    badToken: "This reset link is invalid or has expired. Request a new one.",
    oauthExpired:
      "This approval request is invalid or has expired. Start signing in again from the app.",
    resetUnavailable: "Password reset by email is not available right now.",
    forbidden: "That request was blocked. Reload the page and try again.",
    server: "Something went wrong on our side. Try again in a moment.",
    network: "Could not reach Lorestep. Check your connection and try again.",
    rateLimited: "Too many attempts. Try again in {wait}.",
    rateLimitedNoWait: "Too many attempts. Wait a little, then try again.",
    fallback: "That did not work. Check the details and try again.",
  },
} as const;

export const NAME_MAX_LENGTH = 80;
export const EMAIL_MAX_LENGTH = 254;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
