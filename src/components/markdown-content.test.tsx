// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { MarkdownContent } from "./markdown-content";
import { LearningCard } from "@/app/(public)/learning/components/LearningCard";

describe("MarkdownContent", () => {
  it("returns null for empty content", () => {
    const { container } = render(<MarkdownContent content="" />);
    expect(container.firstChild).toBeNull();
  });

  it("renders inline numbered memo card markdown as a formatted ordered list", () => {
    const md =
      "1. **Compression manuelle** : Appui direct et fort sur la plaie. 2. **Pansement compressif** : En relais de la compression manuelle si les conditions le permettent. 3. **Garrot** : Uniquement sur un membre, si la compression est inefficace ou impossible.";

    const { container } = render(<MarkdownContent content={md} />);

    const items = container.querySelectorAll("ol > li");
    expect(items).toHaveLength(3);

    const strongs = Array.from(container.querySelectorAll("strong")).map(
      (el) => el.textContent
    );
    expect(strongs).toEqual([
      "Compression manuelle",
      "Pansement compressif",
      "Garrot",
    ]);
    expect(container.textContent).not.toContain("**");
  });

  it("renders inline mode inside a span without block list wrappers", () => {
    const md =
      "1. **Compression manuelle** : *appui direct* ~~ancien~~ `15` [Guide](https://rescuelearn.fr)";
    const { container } = render(<MarkdownContent content={md} inline />);

    expect(container.firstElementChild?.tagName).toBe("SPAN");
    expect(container.querySelector("ol")).toBeNull();
    expect(container.querySelector("strong")?.textContent).toBe(
      "Compression manuelle"
    );
    expect(container.querySelector("em")?.textContent).toBe("appui direct");
    expect(container.querySelector("del")?.textContent).toBe("ancien");
    expect(container.querySelector("code")?.textContent).toBe("15");

    const link = container.querySelector("a");
    expect(link?.getAttribute("href")).toBe("https://rescuelearn.fr");
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toBe("noopener noreferrer");

    const parentClick = vi.fn();
    const { container: cardContainer } = render(
      <div onClick={parentClick}>
        <MarkdownContent content="[Référentiel](/learning)" inline />
      </div>
    );
    const internalLink = cardContainer.querySelector("a");
    expect(internalLink?.getAttribute("target")).toBeNull();
    fireEvent.click(internalLink!);
    expect(parentClick).not.toHaveBeenCalled();
  });

  it("renders headings, lists, blockquotes, code blocks, hr, tables, breaks and safe images", () => {
    const md = [
      "# Titre 1",
      "## Titre 2",
      "### Titre 3",
      "#### Titre 4",
      "##### Titre 5",
      "###### Titre 6",
      "",
      "Ligne 1\nLigne 2 \\*littéral\\*",
      "",
      "- Point A",
      "- Point B",
      "",
      "3. Étape trois",
      "4. Étape quatre",
      "",
      "> Consigne importante",
      "",
      "---",
      "",
      "```txt",
      "30:2",
      "```",
      "",
      "| Geste | Fréquence |",
      "| :--- | ---: |",
      "| **MCE** | 100-120/min |",
      "",
      "![Schéma](/images/schema.png)",
    ].join("\n");

    const { container } = render(<MarkdownContent content={md} />);

    expect(container.querySelector("h1")?.textContent).toBe("Titre 1");
    expect(container.querySelector("h2")?.textContent).toBe("Titre 2");
    expect(container.querySelector("h3")?.textContent).toBe("Titre 3");
    expect(container.querySelector("h4")?.textContent).toBe("Titre 4");
    expect(container.querySelector("h5")?.textContent).toBe("Titre 5");
    expect(container.querySelector("h6")?.textContent).toBe("Titre 6");
    expect(container.querySelector("br")).not.toBeNull();
    expect(container.querySelectorAll("ul > li")).toHaveLength(2);
    expect(container.querySelector("ol")?.getAttribute("start")).toBe("3");
    expect(container.querySelector("blockquote")?.textContent).toContain(
      "Consigne importante"
    );
    expect(container.querySelector("hr")).not.toBeNull();
    expect(container.querySelector("pre > code")?.textContent).toBe("30:2");
    expect(container.querySelectorAll("table th")).toHaveLength(2);
    expect(container.querySelector("table td strong")?.textContent).toBe("MCE");
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "/images/schema.png"
    );
  });

  it("neutralizes XSS payloads in raw HTML, links, and images", () => {
    const md = [
      "<script>window.__xss = true</script>",
      "",
      'Texte <img src=x onerror="alert(1)"> [clic](javascript:alert(1)) ![bad](javascript:alert(1))',
    ].join("\n");

    const { container } = render(<MarkdownContent content={md} />);

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toContain("clic");
  });

  it("renders formatted Markdown inside LearningCard", () => {
    const { container } = render(
      <LearningCard
        theme="Hémorragies"
        niveau="PSE1"
        info="1. **Compression manuelle** : Appui direct. 2. **Garrot** : Si impossible."
        reference="Pages 14-16"
      />
    );

    expect(container.querySelectorAll("ol > li")).toHaveLength(2);
    expect(
      Array.from(container.querySelectorAll("strong")).map(
        (el) => el.textContent
      )
    ).toEqual(["Compression manuelle", "Garrot"]);
    expect(container.textContent).not.toContain("**");
  });
});
