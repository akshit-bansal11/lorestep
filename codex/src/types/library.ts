export type Platform =
  | "steam"
  | "epic"
  | "gog"
  | "ubisoft"
  | "ea"
  | "battlenet"
  | "xbox"
  | "amazon"
  | "itch"
  | "custom";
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
  /** A hand-added `.msi`: Play reads "Run installer". */
  isInstaller: boolean;
}

export interface StoreStatus {
  platform: Platform;
  error: string | null;
}
