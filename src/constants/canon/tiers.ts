import type { Tier } from "@/types/canon/canon";

export const TIER_LABEL: Record<Tier, string> = {
  core: "Core",
  opt: "Optional",
  skip: "Skippable",
};

export const TIER_RANK: Record<Tier, number> = {
  core: 0,
  opt: 1,
  skip: 2,
};

export const TIER_OPTIONS = [
  { id: "core", label: "Core" },
  { id: "opt", label: "Optional" },
  { id: "skip", label: "Skippable" },
] as const;

/** The tier's one visible name: the column header, the filter and the detail field. */
export const TIER_FIELD_LABEL = "Skip?";
