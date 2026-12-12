import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  createDefaultAttestationLayout,
} from "./index";
import {
  buildAttestationTemplateVariables,
  buildSessionTemplateVariables,
  fiseTemplateIdForSessionType,
  grilleTemplateIdForSessionType,
  isChromeCustomizableTemplate,
  isCustomizableTemplate,
  isTemplateCustomized,
  resolveDraftChromeForPreview,
  resolveEffectiveChromeForRender,
  resolveEffectiveFullPageForRender,
} from "./runtime";

describe("document-builder runtime helpers", () => {
  it("identifie les modèles personnalisables (charte et page complète)", () => {
    expect(isChromeCustomizableTemplate("emargement")).toBe(true);
    expect(isChromeCustomizableTemplate("fise-psc")).toBe(true);
    expect(isChromeCustomizableTemplate("fiche-formative")).toBe(true);
    expect(isChromeCustomizableTemplate("fise-pse1")).toBe(true);
    expect(isChromeCustomizableTemplate("fise-pse2")).toBe(true);
    expect(isChromeCustomizableTemplate("grille-pse1")).toBe(true);
    expect(isChromeCustomizableTemplate("grille-pse2")).toBe(true);
    expect(isChromeCustomizableTemplate("pv")).toBe(true);
    expect(isChromeCustomizableTemplate("attestation")).toBe(false);

    expect(isCustomizableTemplate("attestation")).toBe(true);
    expect(isCustomizableTemplate("emargement")).toBe(true);
  });

  it("mappe le type de session vers l'identifiant FISE et Grille correspondant", () => {
    expect(fiseTemplateIdForSessionType("PSE1")).toBe("fise-pse1");
    expect(fiseTemplateIdForSessionType("PSE2")).toBe("fise-pse2");
    expect(fiseTemplateIdForSessionType("PSC")).toBe("fise-psc");
    expect(fiseTemplateIdForSessionType(undefined)).toBe("fise-psc");

    expect(grilleTemplateIdForSessionType("PSE1")).toBe("grille-pse1");
    expect(grilleTemplateIdForSessionType("PSE2")).toBe("grille-pse2");
    expect(grilleTemplateIdForSessionType("PSC")).toBeNull();
    expect(grilleTemplateIdForSessionType(undefined)).toBeNull();
  });

  it("renvoie undefined quand ni charte ni surcharge n'existe (rétrocompatibilité)", () => {
    expect(
      resolveEffectiveChromeForRender(undefined, "fise-psc")
    ).toBeUndefined();
    expect(
      resolveEffectiveChromeForRender({ shared: null, templates: {} }, "pv")
    ).toBeUndefined();
    expect(isTemplateCustomized({}, "pv")).toBe(false);
  });

  it("résout la charte partagée et les surcharges par document", () => {
    const shared = createDefaultSharedBranding();
    shared.theme.primaryColor = "#dc2626";

    const inherited = resolveEffectiveChromeForRender(
      { shared, templates: {} },
      "fise-psc"
    );
    expect(inherited?.theme.primaryColor).toBe("#dc2626");

    const override = {
      ...createInheritingChromeOverride(),
      inheritTheme: false,
      theme: { ...DEFAULT_THEME, primaryColor: "#0f766e" },
    };
    const templates = { pv: override };
    expect(isTemplateCustomized(templates, "pv")).toBe(true);

    const overridden = resolveEffectiveChromeForRender(
      { shared, templates },
      "pv"
    );
    expect(overridden?.theme.primaryColor).toBe("#0f766e");
    expect(overridden?.header.heightMm).toBe(shared.header.heightMm);
  });

  it("résout un brouillon non enregistré pour l'aperçu PDF réel", () => {
    const shared = createDefaultSharedBranding();
    shared.theme.primaryColor = "#9333ea";

    const draftShared = createDefaultSharedBranding();
    draftShared.theme.primaryColor = "#ea580c";
    expect(
      resolveDraftChromeForPreview(shared, draftShared)?.theme.primaryColor
    ).toBe("#ea580c");

    const draftOverride = {
      ...createInheritingChromeOverride(),
      inheritHeader: false,
      header: { heightMm: 34, blocks: [] },
    };
    const resolvedOverride = resolveDraftChromeForPreview(
      shared,
      draftOverride
    );
    expect(resolvedOverride?.theme.primaryColor).toBe("#9333ea");
    expect(resolvedOverride?.header.heightMm).toBe(34);

    expect(
      resolveDraftChromeForPreview(shared, createDefaultAttestationLayout())
    ).toBeUndefined();
  });

  it("construit les variables de session et formateur à partir des créneaux", () => {
    const vars = buildSessionTemplateVariables(
      { "organisme.name": "Croix Exemple" },
      {
        title: "Formation PSC",
        type: "PSC",
        location: " Lyon ",
        slots: [
          {
            date: new Date("2026-06-15T00:00:00Z"),
            startTime: "09:00",
            endTime: "12:30",
          },
          {
            date: new Date("2026-06-16T00:00:00Z"),
            startTime: "13:30",
            endTime: "17:00",
          },
        ],
      },
      { firstName: "Paul", lastName: "Durand" },
      {
        equipePedagogique: ["Durand Paul", "Bernard Claire"],
        responsablePedagogique: "Martin Sophie",
        signatureDate: "03/12/2026",
      }
    );

    expect(vars["organisme.name"]).toBe("Croix Exemple");
    expect(vars["document.today"]).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(vars["document.signatureDate"]).toBe("03/12/2026");
    expect(vars["session.title"]).toBe("Formation PSC");
    expect(vars["session.type"]).toBe("PSC");
    expect(vars["session.location"]).toBe("Lyon");
    expect(vars["session.dates"]).toBe("du 15/06/2026 au 16/06/2026");
    expect(vars["session.horaires"]).toBe("09:00 - 17:00");
    expect(vars["session.durationHours"]).toBe("7");
    expect(vars["session.durationLabel"]).toBe("7 heures");
    expect(vars["formateur.fullName"]).toBe("Durand Paul");
    expect(vars["formateur.allNames"]).toBe("Durand Paul, Bernard Claire");
    expect(vars["formateur.responsablePedagogique"]).toBe("Martin Sophie");
  });

  it("gère une session mono-jour, durée d'1 heure et créneaux vides", () => {
    const singleHour = buildSessionTemplateVariables(
      undefined,
      {
        title: "Initiation",
        startDate: new Date("2026-06-20T00:00:00Z"),
        slots: [
          {
            date: new Date("2026-06-20T00:00:00Z"),
            startTime: "10:00",
            endTime: "11:00",
          },
        ],
      },
      { firstName: null, lastName: "Martin" }
    );
    expect(singleHour["session.dates"]).toBe("20/06/2026");
    expect(singleHour["session.durationLabel"]).toBe("1 heure");
    expect(singleHour["formateur.fullName"]).toBe("Martin");

    const empty = buildSessionTemplateVariables(undefined, {
      title: "Vide",
      slots: [],
    });
    expect(empty["session.dates"]).toBe("");
    expect(empty["session.horaires"]).toBe("");
    expect(empty["session.durationHours"]).toBe("");
    expect(empty["session.durationLabel"]).toBe("");
  });

  it("résout un layout page complète et construit les variables d'attestation", () => {
    expect(
      resolveEffectiveFullPageForRender(undefined, "attestation")
    ).toBeUndefined();
    const customAttestation = createDefaultAttestationLayout();
    expect(
      resolveEffectiveFullPageForRender(
        { templates: { attestation: customAttestation } },
        "attestation"
      )
    ).toBe(customAttestation);

    const vars = buildAttestationTemplateVariables(
      { "organisme.name": "Org" },
      { title: "PSC", location: "Lyon", slots: [] },
      {
        attestationResult: "acquis",
        attestationValidatedAt: new Date("2026-06-15T00:00:00Z"),
        trainee: {
          civility: "Mme",
          firstName: "Marie",
          lastName: "Dupont",
          dateOfBirth: new Date("1994-03-12T00:00:00Z"),
          birthPlace: "Lyon",
        },
      },
      { firstName: "Paul", lastName: "Durand" }
    );
    expect(vars["stagiaire.fullName"]).toBe("Marie Dupont");
    expect(vars["stagiaire.dateOfBirth"]).toBe("12/03/1994");
    expect(vars["attestation.resultLabel"]).toBe("Acquis");
    expect(vars["attestation.validatedAt"]).toBe("15/06/2026");
  });
});
