"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SHARED_TEMPLATE_KEY,
  type DocumentTemplateKey,
  type StoredTemplateLayout,
} from "@/lib/document-builder";
import {
  isChromeCustomizableTemplate,
  isCustomizableTemplate,
  isTemplateCustomized,
  type OrganismeTemplateAssetItem,
  type OrganismeTemplatesClientData,
} from "@/lib/document-builder/runtime";
import { documentTemplateSections } from "@/lib/documents/catalog";
import { federationLabel } from "@/lib/documents/federations";
import {
  TEMPLATE_DELIVERY_DAYS,
  buildTemplateRequestMailto,
  hasOfficialFederationVariant,
  type DocumentOrganisme,
} from "@/lib/documents/registry";
import { SharedBrandingCard } from "./shared-branding-card";
import { TemplateCard } from "./template-card";
import {
  TemplateBuilderDialog,
  type BuilderTarget,
} from "./template-builder-dialog";
import type { PreviewContext } from "./template-preview";

interface TemplatesTabProps {
  organismeId: string;
  organisme: DocumentOrganisme;
  logoBase64: string | null;
  initialTemplatesData: OrganismeTemplatesClientData;
}

export function TemplatesTab({
  organismeId,
  organisme,
  logoBase64,
  initialTemplatesData,
}: TemplatesTabProps) {
  const router = useRouter();
  const [localState, setLocalState] = useState<Omit<
    OrganismeTemplatesClientData,
    "organismeVariables"
  > | null>(null);
  const [builderTarget, setBuilderTarget] = useState<BuilderTarget | null>(
    null
  );

  const templatesData = useMemo<OrganismeTemplatesClientData>(
    () => ({
      shared: localState ? localState.shared : initialTemplatesData.shared,
      templates: localState
        ? localState.templates
        : initialTemplatesData.templates,
      assets: localState ? localState.assets : initialTemplatesData.assets,
      assetsBase64: localState
        ? localState.assetsBase64
        : initialTemplatesData.assetsBase64,
      organismeVariables: initialTemplatesData.organismeVariables,
    }),
    [initialTemplatesData, localState]
  );

  const updateLocalState = (
    updater: (
      prev: Omit<OrganismeTemplatesClientData, "organismeVariables">
    ) => Omit<OrganismeTemplatesClientData, "organismeVariables">
  ) => {
    setLocalState((prev) =>
      updater(
        prev ?? {
          shared: initialTemplatesData.shared,
          templates: initialTemplatesData.templates,
          assets: initialTemplatesData.assets,
          assetsBase64: initialTemplatesData.assetsBase64,
        }
      )
    );
  };

  const sections = documentTemplateSections(
    organisme.federation,
    organisme.federationName
  );
  // Stable entre rendus tant que les données ne changent pas : sert de clé d'aperçu
  const context = useMemo<PreviewContext>(
    () => ({ organisme, logoBase64, templatesData }),
    [organisme, logoBase64, templatesData]
  );

  const handleTemplateSaved = (
    key: DocumentTemplateKey,
    layout: StoredTemplateLayout
  ) => {
    updateLocalState((prev) => ({
      ...prev,
      shared:
        key === SHARED_TEMPLATE_KEY && layout.kind === "shared"
          ? layout
          : prev.shared,
      templates: {
        ...prev.templates,
        [key]: layout,
      },
    }));
    router.refresh();
  };

  const handleTemplateReset = (key: DocumentTemplateKey) => {
    updateLocalState((prev) => {
      const nextTemplates = { ...prev.templates };
      delete nextTemplates[key];
      return {
        ...prev,
        shared: key === SHARED_TEMPLATE_KEY ? null : prev.shared,
        templates: nextTemplates,
      };
    });
    router.refresh();
  };

  const handleAssetUploaded = (asset: OrganismeTemplateAssetItem) => {
    updateLocalState((prev) => ({
      ...prev,
      assets: [asset, ...prev.assets.filter((a) => a.id !== asset.id)],
      assetsBase64: asset.dataUrl
        ? { ...prev.assetsBase64, [asset.id]: asset.dataUrl }
        : prev.assetsBase64,
    }));
  };

  const handleAssetDeleted = (assetId: string) => {
    updateLocalState((prev) => {
      const nextBase64 = { ...prev.assetsBase64 };
      delete nextBase64[assetId];
      return {
        ...prev,
        assets: prev.assets.filter((a) => a.id !== assetId),
        assetsBase64: nextBase64,
      };
    });
  };

  return (
    <div className="space-y-8">
      <p className="text-muted-foreground text-sm">
        Aperçus générés avec une session fictive, le logo, l&apos;en-tête et la
        charte de votre organisme. Personnalisez la charte globale ou un modèle
        en particulier ci-dessous.
      </p>

      <SharedBrandingCard
        shared={templatesData.shared}
        onCustomize={() => setBuilderTarget({ kind: "shared" })}
      />

      {sections.map((section) => (
        <section key={section.id} className="space-y-3">
          <h2 className="text-base font-semibold">{section.title}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {section.templates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                context={context}
                canCustomize={isCustomizableTemplate(template.id)}
                isCustomized={isTemplateCustomized(
                  templatesData.templates,
                  template.id
                )}
                usesSharedBranding={
                  isChromeCustomizableTemplate(template.id) &&
                  templatesData.shared !== null
                }
                onCustomize={() =>
                  setBuilderTarget({ kind: "template", template })
                }
              />
            ))}
          </div>
        </section>
      ))}

      {!hasOfficialFederationVariant(organisme.federation) && (
        <div
          data-testid="federation-variant-callout"
          className="bg-muted/30 flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed p-4 sm:flex-row sm:items-center"
        >
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {federationLabel(organisme.federation, organisme.federationName)
                ? `Votre fédération (${federationLabel(organisme.federation, organisme.federationName)}) impose une trame spécifique ?`
                : "Votre fédération impose une trame réglementaire spécifique ?"}
            </p>
            <p className="text-muted-foreground text-xs">
              Tous les modèles ci-dessus sont déjà prêts à l&apos;emploi et
              personnalisables. Si vous avez besoin d&apos;un fond réglementaire
              propre à votre fédération, envoyez-nous vos documents officiels
              pour intégration sous {TEMPLATE_DELIVERY_DAYS} jours ouvrés.
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <a href={buildTemplateRequestMailto(organisme)}>
              <Mail className="mr-2 h-4 w-4" />
              Envoyer nos modèles
            </a>
          </Button>
        </div>
      )}

      <TemplateBuilderDialog
        open={builderTarget !== null}
        onOpenChange={(open) => {
          if (!open) setBuilderTarget(null);
        }}
        target={builderTarget}
        organismeId={organismeId}
        organisme={organisme}
        logoBase64={logoBase64}
        templatesData={templatesData}
        onTemplateSaved={handleTemplateSaved}
        onTemplateReset={handleTemplateReset}
        onAssetUploaded={handleAssetUploaded}
        onAssetDeleted={handleAssetDeleted}
      />
    </div>
  );
}
