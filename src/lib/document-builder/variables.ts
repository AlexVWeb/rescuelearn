// Liste blanche des variables dynamiques utilisables dans les blocs texte.
// Aucun eval ni interprétation HTML : simple remplacement de jetons {{cle}}.

export type VariableScope = "shared" | "session" | "attestation";

export type VariableCategory =
  | "Organisme"
  | "Document"
  | "Session"
  | "Formateur"
  | "Stagiaire"
  | "Attestation";

export interface TemplateVariableDefinition {
  readonly key: string;
  readonly label: string;
  readonly category: VariableCategory;
  readonly scope: VariableScope;
  readonly sampleValue: string;
}

export const TEMPLATE_VARIABLES = [
  // Organisme (disponible partout, y compris en-tête/pied partagés)
  {
    key: "organisme.name",
    label: "Nom de l'organisme",
    category: "Organisme",
    scope: "shared",
    sampleValue: "Association de Secourisme Exemple",
  },
  {
    key: "organisme.headerText",
    label: "Texte d'en-tête (Profil)",
    category: "Organisme",
    scope: "shared",
    sampleValue: "Association de Secourisme Exemple\nLyon",
  },
  {
    key: "organisme.address",
    label: "Adresse",
    category: "Organisme",
    scope: "shared",
    sampleValue: "12 rue des Secours",
  },
  {
    key: "organisme.postalCode",
    label: "Code postal",
    category: "Organisme",
    scope: "shared",
    sampleValue: "69001",
  },
  {
    key: "organisme.city",
    label: "Ville",
    category: "Organisme",
    scope: "shared",
    sampleValue: "Lyon",
  },
  {
    key: "organisme.phone",
    label: "Téléphone",
    category: "Organisme",
    scope: "shared",
    sampleValue: "04 72 00 00 00",
  },
  {
    key: "organisme.email",
    label: "E-mail",
    category: "Organisme",
    scope: "shared",
    sampleValue: "contact@organisme-exemple.fr",
  },
  {
    key: "organisme.website",
    label: "Site web",
    category: "Organisme",
    scope: "shared",
    sampleValue: "https://organisme-exemple.fr",
  },
  {
    key: "organisme.siret",
    label: "SIRET",
    category: "Organisme",
    scope: "shared",
    sampleValue: "12345678900012",
  },
  {
    key: "organisme.agreementNumber",
    label: "Numéro d'agrément",
    category: "Organisme",
    scope: "shared",
    sampleValue: "AGR-2026-001",
  },

  // Document (dates disponibles partout)
  {
    key: "document.today",
    label: "Date du jour",
    category: "Document",
    scope: "shared",
    sampleValue: "03/12/2026",
  },
  {
    key: "document.signatureDate",
    label: "Date de signature",
    category: "Document",
    scope: "shared",
    sampleValue: "03/12/2026",
  },

  // Session
  {
    key: "session.title",
    label: "Intitulé de la formation",
    category: "Session",
    scope: "session",
    sampleValue: "Session exemple PSC",
  },
  {
    key: "session.type",
    label: "Type de formation",
    category: "Session",
    scope: "session",
    sampleValue: "PSC",
  },
  {
    key: "session.location",
    label: "Lieu de la formation",
    category: "Session",
    scope: "session",
    sampleValue: "Lyon",
  },
  {
    key: "session.dates",
    label: "Date(s) de la session",
    category: "Session",
    scope: "session",
    sampleValue: "15/06/2026",
  },
  {
    key: "session.horaires",
    label: "Horaires",
    category: "Session",
    scope: "session",
    sampleValue: "09:00 - 17:00",
  },
  {
    key: "session.durationHours",
    label: "Durée (nombre d'heures)",
    category: "Session",
    scope: "session",
    sampleValue: "7",
  },
  {
    key: "session.durationLabel",
    label: "Durée complète (ex: 7 heures)",
    category: "Session",
    scope: "session",
    sampleValue: "7 heures",
  },

  // Formateur
  {
    key: "formateur.fullName",
    label: "Nom complet du formateur",
    category: "Formateur",
    scope: "session",
    sampleValue: "Durand Paul",
  },
  {
    key: "formateur.firstName",
    label: "Prénom du formateur",
    category: "Formateur",
    scope: "session",
    sampleValue: "Paul",
  },
  {
    key: "formateur.lastName",
    label: "Nom du formateur",
    category: "Formateur",
    scope: "session",
    sampleValue: "Durand",
  },
  {
    key: "formateur.allNames",
    label: "Tous les formateurs de la session",
    category: "Formateur",
    scope: "session",
    sampleValue: "Durand Paul, Bernard Claire",
  },
  {
    key: "formateur.responsablePedagogique",
    label: "Responsable pédagogique",
    category: "Formateur",
    scope: "session",
    sampleValue: "Durand Paul",
  },

  // Stagiaire
  {
    key: "stagiaire.civility",
    label: "Civilité du stagiaire",
    category: "Stagiaire",
    scope: "attestation",
    sampleValue: "Mme",
  },
  {
    key: "stagiaire.firstName",
    label: "Prénom du stagiaire",
    category: "Stagiaire",
    scope: "attestation",
    sampleValue: "Marie",
  },
  {
    key: "stagiaire.lastName",
    label: "Nom du stagiaire",
    category: "Stagiaire",
    scope: "attestation",
    sampleValue: "Dupont",
  },
  {
    key: "stagiaire.fullName",
    label: "Nom complet du stagiaire",
    category: "Stagiaire",
    scope: "attestation",
    sampleValue: "Marie Dupont",
  },
  {
    key: "stagiaire.dateOfBirth",
    label: "Date de naissance du stagiaire",
    category: "Stagiaire",
    scope: "attestation",
    sampleValue: "12/03/1994",
  },
  {
    key: "stagiaire.birthPlace",
    label: "Lieu de naissance du stagiaire",
    category: "Stagiaire",
    scope: "attestation",
    sampleValue: "Lyon",
  },

  // Attestation
  {
    key: "attestation.resultLabel",
    label: "Résultat de l'évaluation",
    category: "Attestation",
    scope: "attestation",
    sampleValue: "Acquis",
  },
  {
    key: "attestation.validatedAt",
    label: "Date d'émission / validation",
    category: "Attestation",
    scope: "attestation",
    sampleValue: "15/06/2026",
  },
] as const satisfies readonly TemplateVariableDefinition[];

export type TemplateVariableKey = (typeof TEMPLATE_VARIABLES)[number]["key"];
export type TemplateVariableValues = Partial<
  Record<TemplateVariableKey, string>
>;

/** Jetons réservés à la pagination (résolus par React-PDF au moment du rendu). */
export const PAGINATION_TOKENS = ["page", "totalPages"] as const;

const KNOWN_VARIABLE_KEYS = new Set<string>(
  TEMPLATE_VARIABLES.map((v) => v.key)
);

const TOKEN_REGEX = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

export function isKnownVariableKey(key: string): key is TemplateVariableKey {
  return KNOWN_VARIABLE_KEYS.has(key);
}

export function getVariablesForScopes(
  scopes: readonly VariableScope[]
): readonly TemplateVariableDefinition[] {
  const allowed = new Set(scopes);
  return TEMPLATE_VARIABLES.filter((variable) => allowed.has(variable.scope));
}

export function getSampleVariableValues(): Record<TemplateVariableKey, string> {
  const entries = TEMPLATE_VARIABLES.map(
    (variable) => [variable.key, variable.sampleValue] as const
  );
  return Object.fromEntries(entries) as Record<TemplateVariableKey, string>;
}

/** Retourne les clés uniques de jetons `{{...}}` présents dans une chaîne. */
export function extractVariableTokens(template: string): string[] {
  const found = new Set<string>();
  for (const match of template.matchAll(TOKEN_REGEX)) {
    found.add(match[1]);
  }
  return [...found];
}

/** Retourne les jetons inconnus (hors liste blanche et hors pagination optionnelle). */
export function findUnknownVariables(
  template: string,
  options?: { allowPagination?: boolean }
): string[] {
  const paginationSet = new Set<string>(
    options?.allowPagination ? PAGINATION_TOKENS : []
  );
  return extractVariableTokens(template).filter(
    (token) => !KNOWN_VARIABLE_KEYS.has(token) && !paginationSet.has(token)
  );
}

/**
 * Remplace uniquement les jetons appartenant à la liste blanche.
 * - Une clé connue présente dans `values` est remplacée par sa valeur texte.
 * - Une clé connue absente de `values` devient `""` (pas de fuite de `{{...}}` sur le PDF final).
 * - Un jeton inconnu est laissé tel quel (aucune évaluation dynamique).
 */
export function interpolateTemplateText(
  template: string,
  values: TemplateVariableValues
): string {
  return template.replace(TOKEN_REGEX, (fullMatch, rawKey: string) => {
    if (!isKnownVariableKey(rawKey)) {
      return fullMatch;
    }
    return values[rawKey] ?? "";
  });
}
