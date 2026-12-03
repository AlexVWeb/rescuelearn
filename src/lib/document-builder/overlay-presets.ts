import type { TemplateId } from "@/lib/documents/catalog";
import type { CanvasBlock, OverlayPageTarget, SignatureRole } from "./schema";

type SignatureBlock = Extract<CanvasBlock, { type: "signature" }>;

function createPresetSignatureBlock(params: {
  id: string;
  role: SignatureRole;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  showMetadata?: boolean;
  fontSize?: number;
  pageTarget?: OverlayPageTarget;
}): SignatureBlock {
  return {
    id: params.id,
    type: "signature",
    role: params.role,
    x: params.x,
    y: params.y,
    width: params.width,
    height: params.height,
    zIndex: 10,
    visible: true,
    label: params.label,
    showMetadata: params.showMetadata ?? true,
    fontSize: params.fontSize ?? 9,
    ...(params.pageTarget ? { pageTarget: params.pageTarget } : {}),
  };
}

/**
 * Retourne les blocs pré-positionnés par défaut sur le calque de surcharge
 * d'un modèle réglementaire, calibrés en millimètres par rapport au rendu PDF
 * avec en-tête (26 mm) et pied de page (14 mm) par défaut.
 *
 * Chaque appel retourne des copies fraîches pour éviter toute mutation partagée.
 */
export function getDefaultOverlayBlocks(templateId: TemplateId): CanvasBlock[] {
  switch (templateId) {
    case "fise-psc":
      // Placé sous « SIGNATURE ET NOM DU FORMATEUR » en bas à gauche de la FISE PSC
      return [
        createPresetSignatureBlock({
          id: "overlay-fise-psc-sig-formateur",
          role: "formateur",
          x: 14,
          y: 232,
          width: 82,
          height: 34,
          label: "{{formateur.fullName}}",
        }),
      ];

    case "fiche-formative":
      // Placé dans le double encadré bas (formateur à gauche, participant à droite)
      return [
        createPresetSignatureBlock({
          id: "overlay-fiche-formative-sig-formateur",
          role: "formateur",
          x: 16,
          y: 244,
          width: 84,
          height: 30,
          label: "{{formateur.fullName}}",
        }),
        createPresetSignatureBlock({
          id: "overlay-fiche-formative-sig-participant",
          role: "participant",
          x: 110,
          y: 244,
          width: 84,
          height: 30,
          label: "{{stagiaire.fullName}}",
          showMetadata: false,
        }),
      ];

    case "pv":
      // Placé à droite de « Nom et signature du ou des formateur(s) », sur la dernière page
      return [
        createPresetSignatureBlock({
          id: "overlay-pv-sig-formateur",
          role: "formateur",
          x: 112,
          y: 218,
          width: 84,
          height: 34,
          label: "{{formateur.allNames}}",
          pageTarget: "last",
        }),
      ];

    case "emargement":
      // A4 paysage (297×210) : en bas à droite au-dessus du pied de page, sur la dernière page
      return [
        createPresetSignatureBlock({
          id: "overlay-emargement-sig-formateur",
          role: "formateur",
          x: 205,
          y: 158,
          width: 80,
          height: 34,
          label: "Formateur(s) : {{formateur.allNames}}",
          pageTarget: "last",
        }),
      ];

    case "grille-pse1":
    case "grille-pse2":
      // Placé en bas à droite à côté de « Observations : »
      return [
        createPresetSignatureBlock({
          id: `overlay-${templateId}-sig-formateur`,
          role: "formateur",
          x: 122,
          y: 250,
          width: 76,
          height: 28,
          label: "{{formateur.responsablePedagogique}}",
          fontSize: 8.5,
        }),
      ];

    case "fise-pse1":
    case "fise-pse2":
    case "attestation":
    default:
      return [];
  }
}
