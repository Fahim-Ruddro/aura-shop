import { describe, expect, it } from "vitest";
import { formatBDT, slugify } from "@/lib/format";

describe("slugify", () => {
  it("normalizes spaces, casing, apostrophes, and special characters", () => {
    expect(slugify("Sundarbans Raw Wildflower Honey")).toBe(
      "sundarbans-raw-wildflower-honey"
    );
    expect(slugify("  Chef's Organic — Spice Mix!  ")).toBe(
      "chefs-organic-spice-mix"
    );
    expect(slugify("Natoren’s Kacha Golla (500g)")).toBe(
      "natorens-kacha-golla-500g"
    );
  });
});

describe("formatBDT", () => {
  it("formats whole and decimal BDT amounts", () => {
    expect(formatBDT(0)).toBe("৳0");
    expect(formatBDT(1500)).toBe("৳1,500");
    expect(formatBDT(1250.5)).toBe("৳1,250.50");
    expect(formatBDT("650")).toBe("৳650");
  });

  it("handles null, undefined, and invalid numeric strings safely", () => {
    expect(formatBDT(null)).toBe("৳0");
    expect(formatBDT(undefined)).toBe("৳0");
    expect(formatBDT("not-a-number")).toBe("৳0");
  });
});
