import type { TemplateId } from "@/lib/documents/catalog";
import type { TemplateContract } from "./contract-types";

function buildFisePseContract(
  templateId: "fise-pse1" | "fise-pse2"
): TemplateContract {
  return {
    templateId,
    orientation: "portrait",
    multiPage: false,
    electronicSignature: false,
    signatures: [
      {
        id: `sig-${templateId}-responsable`,
        label: "Visa du responsable pédagogique (optionnel)",
        acceptedRoles: ["responsable", "formateur"],
        severity: "recommended",
        defaultBlock: {
          role: "responsable",
          label: "{{formateur.responsablePedagogique}}",
          x: 120,
          y: 245,
          width: 76,
          height: 30,
        },
      },
    ],
    variables: [
      {
        id: `var-${templateId}-resp`,
        key: "formateur.responsablePedagogique",
        label: "Responsable pédagogique",
        severity: "recommended",
      },
      {
        id: `var-${templateId}-allnames`,
        key: "formateur.allNames",
        label: "Équipe pédagogique",
        severity: "recommended",
      },
      {
        id: `var-${templateId}-today`,
        key: "document.today",
        altKeys: ["document.signatureDate"],
        label: "Date du jour",
        severity: "recommended",
      },
    ],
  };
}

function buildGrillePseContract(
  templateId: "grille-pse1" | "grille-pse2"
): TemplateContract {
  return {
    templateId,
    orientation: "portrait",
    multiPage: false,
    electronicSignature: false,
    signatures: [
      {
        id: `sig-${templateId}-formateur`,
        label: "Signature du formateur ou responsable",
        acceptedRoles: ["formateur", "responsable"],
        severity: "recommended",
        defaultBlock: {
          role: "formateur",
          label: "{{formateur.responsablePedagogique}}",
          x: 122,
          y: 250,
          width: 76,
          height: 28,
          fontSize: 8.5,
        },
      },
    ],
    variables: [
      {
        id: `var-${templateId}-resp`,
        key: "formateur.responsablePedagogique",
        altKeys: ["formateur.allNames", "formateur.fullName"],
        label: "Responsable pédagogique",
        severity: "recommended",
      },
      {
        id: `var-${templateId}-date`,
        key: "document.signatureDate",
        altKeys: ["document.today"],
        label: "Date de signature",
        severity: "recommended",
      },
    ],
  };
}

export const TEMPLATE_CONTRACTS: Record<TemplateId, TemplateContract> = {
  attestation: {
    templateId: "attestation",
    orientation: "portrait",
    multiPage: false,
    electronicSignature: true,
    signatures: [
      {
        id: "sig-attestation-formateur",
        label: "Signature du formateur ou de l'organisme",
        acceptedRoles: ["formateur", "organisme"],
        severity: "required",
        defaultBlock: {
          role: "formateur",
          label: "Signature du Formateur",
          x: 118,
          y: 248,
          width: 72,
          height: 38,
          showMetadata: true,
          fontSize: 10,
        },
      },
    ],
    variables: [
      {
        id: "var-stagiaire-fullname",
        key: "stagiaire.fullName",
        label: "Nom complet du stagiaire",
        severity: "required",
      },
      {
        id: "var-session-title",
        key: "session.title",
        label: "Intitulé de la formation",
        severity: "required",
      },
      {
        id: "var-signature-date",
        key: "document.signatureDate",
        altKeys: ["attestation.validatedAt", "session.dates"],
        label: "Date de signature / validation",
        severity: "required",
      },
      {
        id: "var-formateur-fullname",
        key: "formateur.fullName",
        label: "Nom du formateur",
        severity: "recommended",
      },
      {
        id: "var-session-dates",
        key: "session.dates",
        label: "Date(s) de la session",
        severity: "recommended",
      },
      {
        id: "var-session-location",
        key: "session.location",
        label: "Lieu de la formation",
        severity: "recommended",
      },
      {
        id: "var-organisme-name",
        key: "organisme.name",
        altKeys: ["organisme.headerText"],
        label: "Nom de l'organisme",
        severity: "recommended",
      },
    ],
  },

  "fise-psc": {
    templateId: "fise-psc",
    orientation: "portrait",
    multiPage: false,
    electronicSignature: false,
    signatures: [
      {
        id: "sig-fise-psc-formateur",
        label: "Signature du formateur",
        acceptedRoles: ["formateur"],
        severity: "required",
        defaultBlock: {
          role: "formateur",
          label: "{{formateur.fullName}}",
          x: 14,
          y: 232,
          width: 82,
          height: 34,
        },
      },
    ],
    variables: [
      {
        id: "var-fise-psc-formateur",
        key: "formateur.fullName",
        label: "Nom du formateur",
        severity: "recommended",
      },
      {
        id: "var-fise-psc-date",
        key: "document.signatureDate",
        altKeys: ["document.today"],
        label: "Date de signature",
        severity: "recommended",
      },
    ],
  },

  "fiche-formative": {
    templateId: "fiche-formative",
    orientation: "portrait",
    multiPage: false,
    electronicSignature: false,
    signatures: [
      {
        id: "sig-fiche-formative-formateur",
        label: "Signature du formateur",
        acceptedRoles: ["formateur"],
        severity: "required",
        defaultBlock: {
          role: "formateur",
          label: "{{formateur.fullName}}",
          x: 16,
          y: 244,
          width: 84,
          height: 30,
        },
      },
      {
        id: "sig-fiche-formative-participant",
        label: "Signature du participant",
        acceptedRoles: ["participant"],
        severity: "required",
        defaultBlock: {
          role: "participant",
          label: "{{stagiaire.fullName}}",
          x: 110,
          y: 244,
          width: 84,
          height: 30,
          showMetadata: false,
        },
      },
    ],
    variables: [
      {
        id: "var-fiche-formative-formateur",
        key: "formateur.fullName",
        label: "Nom du formateur",
        severity: "recommended",
      },
      {
        id: "var-fiche-formative-stagiaire",
        key: "stagiaire.fullName",
        label: "Nom du participant",
        severity: "recommended",
      },
      {
        id: "var-fiche-formative-date",
        key: "document.signatureDate",
        altKeys: ["document.today"],
        label: "Date de signature",
        severity: "recommended",
      },
    ],
  },

  pv: {
    templateId: "pv",
    orientation: "portrait",
    multiPage: true,
    electronicSignature: false,
    signatures: [
      {
        id: "sig-pv-formateur",
        label: "Signature du ou des formateur(s)",
        acceptedRoles: ["formateur"],
        severity: "required",
        defaultBlock: {
          role: "formateur",
          label: "{{formateur.allNames}}",
          x: 112,
          y: 218,
          width: 84,
          height: 34,
          pageTarget: "last",
        },
      },
    ],
    variables: [
      {
        id: "var-pv-allnames",
        key: "formateur.allNames",
        altKeys: ["formateur.fullName"],
        label: "Nom(s) du ou des formateur(s)",
        severity: "recommended",
      },
      {
        id: "var-pv-date",
        key: "document.signatureDate",
        altKeys: ["document.today"],
        label: "Date de signature / du jour",
        severity: "recommended",
      },
    ],
  },

  emargement: {
    templateId: "emargement",
    orientation: "landscape",
    multiPage: true,
    electronicSignature: false,
    signatures: [
      {
        id: "sig-emargement-formateur",
        label: "Signature du formateur",
        acceptedRoles: ["formateur"],
        severity: "recommended",
        defaultBlock: {
          role: "formateur",
          label: "Formateur(s) : {{formateur.allNames}}",
          x: 205,
          y: 158,
          width: 80,
          height: 34,
          pageTarget: "last",
        },
      },
    ],
    variables: [
      {
        id: "var-emargement-allnames",
        key: "formateur.allNames",
        altKeys: ["formateur.fullName"],
        label: "Nom(s) du ou des formateur(s)",
        severity: "recommended",
      },
      {
        id: "var-emargement-date",
        key: "document.signatureDate",
        altKeys: ["document.today"],
        label: "Date de signature",
        severity: "recommended",
      },
    ],
  },

  "fise-pse1": buildFisePseContract("fise-pse1"),
  "fise-pse2": buildFisePseContract("fise-pse2"),
  "grille-pse1": buildGrillePseContract("grille-pse1"),
  "grille-pse2": buildGrillePseContract("grille-pse2"),
};
