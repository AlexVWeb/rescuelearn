import { pdf } from "@react-pdf/renderer";
import dayjs from "dayjs";
import { AttestationDocument } from "@/app/admin/training/lib/pdf-attestation-fin-formation-psc-export";
import { EmargementDocument } from "@/app/admin/training/lib/pdf-emargement";
import { FicheEvaluationDocument } from "@/app/admin/training/lib/pdf-fiche-evaluation-formative-PSC";
import { MultipleFiseDocument } from "@/app/admin/training/lib/pdf-fise";
import {
  EMARGEMENT_STATUS,
  type Inscription,
  type SessionFormateurUser,
  type Slot,
} from "@/app/admin/training/types";
import { PvDocument } from "@/lib/documents/croix-blanche/pdf-pv";
import type { TemplateId } from "@/lib/documents/catalog";
import {
  documentHeaderLines,
  type DocumentOrganisme,
} from "@/lib/documents/registry";
import type {
  FullPageTemplateLayout,
  ResolvedChromeConfig,
} from "@/lib/document-builder";
import {
  buildSessionTemplateVariables,
  resolveEffectiveChromeForRender,
  resolveEffectiveFullPageForRender,
  type OrganismeTemplatesClientData,
} from "@/lib/document-builder/runtime";

// Aperçus des modèles : vrais générateurs, données de session fictives,
// mais logo, en-tête et charte réels de l'organisme.

export type PreviewContext = {
  organisme: DocumentOrganisme;
  logoBase64: string | null;
  templatesData?: OrganismeTemplatesClientData;
  /** Surcharge de charte temporaire utilisée par « Aperçu PDF réel » dans le Builder. */
  chromeOverride?: ResolvedChromeConfig;
  /** Surcharge page complète temporaire utilisée par « Aperçu PDF réel » dans le Builder. */
  fullPageOverride?: FullPageTemplateLayout;
};

const SESSION_ID = "apercu";

function sampleSlots(): Slot[] {
  // Slot.date est un @db.Date : minuit UTC
  const day = (offset: number) =>
    new Date(`${dayjs().add(offset, "day").format("YYYY-MM-DD")}T00:00:00Z`);
  return [
    {
      id: "slot-1",
      label: "Matin",
      date: day(7),
      startTime: "09:00",
      endTime: "12:30",
      trainingSessionId: SESSION_ID,
    },
    {
      id: "slot-2",
      label: "Après-midi",
      date: day(7),
      startTime: "13:30",
      endTime: "17:00",
      trainingSessionId: SESSION_ID,
    },
  ];
}

function sampleInscriptions(): Inscription[] {
  const trainees = [
    ["Mme", "Marie", "Dupont", "1994-03-12", "Lyon"],
    ["M.", "Lucas", "Martin", "1988-11-02", "Grenoble"],
  ] as const;
  return trainees.map(
    ([civility, firstName, lastName, dob, birthPlace], i) => ({
      id: `inscription-${i + 1}`,
      traineeId: `trainee-${i + 1}`,
      trainingSessionId: SESSION_ID,
      status: "présent",
      attestationResult: "acquis",
      trainee: {
        id: `trainee-${i + 1}`,
        civility,
        firstName,
        lastName,
        email: null,
        phone: null,
        dateOfBirth: new Date(`${dob}T00:00:00Z`),
        birthPlace,
        address: null,
        organismeId: SESSION_ID,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      emargements: [],
    })
  );
}

const FORMATEUR = { lastName: "Durand", firstName: "Paul" };

const SAMPLE_FORMATEURS: SessionFormateurUser[] = [
  {
    id: "formateur-1",
    firstName: "Paul",
    lastName: "Durand",
    email: "paul.durand@exemple.fr",
  },
  {
    id: "formateur-2",
    firstName: "Claire",
    lastName: "Bernard",
    email: "claire.bernard@exemple.fr",
  },
];

function sampleSession(type: string, location: string) {
  const slots = sampleSlots();
  return {
    title: `Session exemple ${type}`,
    type,
    location,
    startDate: slots[0].date,
    endDate: slots[slots.length - 1].date,
    slots,
    isFC: false,
  };
}

/** PDF d'aperçu d'un modèle, généré dans le navigateur. */
export async function buildTemplatePreview(
  id: TemplateId,
  {
    organisme,
    logoBase64,
    templatesData,
    chromeOverride,
    fullPageOverride,
  }: PreviewContext
): Promise<Blob> {
  const location = organisme.city || "Lieu de la formation";
  const inscriptions = sampleInscriptions();
  const headerLines = documentHeaderLines(organisme);
  const templateConfig =
    chromeOverride ?? resolveEffectiveChromeForRender(templatesData, id);
  const templateAssets = templatesData?.assetsBase64;
  const orgVars = templatesData?.organismeVariables ?? {
    "organisme.name": organisme.name,
    "organisme.city": organisme.city?.trim() ?? "",
    "organisme.headerText": headerLines.join("\n"),
  };

  switch (id) {
    case "emargement": {
      const session = sampleSession("PSC", location);
      const previewSlots: Slot[] = session.slots.map((slot, index) => ({
        ...slot,
        formateurEmargements:
          index === 0
            ? SAMPLE_FORMATEURS.map((user) => ({
                id: `preview-fem-${user.id}`,
                userId: user.id,
                slotId: slot.id,
                status: EMARGEMENT_STATUS.VALIDE,
                validatedAt: slot.date,
                user,
              }))
            : [],
      }));
      return pdf(
        <EmargementDocument
          session={session}
          slots={previewSlots}
          inscriptions={inscriptions}
          formateurs={SAMPLE_FORMATEURS}
          organismeLogoBase64={logoBase64}
          templateConfig={templateConfig}
          templateAssets={templateAssets}
          templateVariables={buildSessionTemplateVariables(
            orgVars,
            session,
            FORMATEUR,
            {
              equipePedagogique: ["Durand Paul", "Bernard Claire"],
              responsablePedagogique: "Paul Durand",
            }
          )}
        />
      ).toBlob();
    }
    case "fiche-formative": {
      const session = sampleSession("PSC", location);
      return pdf(
        <FicheEvaluationDocument
          session={session}
          inscriptions={inscriptions.slice(0, 1)}
          formateur={FORMATEUR}
          organismeLogoBase64={logoBase64}
          templateConfig={templateConfig}
          templateAssets={templateAssets}
          templateVariables={buildSessionTemplateVariables(
            orgVars,
            session,
            FORMATEUR,
            {
              equipePedagogique: ["Durand Paul", "Bernard Claire"],
              responsablePedagogique: "Paul Durand",
            }
          )}
        />
      ).toBlob();
    }
    case "attestation": {
      const templateLayout =
        fullPageOverride ??
        resolveEffectiveFullPageForRender(templatesData, "attestation");
      return pdf(
        <AttestationDocument
          session={sampleSession("PSC", location)}
          inscriptions={inscriptions.slice(0, 1)}
          formateur={FORMATEUR}
          templateLayout={templateLayout}
          logoBase64={logoBase64}
          templateAssets={templateAssets}
          organismeVariables={orgVars}
        />
      ).toBlob();
    }
    case "fise-psc":
    case "fise-pse1":
    case "fise-pse2":
    case "grille-pse1":
    case "grille-pse2": {
      const type = {
        "fise-psc": "PSC",
        "fise-pse1": "PSE1",
        "fise-pse2": "PSE2",
        "grille-pse1": "PSE1",
        "grille-pse2": "PSE2",
      }[id];
      const isGrille = id === "grille-pse1" || id === "grille-pse2";
      const page1Config = isGrille
        ? resolveEffectiveChromeForRender(
            templatesData,
            id === "grille-pse1" ? "fise-pse1" : "fise-pse2"
          )
        : templateConfig;
      const page2Config = isGrille
        ? templateConfig
        : id === "fise-pse1" || id === "fise-pse2"
          ? resolveEffectiveChromeForRender(
              templatesData,
              id === "fise-pse1" ? "grille-pse1" : "grille-pse2"
            )
          : undefined;
      const session = sampleSession(type, location);
      return pdf(
        <MultipleFiseDocument
          session={session}
          inscriptions={inscriptions.slice(0, 1)}
          formateur={FORMATEUR}
          responsablePedagogique="Paul Durand"
          organismeLogoBase64={logoBase64}
          headerLines={headerLines}
          templateConfig={page1Config}
          grilleTemplateConfig={page2Config}
          templateAssets={templateAssets}
          templateVariables={buildSessionTemplateVariables(
            orgVars,
            session,
            FORMATEUR,
            {
              equipePedagogique: ["Durand Paul", "Bernard Claire"],
              responsablePedagogique: "Paul Durand",
            }
          )}
        />
      ).toBlob();
    }
    case "pv": {
      const session = sampleSession("PSC", location);
      return pdf(
        <PvDocument
          session={session}
          inscriptions={inscriptions}
          formateur={FORMATEUR}
          headerLines={headerLines}
          organismeLogoBase64={logoBase64}
          templateConfig={templateConfig}
          templateAssets={templateAssets}
          templateVariables={buildSessionTemplateVariables(
            orgVars,
            session,
            FORMATEUR,
            {
              equipePedagogique: ["Durand Paul", "Bernard Claire"],
              responsablePedagogique: "Paul Durand",
            }
          )}
        />
      ).toBlob();
    }
  }
}
