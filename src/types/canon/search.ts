export type HitKind = "franchise" | "game";

export interface SearchHit {
  kind: HitKind;
  id: string;
  franchiseId: string;
  label: string;
  sub: string;
}

export interface PaletteFranchise {
  id: string;
  name: string;
  games: { id: string; title: string; year: number }[];
}
