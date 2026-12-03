import { describe, it, expect } from "vitest";
import {
  availableDocuments,
  buildTemplateRequestMailto,
  documentHeaderLines,
  hasOfficialFederationVariant,
} from "./registry";

const ALL_DOCS = ["pv", "emargement", "fise", "fiche-formative", "attestation"];

describe("availableDocuments", () => {
  it("rend tous les documents (y compris le PV) disponibles quelle que soit la fédération", () => {
    expect(availableDocuments("CROIX_BLANCHE")).toEqual(ALL_DOCS);
    expect(availableDocuments("FFSS")).toEqual(ALL_DOCS);
    expect(availableDocuments("CROIX_ROUGE")).toEqual(ALL_DOCS);
    expect(availableDocuments("AUTRE")).toEqual(ALL_DOCS);
    expect(availableDocuments(null)).toEqual(ALL_DOCS);
  });
});

describe("hasOfficialFederationVariant", () => {
  it("identifie les fédérations disposant d'une variante réglementaire officielle intégrée", () => {
    expect(hasOfficialFederationVariant("CROIX_BLANCHE")).toBe(true);
    expect(hasOfficialFederationVariant("CROIX_BLANCHE", "pv")).toBe(true);
    expect(hasOfficialFederationVariant("CROIX_BLANCHE", "fise")).toBe(true);
    expect(hasOfficialFederationVariant("CROIX_BLANCHE", "emargement")).toBe(
      false
    );
    expect(hasOfficialFederationVariant("CROIX_ROUGE")).toBe(false);
    expect(hasOfficialFederationVariant("FFSS", "pv")).toBe(false);
    expect(hasOfficialFederationVariant(null)).toBe(false);
  });
});

describe("documentHeaderLines", () => {
  const base = { name: "Secours Lyon", city: "Lyon", documentHeader: null };

  it("reprend les lignes saisies, sans les lignes vides", () => {
    expect(
      documentHeaderLines({
        ...base,
        documentHeader:
          " Comité Rhône \n\n  Croix Blanche\r\nAssociation de Lyon ",
      })
    ).toEqual(["Comité Rhône", "Croix Blanche", "Association de Lyon"]);
  });

  it("se replie sur le nom et la ville", () => {
    expect(documentHeaderLines(base)).toEqual(["Secours Lyon", "Lyon"]);
    expect(documentHeaderLines({ ...base, documentHeader: "  \n " })).toEqual([
      "Secours Lyon",
      "Lyon",
    ]);
  });

  it("omet la ville absente", () => {
    expect(documentHeaderLines({ ...base, city: null })).toEqual([
      "Secours Lyon",
    ]);
  });
});

describe("buildTemplateRequestMailto", () => {
  const url = buildTemplateRequestMailto({
    name: "Secours & Sauvetage",
    city: "Évry",
    federation: "FFSS",
    federationName: null,
  });

  it("vise l'adresse de contact", () => {
    expect(url.startsWith("mailto:contact@rescuelearn.fr?subject=")).toBe(true);
  });

  it("encode objet et corps", () => {
    const params = new URLSearchParams(url.split("?")[1]);
    expect(params.get("subject")).toBe(
      "Trame officielle – Fédération Française de Sauvetage et de Secourisme (FFSS) – Secours & Sauvetage"
    );
    const body = params.get("body") ?? "";
    expect(body).toContain("Organisme : Secours & Sauvetage");
    expect(body).toContain("Ville : Évry");
    expect(body).toContain("trame réglementaire officielle");
    expect(body).toContain("\n");
    expect(url).not.toContain(" ");
  });

  it("gère l'absence de fédération", () => {
    const params = new URLSearchParams(
      buildTemplateRequestMailto({
        name: "Asso",
        city: null,
        federation: null,
        federationName: null,
      }).split("?")[1]
    );
    expect(params.get("subject")).toBe(
      "Trame officielle – Fédération non renseignée – Asso"
    );
  });
});
