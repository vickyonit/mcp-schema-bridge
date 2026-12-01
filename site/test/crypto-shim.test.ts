import { createHash as nodeHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createHash } from "../src/lib/node-crypto-shim";

const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

describe("browser sha256 shim", () => {
  it.each(["", "abc", "a".repeat(55), "a".repeat(56), "a".repeat(64), "a".repeat(1000), "héllo wörld ✓ 😀", JSON.stringify({ a: [1, 2, { b: null }] })])(
    "matches node:crypto for %#",
    (s) => {
      expect(sha(s)).toBe(nodeHash("sha256").update(s, "utf8").digest("hex"));
    },
  );
  it("rejects other algorithms and encodings", () => {
    expect(() => createHash("md5")).toThrow(/sha256/);
    expect(() => createHash("sha256").update("x", "utf8").digest("base64" as "hex")).toThrow(/hex/);
  });
});
