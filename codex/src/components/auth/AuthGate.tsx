import App from "@/App";
import { useAuth } from "@/hooks/auth/use-auth";
import { opensLibrary } from "@/lib/auth/opens-library";
import AccountItem from "./AccountItem";
import SignInScreen from "./SignInScreen";

/** The whole app sits behind the user's Lorestep account; offline keeps the library open. */
export default function AuthGate() {
  const { status, signIn, cancelSignIn, signOut } = useAuth();
  if (opensLibrary(status)) {
    return (
      <App
        account={
          <AccountItem
            email={status.email}
            offline={status.state === "offline"}
            onSignOut={signOut}
          />
        }
      />
    );
  }
  return <SignInScreen status={status} onSignIn={signIn} onCancel={cancelSignIn} />;
}
