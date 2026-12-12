import { describe, expect, it } from "vitest";
import {
  isSafeMarkdownUrl,
  normalizeInlineOrderedLists,
  parseInlineMarkdownTokens,
  parseMarkdownTokens,
} from "./markdown";

describe("isSafeMarkdownUrl", () => {
  it("accepts safe http, https, mailto, relative and anchor URLs", () => {
    expect(isSafeMarkdownUrl("https://rescuelearn.fr/guide")).toBe(true);
    expect(isSafeMarkdownUrl("http://example.com")).toBe(true);
    expect(isSafeMarkdownUrl("mailto:contact@rescuelearn.fr")).toBe(true);
    expect(isSafeMarkdownUrl("/learning")).toBe(true);
    expect(isSafeMarkdownUrl("#section-1")).toBe(true);
  });

  it("rejects unsafe protocols, protocol-relative URLs, empty and control chars", () => {
    expect(isSafeMarkdownUrl("")).toBe(false);
    expect(isSafeMarkdownUrl("   ")).toBe(false);
    expect(isSafeMarkdownUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeMarkdownUrl("  JAVASCRIPT:alert(1)")).toBe(false);
    expect(isSafeMarkdownUrl("data:text/html,<script>alert(1)</script>")).toBe(
      false
    );
    expect(isSafeMarkdownUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeMarkdownUrl("//evil.example/payload")).toBe(false);
    expect(isSafeMarkdownUrl("https://example.com/\u0000bad")).toBe(false);
    expect(isSafeMarkdownUrl("not a url")).toBe(false);
  });
});

describe("normalizeInlineOrderedLists", () => {
  it("splits an inline numbered list into separate Markdown list items", () => {
    const input =
      "1. **Compression manuelle** : Appui direct et fort sur la plaie. 2. **Pansement compressif** : En relais de la compression manuelle si les conditions le permettent. 3. **Garrot** : Uniquement sur un membre, si la compression est inefficace ou impossible.";

    expect(normalizeInlineOrderedLists(input)).toBe(
      [
        "1. **Compression manuelle** : Appui direct et fort sur la plaie.",
        "2. **Pansement compressif** : En relais de la compression manuelle si les conditions le permettent.",
        "3. **Garrot** : Uniquement sur un membre, si la compression est inefficace ou impossible.",
      ].join("\n")
    );
  });

  it("separates an intro sentence followed by an inline numbered list", () => {
    const input =
      "Les 3 gestes : 1. **Protéger** : sécuriser la zone. 2. **Alerter** : appeler le 15. 3. **Secourir** : réaliser le geste.";

    expect(normalizeInlineOrderedLists(input)).toBe(
      [
        "Les 3 gestes :",
        "",
        "1. **Protéger** : sécuriser la zone.",
        "2. **Alerter** : appeler le 15.",
        "3. **Secourir** : réaliser le geste.",
      ].join("\n")
    );
  });

  it("leaves single items, decimals, and fenced code blocks untouched", () => {
    expect(normalizeInlineOrderedLists("")).toBe("");
    expect(
      normalizeInlineOrderedLists("1. Toujours vérifier la sécurité.")
    ).toBe("1. Toujours vérifier la sécurité.");
    expect(
      normalizeInlineOrderedLists("Température entre 1.5 et 2.5 degrés.")
    ).toBe("Température entre 1.5 et 2.5 degrés.");

    const fenced = "```\n1. Un. 2. Deux.\n```\n~~~\n1. A. 2. B.\n~~~";
    expect(normalizeInlineOrderedLists(fenced)).toBe(fenced);
  });
});

describe("parseMarkdownTokens and parseInlineMarkdownTokens", () => {
  it("returns empty arrays for empty input", () => {
    expect(parseMarkdownTokens("")).toEqual([]);
    expect(parseInlineMarkdownTokens("")).toEqual([]);
  });

  it("parses normalized inline ordered lists into a 3-item ordered list token", () => {
    const tokens = parseMarkdownTokens(
      "1. **Compression manuelle** : Appui direct. 2. **Pansement compressif** : En relais. 3. **Garrot** : En dernier recours."
    );

    expect(tokens).toHaveLength(1);
    expect(tokens[0]?.type).toBe("list");
    if (tokens[0]?.type === "list") {
      expect(tokens[0].ordered).toBe(true);
      expect(tokens[0].items).toHaveLength(3);
    }
  });

  it("parses inline formatting tokens without creating block wrappers", () => {
    const tokens = parseInlineMarkdownTokens(
      "1. **Compression manuelle** et *pansement*"
    );
    expect(tokens.some((t) => t.type === "strong")).toBe(true);
    expect(tokens.some((t) => t.type === "em")).toBe(true);
    expect(tokens.some((t) => t.type === "list")).toBe(false);
  });
});
