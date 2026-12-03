import { federationLabel, type Federation } from "./federations";

// Documents de session disponibles et variantes officielles par fédération.
// Partagé client / serveur : aucune dépendance serveur ici.

export type DocumentKey =
  "pv" | "emargement" | "fise" | "fiche-formative" | "attestation";

/** Tous les documents générables, disponibles pour chaque organisme (standard + Builder). */
const ALL_DOCUMENTS: readonly DocumentKey[] = [
  "pv",
  "emargement",
  "fise",
  "fiche-formative",
  "attestation",
];

/**
 * Variantes réglementaires officielles déjà intégrées par fédération.
 * Les organismes d'autres fédérations bénéficient des modèles standards
 * personnalisables via le Document Builder.
 */
const FEDERATION_OFFICIAL_VARIANTS: Partial<
  Record<Federation, readonly DocumentKey[]>
> = {
  CROIX_BLANCHE: ["pv", "fise"],
};

/** Champs de l'organisme utiles à la génération des documents. */
export type DocumentOrganisme = {
  name: string;
  city: string | null;
  federation: Federation | null;
  federationName: string | null;
  documentHeader: string | null;
};

export const TEMPLATE_REQUEST_EMAIL = "contact@rescuelearn.fr";
export const TEMPLATE_DELIVERY_DAYS = 5;

/**
 * Retourne les documents disponibles pour un organisme.
 * Tous les documents standards sont accessibles quelle que soit la fédération.
 */
export function availableDocuments(
  _federation?: Federation | null
): DocumentKey[] {
  return [...ALL_DOCUMENTS];
}

/**
 * Indique si la fédération dispose d'une variante officielle dédiée intégrée
 * (globalement ou pour un document spécifique).
 */
export function hasOfficialFederationVariant(
  federation: Federation | null,
  document?: DocumentKey
): boolean {
  if (!federation) return false;
  const variants = FEDERATION_OFFICIAL_VARIANTS[federation];
  if (!variants || variants.length === 0) return false;
  return document ? variants.includes(document) : true;
}

/**
 * Lignes d'en-tête des documents : saisie libre de l'organisme,
 * à défaut son nom puis sa ville.
 */
export function documentHeaderLines(
  organisme: Pick<DocumentOrganisme, "name" | "city" | "documentHeader">
): string[] {
  const lines = (organisme.documentHeader ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > 0) return lines;
  return [organisme.name, organisme.city?.trim()].filter(
    (line): line is string => !!line
  );
}

/** Lien mailto pré-rempli pour transmettre une trame officielle de fédération. */
export function buildTemplateRequestMailto(
  organisme: Omit<DocumentOrganisme, "documentHeader">
): string {
  const federation =
    federationLabel(organisme.federation, organisme.federationName) ??
    "Fédération non renseignée";
  const subject = `Trame officielle – ${federation} – ${organisme.name}`;
  const body = [
    "Bonjour,",
    "",
    "Nous souhaitons intégrer la trame réglementaire officielle de notre fédération dans RescueLearn.",
    "",
    `Organisme : ${organisme.name}`,
    `Fédération : ${federation}`,
    `Ville : ${organisme.city?.trim() || "—"}`,
    "",
    "Joignez vos modèles officiels (PDF, DOCX) à ce mail.",
  ].join("\n");
  return `mailto:${TEMPLATE_REQUEST_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
