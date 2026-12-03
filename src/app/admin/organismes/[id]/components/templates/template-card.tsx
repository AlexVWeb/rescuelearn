"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, FileX, Loader2, Mail, Paintbrush } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { logger } from "@/lib/logger";
import type { DocumentTemplate } from "@/lib/documents/catalog";
import {
  buildTemplateRequestMailto,
  TEMPLATE_DELIVERY_DAYS,
  type DocumentOrganisme,
} from "@/lib/documents/registry";
import { PdfThumbnail } from "./pdf-thumbnail";
import {
  computeTemplatePreviewCacheKey,
  getCachedTemplatePreview,
} from "./preview-cache";
import { buildTemplatePreview, type PreviewContext } from "./template-preview";

function TemplateBadges({
  template,
  canCustomize,
  isCustomized,
  usesSharedBranding,
}: {
  template: DocumentTemplate;
  canCustomize?: boolean;
  isCustomized?: boolean;
  usesSharedBranding?: boolean;
}) {
  return (
    <div className="flex shrink-0 flex-wrap justify-end gap-1">
      {canCustomize && isCustomized && (
        <Badge variant="outline" className="border-primary text-primary">
          Personnalisé
        </Badge>
      )}
      {canCustomize && !isCustomized && usesSharedBranding && (
        <Badge variant="outline">Charte</Badge>
      )}
      <Badge
        variant={template.formation === "Commun" ? "secondary" : "default"}
      >
        {template.formation}
      </Badge>
    </div>
  );
}

export function TemplateCard({
  template,
  context,
  canCustomize,
  isCustomized,
  usesSharedBranding,
  onCustomize,
}: {
  template: DocumentTemplate;
  context: PreviewContext;
  canCustomize: boolean;
  isCustomized: boolean;
  usesSharedBranding: boolean;
  onCustomize: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const cacheKey = useMemo(
    () => computeTemplatePreviewCacheKey(template.id, context),
    [template.id, context]
  );
  // Résultat lié à la clé exacte du modèle : éditer un autre modèle ne déclenche aucun rechargement ici
  const [preview, setPreview] = useState<{
    key: string;
    blob: Blob | null;
  } | null>(null);
  const [open, setOpen] = useState(false);

  // Génère l'aperçu seulement quand la carte approche de l'écran
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Régénère uniquement si les entrées effectives de CE modèle changent
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    getCachedTemplatePreview(cacheKey, () =>
      buildTemplatePreview(template.id, context)
    )
      .then((blob) => {
        if (!cancelled) setPreview({ key: cacheKey, blob });
      })
      .catch((e) => {
        logger.error(e);
        if (!cancelled) setPreview({ key: cacheKey, blob: null });
      });
    return () => {
      cancelled = true;
    };
  }, [visible, template.id, cacheKey, context]);

  const current = preview?.key === cacheKey ? preview : null;
  const blob = current?.blob ?? null;
  const failed = !!current && !current.blob;

  return (
    <>
      <div
        ref={ref}
        className="group bg-card hover:border-primary flex flex-col overflow-hidden rounded-lg border transition-colors"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={!blob}
          className="focus-visible:ring-ring flex-1 text-left focus-visible:ring-2 focus-visible:outline-none disabled:cursor-wait"
        >
          <div className="bg-muted/40 flex aspect-[3/4] items-center justify-center overflow-hidden border-b">
            {blob ? (
              <PdfThumbnail
                blob={blob}
                title={template.title}
                page={template.page}
              />
            ) : failed ? (
              <div className="text-muted-foreground flex h-full items-center p-4 text-center text-xs">
                Aperçu indisponible
              </div>
            ) : (
              <Skeleton className="h-full w-full rounded-none" />
            )}
          </div>
          <div className="space-y-1.5 p-3">
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-medium">{template.title}</span>
              <TemplateBadges
                template={template}
                canCustomize={canCustomize}
                isCustomized={isCustomized}
                usesSharedBranding={usesSharedBranding}
              />
            </div>
            <p className="text-muted-foreground text-xs">
              {template.description}
            </p>
          </div>
        </button>

        {canCustomize && (
          <div className="border-t px-3 py-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={onCustomize}
            >
              <Paintbrush className="mr-2 h-3.5 w-3.5" />
              Personnaliser
            </Button>
          </div>
        )}
      </div>

      {blob && (
        <TemplatePreviewDialog
          open={open}
          onOpenChange={setOpen}
          template={template}
          blob={blob}
          canCustomize={canCustomize}
          onCustomize={() => {
            setOpen(false);
            onCustomize();
          }}
        />
      )}
    </>
  );
}

function TemplatePreviewDialog({
  open,
  onOpenChange,
  template,
  blob,
  canCustomize,
  onCustomize,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: DocumentTemplate;
  blob: Blob;
  canCustomize: boolean;
  onCustomize: () => void;
}) {
  const url = useMemo(
    () => (open ? URL.createObjectURL(blob) : null),
    [open, blob]
  );
  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const fileName = `Modele_${template.title.replace(/[^\w]+/g, "_")}.pdf`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] max-w-4xl flex-col sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{template.title}</DialogTitle>
          <DialogDescription>
            Aperçu avec des données fictives.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-hidden rounded-md border">
          {url ? (
            <iframe
              src={template.page ? `${url}#page=${template.page}` : url}
              title={`Aperçu : ${template.title}`}
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="text-muted-foreground h-6 w-6 animate-spin" />
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {canCustomize ? (
            <Button type="button" variant="outline" onClick={onCustomize}>
              <Paintbrush className="mr-2 h-4 w-4" />
              Personnaliser ce modèle
            </Button>
          ) : (
            <span />
          )}
          <Button asChild disabled={!url}>
            <a href={url ?? undefined} download={fileName}>
              <Download className="mr-2 h-4 w-4" />
              Télécharger
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MissingTemplateCard({
  template,
  organisme,
}: {
  template: DocumentTemplate;
  organisme: DocumentOrganisme;
}) {
  return (
    <div className="bg-muted/20 overflow-hidden rounded-lg border border-dashed">
      <div className="text-muted-foreground flex aspect-[3/4] flex-col items-center justify-center gap-3 border-b border-dashed p-4 text-center">
        <FileX className="h-8 w-8" />
        <p className="text-xs">
          Modèle non disponible pour votre fédération. Intégré sous{" "}
          {TEMPLATE_DELIVERY_DAYS} jours ouvrés après réception.
        </p>
        <Button asChild size="sm" variant="outline">
          <a href={buildTemplateRequestMailto(organisme)}>
            <Mail className="mr-2 h-4 w-4" />
            Envoyer mes modèles
          </a>
        </Button>
      </div>
      <div className="space-y-1.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <span className="text-sm font-medium">{template.title}</span>
          <TemplateBadges template={template} />
        </div>
        <p className="text-muted-foreground text-xs">{template.description}</p>
      </div>
    </div>
  );
}
