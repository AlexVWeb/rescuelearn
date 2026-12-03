"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Keyboard, Loader2, Monitor } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentBuilder } from "@/components/document-builder/document-builder";
import type { BuilderAsset } from "@/components/document-builder/types";
import { useRegulatoryBackground } from "@/components/document-builder/use-regulatory-background";
import {
  SHARED_TEMPLATE_KEY,
  createDefaultAttestationLayout,
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  isFullPageEditableTemplate,
  resolveEffectiveChrome,
  resolveEffectiveFullPage,
  type DocumentTemplateKey,
  type DocumentTheme,
  type StoredTemplateLayout,
  type ZoneLayout,
} from "@/lib/document-builder";
import {
  resolveDraftChromeForPreview,
  type OrganismeTemplateAssetItem,
  type OrganismeTemplatesClientData,
} from "@/lib/document-builder/runtime";
import { logger } from "@/lib/logger";
import type { DocumentTemplate, TemplateId } from "@/lib/documents/catalog";
import type { DocumentOrganisme } from "@/lib/documents/registry";
import {
  deleteTemplateAssetAction,
  resetDocumentTemplateAction,
  saveDocumentTemplateAction,
  uploadTemplateAssetAction,
} from "@/app/actions/document-templates.actions";
import { buildTemplatePreview } from "./template-preview";

export type BuilderTarget =
  { kind: "shared" } | { kind: "template"; template: DocumentTemplate };

interface TemplateBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: BuilderTarget | null;
  organismeId: string;
  organisme: DocumentOrganisme;
  logoBase64: string | null;
  templatesData: OrganismeTemplatesClientData;
  onTemplateSaved: (
    key: DocumentTemplateKey,
    layout: StoredTemplateLayout
  ) => void;
  onTemplateReset: (key: DocumentTemplateKey) => void;
  onAssetUploaded: (asset: OrganismeTemplateAssetItem) => void;
  onAssetDeleted: (assetId: string) => void;
}

function getInitialLayoutForTarget(
  target: BuilderTarget,
  templatesData: OrganismeTemplatesClientData
): StoredTemplateLayout {
  if (target.kind === "shared") {
    return templatesData.shared ?? createDefaultSharedBranding();
  }
  const existing = templatesData.templates[target.template.id];
  if (isFullPageEditableTemplate(target.template.id)) {
    const existingFullPage =
      existing && existing.kind === "full-page" ? existing : null;
    return resolveEffectiveFullPage(
      templatesData.shared,
      existingFullPage,
      createDefaultAttestationLayout
    );
  }
  if (existing && existing.kind === "chrome-override") {
    return existing;
  }
  return createInheritingChromeOverride();
}

export function TemplateBuilderDialog({
  open,
  onOpenChange,
  target,
  organismeId,
  organisme,
  logoBase64,
  templatesData,
  onTemplateSaved,
  onTemplateReset,
  onAssetUploaded,
  onAssetDeleted,
}: TemplateBuilderDialogProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [liveChrome, setLiveChrome] = useState<{
    key: DocumentTemplateKey;
    chrome: { theme: DocumentTheme; header: ZoneLayout; footer: ZoneLayout };
  } | null>(null);

  const previewUrl = useMemo(
    () =>
      previewOpen && previewBlob ? URL.createObjectURL(previewBlob) : null,
    [previewOpen, previewBlob]
  );

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const templateKey: DocumentTemplateKey =
    !target || target.kind === "shared"
      ? SHARED_TEMPLATE_KEY
      : target.template.id;
  const isFullPage =
    Boolean(target) &&
    target?.kind === "template" &&
    isFullPageEditableTemplate(target.template.id);

  const initialLayout = useMemo(
    () => (target ? getInitialLayoutForTarget(target, templatesData) : null),
    [target, templatesData]
  );

  const backgroundChrome = useMemo(() => {
    if (!target || target.kind !== "template" || isFullPage) return null;
    if (liveChrome && liveChrome.key === templateKey) return liveChrome.chrome;
    const resolved = resolveEffectiveChrome(
      templatesData.shared,
      initialLayout?.kind === "chrome-override" ? initialLayout : null,
      target.template.id
    );
    return {
      theme: resolved.theme,
      header: resolved.header,
      footer: resolved.footer,
    };
  }, [
    target,
    isFullPage,
    liveChrome,
    templateKey,
    templatesData.shared,
    initialLayout,
  ]);

  const { backgroundPreviewUrl, isLoadingBackground } = useRegulatoryBackground(
    {
      enabled: Boolean(
        open && target && target.kind === "template" && !isFullPage
      ),
      templateId:
        target && target.kind === "template" ? target.template.id : null,
      page: target && target.kind === "template" ? target.template.page : 1,
      chrome: backgroundChrome,
      organisme,
      logoBase64,
      templatesData,
    }
  );

  const handleChromePreviewChange = useCallback(
    (chrome: {
      theme: DocumentTheme;
      header: ZoneLayout;
      footer: ZoneLayout;
    }) => {
      setLiveChrome((prev) =>
        prev &&
        prev.key === templateKey &&
        prev.chrome.theme === chrome.theme &&
        prev.chrome.header === chrome.header &&
        prev.chrome.footer === chrome.footer
          ? prev
          : { key: templateKey, chrome }
      );
    },
    [templateKey]
  );

  if (!target || !initialLayout) return null;

  const title =
    target.kind === "shared"
      ? "Charte partagée des documents"
      : `Personnaliser : ${target.template.title}`;
  const description =
    target.kind === "shared"
      ? "Modifiez l'en-tête, le pied de page et les couleurs appliqués par défaut à tous vos modèles."
      : isFullPage
        ? "Composez librement toute la page A4 : placez logos, titres, textes avec variables dynamiques et zone de signature."
        : "Héritez de la charte partagée ou personnalisez l'en-tête, le pied de page et placez vos blocs (signatures, dates, tampons) sur le calque libre.";

  const bodyPreviewLabel =
    target.kind === "shared"
      ? "Contenu métier du document (FISE, Grilles PSE, PV…)"
      : `Contenu réglementaire — ${target.template.title}`;

  const handleSave = async (layout: StoredTemplateLayout) => {
    setIsSaving(true);
    try {
      const result = await saveDocumentTemplateAction({
        organismeId,
        templateKey,
        layout,
      });
      if (!result.success) {
        toast.error(result.error);
        throw new Error(result.error);
      }
      onTemplateSaved(templateKey, result.data.layout);
      toast.success("Modèle enregistré");
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setIsSaving(true);
    try {
      const result = await resetDocumentTemplateAction({
        organismeId,
        templateKey,
      });
      if (!result.success) {
        toast.error(result.error);
        throw new Error(result.error);
      }
      onTemplateReset(templateKey);
      toast.success(
        target.kind === "shared"
          ? "Charte réinitialisée par défaut"
          : isFullPage
            ? "Modèle réinitialisé par défaut"
            : "Surcharge supprimée — retour à la charte partagée"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadAsset = async (
    file: File
  ): Promise<BuilderAsset | null> => {
    const formData = new FormData();
    formData.append("file", file);
    const result = await uploadTemplateAssetAction(formData, organismeId);
    if (!result.success) {
      toast.error(result.error);
      return null;
    }
    const asset: OrganismeTemplateAssetItem = {
      id: result.data.id,
      label: result.data.label,
      mimeType: result.data.mimeType,
      size: result.data.size,
      dataUrl: result.data.dataUrl,
    };
    onAssetUploaded(asset);
    toast.success("Image ajoutée");
    return asset;
  };

  const handleDeleteAsset = async (assetId: string) => {
    const result = await deleteTemplateAssetAction({ assetId, organismeId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    onAssetDeleted(assetId);
    toast.success("Image supprimée");
  };

  const handlePreviewPdf = async (draftLayout: StoredTemplateLayout) => {
    setPreviewLoading(true);
    setPreviewOpen(true);
    setPreviewBlob(null);
    try {
      const previewTemplateId: TemplateId =
        target.kind === "shared" ? "fise-psc" : target.template.id;
      const fullPageOverride =
        draftLayout.kind === "full-page" ? draftLayout : undefined;
      const chromeOverride = fullPageOverride
        ? undefined
        : resolveDraftChromeForPreview(
            templatesData.shared,
            draftLayout,
            target.kind === "template" ? target.template.id : undefined
          );
      const blob = await buildTemplatePreview(previewTemplateId, {
        organisme,
        logoBase64,
        templatesData,
        chromeOverride,
        fullPageOverride,
      });
      setPreviewBlob(blob);
    } catch (error) {
      logger.error("Impossible de générer l'aperçu PDF du brouillon", error);
      toast.error("Impossible de générer l'aperçu PDF");
      setPreviewOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const previewFileName =
    target.kind === "shared"
      ? "Apercu_Charte_Partagee.pdf"
      : `Apercu_${target.template.title.replace(/[^\w]+/g, "_")}.pdf`;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex h-[95vh] w-[96vw] max-w-[96vw] flex-col gap-3 overflow-hidden p-4 sm:max-w-[96vw]">
          <DialogHeader className="shrink-0">
            <div className="flex flex-wrap items-start justify-between gap-2 pr-8">
              <div>
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription>{description}</DialogDescription>
              </div>
              <p
                className="text-muted-foreground hidden items-center gap-1.5 text-xs lg:flex"
                aria-label="Raccourcis clavier de l'éditeur"
              >
                <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>
                  Flèches : ±1 mm · Maj+Flèches : ±0,5 mm · Cmd/Ctrl+Z : Annuler
                  · Suppr : Supprimer
                </span>
              </p>
            </div>
          </DialogHeader>

          <Alert className="shrink-0 lg:hidden">
            <Monitor className="h-4 w-4" aria-hidden />
            <AlertDescription className="text-xs">
              L&apos;éditeur visuel est optimisé pour un écran d&apos;ordinateur
              ou une tablette. Vous pouvez tout de même ajuster vos blocs et
              propriétés ci-dessous.
            </AlertDescription>
          </Alert>

          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            <DocumentBuilder
              key={templateKey}
              templateKey={templateKey}
              mode={isFullPage ? "full-page" : "chrome"}
              initialLayout={initialLayout}
              sharedBranding={templatesData.shared}
              logoBase64={logoBase64}
              assets={templatesData.assets}
              variableValues={templatesData.organismeVariables}
              bodyPreviewLabel={bodyPreviewLabel}
              onSave={handleSave}
              onReset={handleReset}
              onPreviewPdf={handlePreviewPdf}
              onUploadAsset={handleUploadAsset}
              onDeleteAsset={handleDeleteAsset}
              isSaving={isSaving}
              shortcutsDisabled={previewOpen}
              backgroundPreviewUrl={backgroundPreviewUrl}
              isLoadingBackground={isLoadingBackground}
              onChromePreviewChange={handleChromePreviewChange}
            />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="flex h-[90vh] max-w-4xl flex-col sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Aperçu PDF réel</DialogTitle>
            <DialogDescription>
              Rendu généré avec votre mise en page en cours et des données
              fictives.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-hidden rounded-md border">
            {previewLoading || !previewUrl ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="text-muted-foreground h-6 w-6 animate-spin" />
              </div>
            ) : (
              <iframe
                src={
                  target.kind === "template" && target.template.page
                    ? `${previewUrl}#page=${target.template.page}`
                    : previewUrl
                }
                title="Aperçu PDF réel du modèle"
                className="h-full w-full"
              />
            )}
          </div>
          <DialogFooter>
            <Button asChild disabled={!previewUrl}>
              <a href={previewUrl ?? undefined} download={previewFileName}>
                <Download className="mr-2 h-4 w-4" />
                Télécharger
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
