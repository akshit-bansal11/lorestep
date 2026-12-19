export type PartStatus = "pass" | "fail" | "unknown" | "compare";
export type TierVerdict = "meets" | "below" | "unknown";
export type Overall = "belowMinimum" | "meetsMinimum" | "meetsRecommended" | "unknown";

export interface PartCheck {
  part: string;
  need: string;
  have: string;
  status: PartStatus;
}

export interface TierCheck {
  tier: "minimum" | "recommended";
  verdict: TierVerdict;
  parts: PartCheck[];
}

export interface Hardware {
  cpuName: string | null;
  logicalCores: number;
  ramMb: number | null;
  gpuName: string | null;
  vramMb: number | null;
  freeDiskMb: number | null;
  windowsBuild: number | null;
  windowsLabel: string | null;
}

export type RunCheckResult =
  | { status: "needsInfo" }
  | { status: "ready"; hardware: Hardware; tiers: TierCheck[]; overall: Overall };

export type RunCheckState =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | RunCheckResult;
