export type Platform =
  | "steam"
  | "epic"
  | "gog"
  | "ubisoft"
  | "ea"
  | "battlenet"
  | "xbox"
  | "amazon"
  | "itch";
export type ViewId = "all" | "installed" | "hidden" | Platform;
export type View = { kind: "smart"; id: ViewId } | { kind: "folder"; id: number };

export interface Game {
  id: number;
  platform: Platform;
  platformId: string;
  title: string;
  installDir: string | null;
  sizeBytes: number | null;
  rating: number | null;
  hidden: boolean;
  /** Portrait (2:3) cover art the store reported, if any. */
  coverUrl: string | null;
  /** Wide hero/background art the store reported, if any. */
  heroUrl: string | null;
  /** Minutes played in all; Steam games use Steam's own figure when that is larger. */
  playMinutesTotal: number;
  /** Minutes played since local midnight. */
  playMinutesToday: number;
}

export interface StoreStatus {
  platform: Platform;
  error: string | null;
}

/** What an install or uninstall hand-off opened: the store's own dialog, or only its library. */
export type Handoff = "dialog" | "library";
