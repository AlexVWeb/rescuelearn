import { prisma } from "@/lib/prisma";
import { getLogoAsBase64 } from "@/lib/organisme-logo";
import {
  buildOrganismeTemplateVariables,
  getOrganismeTemplatesData,
} from "./service";
import type { FullPageTemplateLayout, TemplateVariableValues } from "./index";

export interface LoadedAttestationTemplateOptions {
  templateLayout: FullPageTemplateLayout;
  logoBase64: string | null;
  templateAssets: Record<string, string>;
  organismeVariables: TemplateVariableValues;
}

interface OrganismeFields {
  name?: string | null;
  logo?: string | null;
  documentHeader?: string | null;
  address?: string | null;
  postalCode?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  siret?: string | null;
  agreementNumber?: string | null;
}

/**
 * Charge la configuration page complète de l'Attestation pour un organisme.
 * Renvoie `undefined` si l'organisme n'a pas personnalisé son attestation
 * (conserve ainsi le rendu historique par défaut).
 */
export async function loadOrganismeAttestationRenderOptions(
  organismeId: string,
  organisme?: OrganismeFields | null
): Promise<LoadedAttestationTemplateOptions | undefined> {
  // Sécurité pour les environnements de tests unitaires où Prisma n'est mocké que partiellement
  if (
    !prisma.organismeDocumentTemplate ||
    typeof prisma.organismeDocumentTemplate.findMany !== "function"
  ) {
    return undefined;
  }

  const loaded = await getOrganismeTemplatesData(organismeId, {
    assetsBase64Mode: "referenced",
  });
  const stored = loaded.templates.attestation;
  if (!stored || stored.kind !== "full-page") {
    return undefined;
  }

  let orgRecord: OrganismeFields | null = organisme ?? null;
  if (
    !orgRecord?.name &&
    prisma.organisme &&
    typeof prisma.organisme.findUnique === "function"
  ) {
    orgRecord = await prisma.organisme.findUnique({
      where: { id: organismeId },
      select: {
        name: true,
        logo: true,
        documentHeader: true,
        address: true,
        postalCode: true,
        city: true,
        phone: true,
        email: true,
        website: true,
        siret: true,
        agreementNumber: true,
      },
    });
  }

  const logoBase64 = orgRecord?.logo
    ? await getLogoAsBase64(orgRecord.logo)
    : null;
  const organismeVariables = orgRecord?.name
    ? buildOrganismeTemplateVariables({ ...orgRecord, name: orgRecord.name })
    : {};

  return {
    templateLayout: stored,
    logoBase64,
    templateAssets: loaded.assetsBase64,
    organismeVariables,
  };
}
