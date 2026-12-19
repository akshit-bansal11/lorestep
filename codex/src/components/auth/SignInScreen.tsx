import { AUTH_COPY } from "@/constants/auth-copy";
import { APP_TITLE } from "@/constants/library-copy";
import type { SignInScreenProps } from "@/types/auth/components";

export default function SignInScreen({ status, onSignIn, onCancel }: SignInScreenProps) {
  const state = status?.state ?? "checking";
  const message =
    status?.state === "error" || status?.state === "signed-out" ? status.message : null;

  return (
    <main className="sign-in">
      <div className="sign-in-card">
        <h1 className="sign-in-wordmark">{APP_TITLE}</h1>
        {state === "checking" ? (
          <p role="status">{AUTH_COPY.checking}</p>
        ) : state === "unconfigured" ? (
          <p role="alert">{AUTH_COPY.unconfigured}</p>
        ) : state === "signing-in" ? (
          <>
            <p role="status">{AUTH_COPY.waiting}</p>
            <button type="button" className="button" onClick={onCancel}>
              {AUTH_COPY.cancel}
            </button>
          </>
        ) : (
          <>
            {message && (
              <p role="alert" className="sign-in-error">
                {message}
              </p>
            )}
            <button type="button" className="button button-primary" onClick={onSignIn}>
              {state === "error" ? AUTH_COPY.retry : AUTH_COPY.signIn}
            </button>
          </>
        )}
        <p className="sign-in-note">{AUTH_COPY.note}</p>
      </div>
    </main>
  );
}
