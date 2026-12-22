import { describe, expect, it } from "vitest";
import { gamesDescription, screenDescription } from "@/utils/site/franchise-description";
import { pageMetadata, SHARE_IMAGE } from "@/utils/site/page-metadata";

describe("pageMetadata", () => {
  it("keeps the image, type and site name on the page's own card", () => {
    expect(pageMetadata("Games — Lorestep", "Games in order.").openGraph).toEqual({
      type: "website",
      siteName: "Lorestep",
      title: "Games — Lorestep",
      description: "Games in order.",
      images: [SHARE_IMAGE],
    });
  });

  it("describes a franchise on its own, singular or plural", () => {
    expect(screenDescription("DC", 2)).toBe("DC watch order: 2 movies and series in story order.");
    expect(gamesDescription("Halo", 1)).toBe(
      "Halo in story order: 1 game, with release year and where to play.",
    );
  });
});
