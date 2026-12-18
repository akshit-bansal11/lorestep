/** A value loaded from the app, reloaded when an event names one of its games. */
export type LoadState<T> =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "ready"; value: T };

/** Listens for game ids whose data changed; resolves to the function that stops listening. */
export type Subscribe = (cb: (ids: number[]) => void) => Promise<() => void>;
