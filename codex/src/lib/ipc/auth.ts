// One of the lib/ipc files, the only place that imports @tauri-apps/api.
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { AUTH_CHANGED_EVENT } from "@/constants/auth";
import type { AuthStatus } from "@/types/auth";

export const authStatus = () => invoke<AuthStatus>("auth_status");

export const signIn = () => invoke<void>("sign_in");

export const cancelSignIn = () => invoke<void>("cancel_sign_in");

export const signOut = () => invoke<void>("sign_out");

export const onAuthChanged = (cb: (status: AuthStatus) => void): Promise<UnlistenFn> =>
  listen<AuthStatus>(AUTH_CHANGED_EVENT, (e) => cb(e.payload));
