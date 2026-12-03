"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import {
  missingFederationDocuments,
  type DocumentOrganisme,
} from "@/lib/documents/registry";
import { MissingTemplatesAlert } from "@/app/admin/training/sessions/[id]/components/close/missing-templates-alert";
import { SharedBrandingCard } from "./shared-branding-card";
import { MissingTemplateCard, TemplateCard } from "./template-card";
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

      {missingFederationDocuments(organisme.federation) && (
        <MissingTemplatesAlert organisme={organisme} />
      )}

      {sections.map((section) => (
        <section key={section.id} className="space-y-3">
          <h2 className="text-base font-semibold">{section.title}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {section.templates.map((template) =>
              template.available ? (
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
              ) : (
                <MissingTemplateCard
                  key={template.id}
                  template={template}
                  organisme={organisme}
                />
              )
            )}
          </div>
        </section>
      ))}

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
