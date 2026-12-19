import { describe, expect, it } from "vitest";
import { patchedFields, settleEntry } from "@/utils/log/settle-entry";
import { testEntry } from "@/utils/log/test-entry";

describe("settleEntry", () => {
  it("lists only the fields a patch sets", () => {
    expect(patchedFields({ status: "dropped", rating: 4 })).toEqual(["status", "rating"]);
  });

  it("applies only owned fields and, when asked, the server fields", () => {
    const current = testEntry({ status: "dropped", rating: 3, updatedAt: "a" });
    const server = testEntry({ status: "planned", rating: 9, updatedAt: "b" });
    expect(settleEntry(current, server, ["status"], false)).toMatchObject({
      status: "planned",
      rating: 3,
      updatedAt: "a",
    });
    expect(settleEntry(current, server, [], true)).toMatchObject({
      status: "dropped",
      updatedAt: "b",
    });
  });
});
