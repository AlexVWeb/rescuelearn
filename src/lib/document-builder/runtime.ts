import dayjs from "dayjs";
import type { TemplateId } from "@/lib/documents/catalog";
import {
  isFullPageEditableTemplate,
  resolveEffectiveChrome,
  type ChromeOverrideLayout,
  type DocumentTemplateKey,
  type FullPageTemplateLayout,
  type ResolvedChromeConfig,
  type SharedBrandingLayout,
  type StoredTemplateLayout,
  type TemplateVariableValues,
} from "./index";

// Helpers client-safe (aucune dépendance Prisma / R2 / React-PDF) pour résoudre
// la charte et les variables des modèles dans l'UI et les exports de session.

export interface OrganismeTemplateAssetItem {
  id: string;
  label: string;
  mimeType: string;
  size: number;
  dataUrl: string | null;
}

export interface OrganismeTemplatesClientData {
  shared: SharedBrandingLayout | null;
  templates: Partial<Record<DocumentTemplateKey, StoredTemplateLayout>>;
  assets: OrganismeTemplateAssetItem[];
  assetsBase64: Record<string, string>;
  organismeVariables: TemplateVariableValues;
}

/** Modèles compatibles avec l'éditeur de charte (en-tête / pied / couleurs). */
export const CHROME_CUSTOMIZABLE_TEMPLATE_IDS: readonly TemplateId[] = [
  "emargement",
  "fise-psc",
  "fiche-formative",
  "fise-pse1",
  "fise-pse2",
  "grille-pse1",
  "grille-pse2",
  "pv",
];

export function isChromeCustomizableTemplate(templateId: TemplateId): boolean {
  return CHROME_CUSTOMIZABLE_TEMPLATE_IDS.includes(templateId);
}

export function isCustomizableTemplate(templateId: TemplateId): boolean {
  return (
    isChromeCustomizableTemplate(templateId) ||
    isFullPageEditableTemplate(templateId)
  );
}

export function isTemplateCustomized(
  templates: Partial<Record<DocumentTemplateKey, StoredTemplateLayout>>,
  templateId: TemplateId
): boolean {
  return Boolean(templates[templateId]);
}

export function fiseTemplateIdForSessionType(sessionType?: string): TemplateId {
  if (sessionType === "PSE1") return "fise-pse1";
  if (sessionType === "PSE2") return "fise-pse2";
  return "fise-psc";
}

export function grilleTemplateIdForSessionType(
  sessionType?: string
): TemplateId | null {
  if (sessionType === "PSE1") return "grille-pse1";
  if (sessionType === "PSE2") return "grille-pse2";
  return null;
}

/**
 * Résout la configuration de charte à passer aux générateurs PDF.
 * Renvoie `undefined` si l'organisme n'a ni charte partagée ni surcharge pour ce modèle,
 * préservant ainsi 100 % du rendu historique par défaut.
 */
export function resolveEffectiveChromeForRender(
  data: Pick<OrganismeTemplatesClientData, "shared" | "templates"> | undefined,
  templateId: TemplateId
): ResolvedChromeConfig | undefined {
  if (!data) return undefined;

  const stored = data.templates[templateId];
  const override: ChromeOverrideLayout | null =
    stored && stored.kind === "chrome-override" ? stored : null;

  if (!data.shared && !override) {
    return undefined;
  }

  return resolveEffectiveChrome(data.shared, override, templateId);
}

/**
 * Renvoie le layout page complète sauvegardé si l'organisme a personnalisé
 * ce modèle (ex: Attestation), sinon `undefined` (rendu historique par défaut).
 */
export function resolveEffectiveFullPageForRender(
  data: Pick<OrganismeTemplatesClientData, "templates"> | undefined,
  templateId: TemplateId
): FullPageTemplateLayout | undefined {
  if (!data) return undefined;
  const stored = data.templates[templateId];
  return stored && stored.kind === "full-page" ? stored : undefined;
}

/** Résout un brouillon non enregistré en `ResolvedChromeConfig` pour l'aperçu PDF réel. */
export function resolveDraftChromeForPreview(
  shared: SharedBrandingLayout | null | undefined,
  draftLayout: StoredTemplateLayout,
  templateId?: TemplateId
): ResolvedChromeConfig | undefined {
  if (draftLayout.kind === "shared") {
    return resolveEffectiveChrome(draftLayout, null);
  }
  if (draftLayout.kind === "chrome-override") {
    return resolveEffectiveChrome(shared, draftLayout, templateId);
  }
  return undefined;
}

interface SessionVariableSlot {
  date: Date | string;
  startTime: string;
  endTime: string;
}

function computeSlotHours(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if (
    Number.isNaN(sh) ||
    Number.isNaN(sm) ||
    Number.isNaN(eh) ||
    Number.isNaN(em)
  ) {
    return 0;
  }
  return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
}

function formatSessionDates(session: {
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  slots?: SessionVariableSlot[];
}): string {
  const timestamps: number[] = [];
  for (const slot of session.slots ?? []) {
    const t = new Date(slot.date).getTime();
    if (!Number.isNaN(t)) timestamps.push(t);
  }
  if (session.startDate) {
    const t = new Date(session.startDate).getTime();
    if (!Number.isNaN(t)) timestamps.push(t);
  }
  if (session.endDate) {
    const t = new Date(session.endDate).getTime();
    if (!Number.isNaN(t)) timestamps.push(t);
  }
  if (timestamps.length === 0) return "";
  const minDate = dayjs(Math.min(...timestamps)).format("DD/MM/YYYY");
  const maxDate = dayjs(Math.max(...timestamps)).format("DD/MM/YYYY");
  return minDate !== maxDate ? `du ${minDate} au ${maxDate}` : minDate;
}

function formatSessionHoraires(slots?: SessionVariableSlot[]): string {
  if (!slots || slots.length === 0) return "";
  const starts = slots
    .map((s) => s.startTime)
    .filter(Boolean)
    .sort();
  const ends = slots
    .map((s) => s.endTime)
    .filter(Boolean)
    .sort();
  if (starts.length === 0 || ends.length === 0) return "";
  return `${starts[0]} - ${ends[ends.length - 1]}`;
}

export function buildSessionTemplateVariables(
  organismeVariables: TemplateVariableValues | undefined,
  session: {
    title: string;
    type?: string;
    location?: string | null;
    startDate?: Date | string | null;
    endDate?: Date | string | null;
    slots?: SessionVariableSlot[];
  },
  formateur?: { firstName: string | null; lastName: string | null },
  extra?: {
    equipePedagogique?: string[];
    responsablePedagogique?: string;
    signatureDate?: string;
  }
): TemplateVariableValues {
  const totalHours =
    Math.round(
      (session.slots ?? []).reduce(
        (sum, s) => sum + computeSlotHours(s.startTime, s.endTime),
        0
      ) * 10
    ) / 10;
  const firstName = formateur?.firstName?.trim() ?? "";
  const lastName = formateur?.lastName?.trim() ?? "";
  const fullName = [lastName, firstName].filter(Boolean).join(" ");
  const allNames =
    extra?.equipePedagogique && extra.equipePedagogique.length > 0
      ? extra.equipePedagogique.join(", ")
      : fullName;
  const today = dayjs().format("DD/MM/YYYY");

  return {
    ...organismeVariables,
    "document.today": today,
    "document.signatureDate": extra?.signatureDate ?? today,
    "session.title": session.title,
    "session.type": session.type ?? "",
    "session.location": session.location?.trim() ?? "",
    "session.dates": formatSessionDates(session),
    "session.horaires": formatSessionHoraires(session.slots),
    "session.durationHours": totalHours > 0 ? String(totalHours) : "",
    "session.durationLabel":
      totalHours > 0
        ? `${totalHours} ${totalHours > 1 ? "heures" : "heure"}`
        : "",
    "formateur.firstName": firstName,
    "formateur.lastName": lastName,
    "formateur.fullName": fullName,
    "formateur.allNames": allNames,
    "formateur.responsablePedagogique":
      extra?.responsablePedagogique?.trim() ?? "",
  };
}

export function buildAttestationTemplateVariables(
  organismeVariables: TemplateVariableValues | undefined,
  session: {
    title: string;
    type?: string;
    location?: string | null;
    startDate?: Date | string | null;
    endDate?: Date | string | null;
    slots?: SessionVariableSlot[];
  },
  inscription: {
    attestationResult?: string | null;
    attestationValidatedAt?: Date | string | null;
    trainee?: {
      civility?: string | null;
      firstName?: string | null;
      lastName?: string | null;
      dateOfBirth?: Date | string | null;
      birthPlace?: string | null;
    } | null;
  },
  formateur?: { firstName: string | null; lastName: string | null },
  options?: { signerName?: string; validatedAt?: string }
): TemplateVariableValues {
  const base = buildSessionTemplateVariables(
    organismeVariables,
    session,
    formateur
  );
  const traineeFirst = inscription.trainee?.firstName?.trim() ?? "";
  const traineeLast = inscription.trainee?.lastName?.trim() ?? "";
  const traineeFull = [traineeFirst, traineeLast].filter(Boolean).join(" ");
  const rawDob = inscription.trainee?.dateOfBirth;
  const dobFormatted =
    rawDob && !Number.isNaN(new Date(rawDob).getTime())
      ? dayjs(rawDob).format("DD/MM/YYYY")
      : "";
  const isAcquis = inscription.attestationResult === "acquis";
  const validatedAt =
    options?.validatedAt ??
    (inscription.attestationValidatedAt
      ? dayjs(inscription.attestationValidatedAt).format("DD/MM/YYYY")
      : dayjs().format("DD/MM/YYYY"));

  return {
    ...base,
    "document.signatureDate": validatedAt,
    ...(options?.signerName
      ? {
          "formateur.fullName": options.signerName,
          "formateur.allNames": options.signerName,
        }
      : {}),
    "stagiaire.civility": inscription.trainee?.civility?.trim() ?? "",
    "stagiaire.firstName": traineeFirst,
    "stagiaire.lastName": traineeLast,
    "stagiaire.fullName": traineeFull,
    "stagiaire.dateOfBirth": dobFormatted,
    "stagiaire.birthPlace": inscription.trainee?.birthPlace?.trim() ?? "",
    "attestation.resultLabel": isAcquis ? "Acquis" : "Non Acquis",
    "attestation.validatedAt": validatedAt,
  };
}
