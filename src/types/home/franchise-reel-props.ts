export interface ReelPill {
  name: string;
  href: string;
}

export interface FranchiseReelProps {
  /** Built by `reelNames`; unique names. */
  names: ReelPill[];

  className?: string;
}
