import { describe, it, expect, beforeAll } from "vitest";
import { opaqueIdFor } from "./mini-games-server";

beforeAll(() => {
  process.env.BETTER_AUTH_SECRET = "test-secret-at-least-32-characters-long";
});

describe("opaqueIdFor", () => {
  it("is stable for one attempt and exercise", () => {
    const a = opaqueIdFor("att1", "ex1");
    expect(a("step", 0, "Protéger")).toBe(
      opaqueIdFor("att1", "ex1")("step", 0, "Protéger")
    );
    expect(a("step", 0, "Protéger")).toMatch(/^[A-Za-z0-9_-]{16}$/);
  });

  it("changes with the attempt, the role, the index and the text", () => {
    const base = opaqueIdFor("att1", "ex1")("step", 0, "Protéger");
    expect(opaqueIdFor("att2", "ex1")("step", 0, "Protéger")).not.toBe(base);
    expect(opaqueIdFor("att1", "ex1")("card", 0, "Protéger")).not.toBe(base);
    expect(opaqueIdFor("att1", "ex1")("step", 1, "Protéger")).not.toBe(base);
    expect(opaqueIdFor("att1", "ex1")("step", 0, "Alerter")).not.toBe(base);
  });
});
