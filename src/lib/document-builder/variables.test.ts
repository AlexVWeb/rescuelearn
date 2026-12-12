import { describe, expect, it } from "vitest";
import {
  TEMPLATE_VARIABLES,
  extractVariableTokens,
  findUnknownVariables,
  getSampleVariableValues,
  getVariablesForScopes,
  interpolateTemplateText,
  isKnownVariableKey,
} from "./variables";

describe("document-builder variables", () => {
  it("reconnaît uniquement les clés appartenant à la liste blanche", () => {
    expect(isKnownVariableKey("organisme.name")).toBe(true);
    expect(isKnownVariableKey("stagiaire.fullName")).toBe(true);
    expect(isKnownVariableKey("constructor")).toBe(false);
    expect(isKnownVariableKey("__proto__")).toBe(false);
    expect(isKnownVariableKey("unknown.key")).toBe(false);
  });

  it("filtre correctement les variables selon les scopes demandés", () => {
    const sharedOnly = getVariablesForScopes(["shared"]);
    expect(sharedOnly.length).toBeGreaterThan(0);
    expect(sharedOnly.every((v) => v.scope === "shared")).toBe(true);

    const all = getVariablesForScopes(["shared", "session", "attestation"]);
    expect(all.length).toBe(TEMPLATE_VARIABLES.length);
  });

  it("fournit un échantillon non vide pour chaque variable connue", () => {
    const samples = getSampleVariableValues();
    for (const def of TEMPLATE_VARIABLES) {
      expect(samples[def.key]).toBe(def.sampleValue);
      expect(samples[def.key].length).toBeGreaterThan(0);
    }
  });

  it("extrait les jetons uniques et détecte les variables inconnues", () => {
    const text =
      "Bonjour {{ stagiaire.fullName }}, {{organisme.name}} ({{organisme.name}}) - {{foo.bar}} - {{page}}";

    expect(extractVariableTokens(text)).toEqual([
      "stagiaire.fullName",
      "organisme.name",
      "foo.bar",
      "page",
    ]);
    expect(findUnknownVariables(text)).toEqual(["foo.bar", "page"]);
    expect(findUnknownVariables(text, { allowPagination: true })).toEqual([
      "foo.bar",
    ]);
  });

  it("interpole uniquement les clés connues sans fuite ni exécution dynamique", () => {
    const output = interpolateTemplateText(
      "Organisme : {{organisme.name}} ({{organisme.city}}) | Inconnu : {{evil.expr}}",
      { "organisme.name": "Croix Exemple" }
    );

    expect(output).toBe(
      "Organisme : Croix Exemple () | Inconnu : {{evil.expr}}"
    );
  });

  it("supporte les espaces autour des noms de variables", () => {
    const output = interpolateTemplateText(
      "Session {{ session.title }} à {{  session.location }}",
      { "session.title": "PSC1", "session.location": "Lyon" }
    );

    expect(output).toBe("Session PSC1 à Lyon");
  });
});
