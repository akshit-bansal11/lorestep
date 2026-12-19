import { describe, expect, it } from "vitest";
import { SORT_OPTIONS } from "@/constants/sort-options";
import type { SortColumn } from "@/types/library/browse";
import { sortFromKey, sortKey } from "./sort-key";

const COLUMNS: readonly SortColumn[] = ["title", "platform", "rating", "size", "installed"];

describe("sort options", () => {
  it("lists every column in both directions exactly once", () => {
    const keys = SORT_OPTIONS.map((option) => sortKey(option.sort)).sort();
    const expected = COLUMNS.flatMap((column) => [`${column}:asc`, `${column}:desc`]).sort();
    expect(keys).toEqual(expected);
  });

  it("round-trips a key and rejects an unknown one", () => {
    expect(sortFromKey("size:desc")).toEqual({ column: "size", direction: "desc" });
    expect(sortFromKey("size:sideways")).toBeNull();
  });
});
