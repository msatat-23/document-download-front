import { describe, expect, it } from "vitest";
import { shareInput, remainingDownloads } from "./sharing";
import type { DocumentShare } from "./types";
describe("share download limits", () => {
  it.each(["0", "-1", "1.5", "2147483648", "Infinity", "not-a-number"])(
    "rejects invalid total cap %s",
    (cap) => {
      expect(() => shareInput("READ", "", cap)).toThrow(/total download cap/);
    },
  );
  it("accepts the maximum integer cap", () => {
    expect(shareInput("READ", "", "2147483647").maxDownloads).toBe(2147483647);
  });
  it.each(["not-a-date", "2020-01-01T12:00"])(
    "rejects invalid or expired expiration %s",
    (value) => {
      expect(() => shareInput("READ", value, "")).toThrow(/expiration/);
    },
  );
  it("keeps exhausted capacity at zero after a cap is lowered below usage", () => {
    expect(
      remainingDownloads({
        maxDownloads: 2,
        downloadCount: 5,
      } as DocumentShare),
    ).toBe(0);
  });
  it("keeps unlimited capacity independent of accumulated usage", () => {
    expect(
      remainingDownloads({
        maxDownloads: null,
        downloadCount: 150,
      } as DocumentShare),
    ).toBeNull();
  });
});
