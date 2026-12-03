import { describe, it, expect } from "vitest";
import { documentTemplateSections } from "./catalog";

const ids = (sections: ReturnType<typeof documentTemplateSections>) =>
  Object.fromEntries(
    sections.map((s) => [
      s.id,
      s.templates.map((t) => `${t.id}${t.available ? "" : "?"}`),
    ])
  );

describe("documentTemplateSections", () => {
  it("regroupe communs (incluant PV), PSC et PSE pour toutes les fédérations", () => {
    const expected = {
      communs: ["emargement", "attestation", "pv"],
      psc: ["fise-psc", "fiche-formative"],
      pse: ["fise-pse1", "fise-pse2", "grille-pse1", "grille-pse2"],
    };
    expect(ids(documentTemplateSections("CROIX_BLANCHE", null))).toEqual(
      expected
    );
    expect(ids(documentTemplateSections("FFSS", null))).toEqual(expected);
    expect(ids(documentTemplateSections(null, null))).toEqual(expected);
  });

  it("attache un variantLabel uniquement sur les documents dotés d'une trame officielle de la fédération", () => {
    const cb = documentTemplateSections("CROIX_BLANCHE", null).flatMap(
      (s) => s.templates
    );
    const cbById = Object.fromEntries(cb.map((t) => [t.id, t.variantLabel]));
    expect(cbById.pv).toBe("Fédération des Secouristes Français Croix Blanche");
    expect(cbById["fise-psc"]).toBe(
      "Fédération des Secouristes Français Croix Blanche"
    );
    expect(cbById.emargement).toBeUndefined();

    const ffss = documentTemplateSections("FFSS", null).flatMap(
      (s) => s.templates
    );
    expect(ffss.every((t) => t.variantLabel === undefined)).toBe(true);
  });

  it("indique la formation de chaque modèle", () => {
    const all = documentTemplateSections("CROIX_BLANCHE", null).flatMap(
      (s) => s.templates
    );
    expect(Object.fromEntries(all.map((t) => [t.id, t.formation]))).toEqual({
      emargement: "Commun",
      attestation: "Commun",
      pv: "Commun",
      "fise-psc": "PSC",
      "fiche-formative": "PSC",
      "fise-pse1": "PSE1",
      "fise-pse2": "PSE2",
      "grille-pse1": "PSE1",
      "grille-pse2": "PSE2",
    });
  });
});
