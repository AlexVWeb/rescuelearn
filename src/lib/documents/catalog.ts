import { federationLabel, type Federation } from "./federations";
import {
  availableDocuments,
  hasOfficialFederationVariant,
  type DocumentKey,
} from "./registry";

// Catalogue des modèles affiché dans l'onglet « Modèles documents ».
// Partagé client / serveur : aucune dépendance serveur ici.

export const TEMPLATE_IDS = [
  "emargement",
  "attestation",
  "fise-psc",
  "fiche-formative",
  "fise-pse1",
  "fise-pse2",
  "grille-pse1",
  "grille-pse2",
  "pv",
] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

export type TemplateFormation = "Commun" | "PSC" | "PSE1" | "PSE2";

export type DocumentTemplate = {
  id: TemplateId;
  document: DocumentKey;
  title: string;
  description: string;
  formation: TemplateFormation;
  /** Page montrée en miniature et à l'ouverture (1 par défaut) */
  page?: number;
  /** Toujours vrai : tous les modèles standards sont disponibles et personnalisables. */
  available: boolean;
  /** Libellé discret lorsque la trame officielle de la fédération est active. */
  variantLabel?: string;
};

export type TemplateSection = {
  id: "communs" | "psc" | "pse";
  title: string;
  templates: DocumentTemplate[];
};

const TEMPLATES: Omit<DocumentTemplate, "available" | "variantLabel">[] = [
  {
    id: "emargement",
    document: "emargement",
    title: "Feuille d'émargement",
    description: "Présences par créneau, à signer ou à archiver.",
    formation: "Commun",
  },
  {
    id: "attestation",
    document: "attestation",
    title: "Attestation de fin de formation",
    description: "Remise à chaque stagiaire à l'issue de la formation.",
    formation: "Commun",
  },
  {
    id: "pv",
    document: "pv",
    title: "PV de formation",
    description: "Procès-verbal avec l'issue de chaque stagiaire.",
    formation: "Commun",
  },
  {
    id: "fise-psc",
    document: "fise",
    title: "FISE PSC",
    description: "Fiche individuelle de suivi et d'évaluation.",
    formation: "PSC",
  },
  {
    id: "fiche-formative",
    document: "fiche-formative",
    title: "Fiche d'évaluation formative",
    description: "Mises en situation évaluées, une fiche par stagiaire.",
    formation: "PSC",
  },
  {
    id: "fise-pse1",
    document: "fise",
    title: "FISE PSE1",
    description: "Fiche individuelle de suivi et d'évaluation.",
    formation: "PSE1",
  },
  {
    id: "fise-pse2",
    document: "fise",
    title: "FISE PSE2",
    description: "Fiche individuelle de suivi et d'évaluation.",
    formation: "PSE2",
  },
  {
    id: "grille-pse1",
    document: "fise",
    title: "Grille d'évaluation PSE1",
    description: "Techniques évaluées et synthèse, page 2 de la FISE PSE1.",
    formation: "PSE1",
    page: 2,
  },
  {
    id: "grille-pse2",
    document: "fise",
    title: "Grille d'évaluation PSE2",
    description: "Techniques évaluées, page 2 de la FISE PSE2.",
    formation: "PSE2",
    page: 2,
  },
];

export function documentTemplateSections(
  federation: Federation | null,
  federationName: string | null
): TemplateSection[] {
  const available = new Set(availableDocuments(federation));
  const fedLabel = federationLabel(federation, federationName);
  const templates: DocumentTemplate[] = TEMPLATES.map((t) => ({
    ...t,
    available: available.has(t.document),
    ...(fedLabel && hasOfficialFederationVariant(federation, t.document)
      ? { variantLabel: fedLabel }
      : {}),
  }));

  return [
    {
      id: "communs",
      title: "Documents communs",
      templates: templates.filter((t) => t.formation === "Commun"),
    },
    {
      id: "psc",
      title: "PSC",
      templates: templates.filter((t) => t.formation === "PSC"),
    },
    {
      id: "pse",
      title: "PSE",
      templates: templates.filter(
        (t) => t.formation === "PSE1" || t.formation === "PSE2"
      ),
    },
  ];
}
