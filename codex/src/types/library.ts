export type Platform = "steam" | "epic" | "gog";
export type ViewId = "all" | "installed" | Platform;

export interface Game {
  id: number;
  platform: Platform;
  platformId: string;
  title: string;
  installDir: string | null;
  sizeBytes: number | null;
}

export interface StoreStatus {
  platform: Platform;
  error: string | null;
}
