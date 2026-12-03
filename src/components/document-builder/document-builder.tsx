"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { AlertTriangle } from "lucide-react";
import {
  clampRectToBounds,
  evaluateTemplateContract,
  getSampleVariableValues,
  isCompatibleTemplateLayout,
  storedTemplateLayoutSchema,
  type CanvasBlockType,
  type StoredTemplateLayout,
  type TemplateSignatureRequirement,
  type TemplateVariableRequirement,
  type VariableScope,
} from "@/lib/document-builder";
import { logger } from "@/lib/logger";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BlockInspector } from "./block-inspector";
import { BlockPalette } from "./block-palette";
import { BuilderCanvas } from "./builder-canvas";
import {
  buildContractSignatureBlock,
  buildContractVariableBlock,
  buildDroppedBlock,
  getZoneBlockList,
  isPaletteDragData,
  parseDropZoneId,
  resolveQuickAddZone,
} from "./builder-interaction-helpers";
import {
  BuilderToolbar,
  type PreviewMode,
  type ZoomLevel,
} from "./builder-toolbar";
import { ThemeInspector } from "./theme-inspector";
import {
  createDefaultBlock,
  type BuilderZoneKey,
  type DocumentBuilderProps,
} from "./types";
import {
  getZoneBounds,
  toStoredTemplateLayout,
  useBuilderState,
} from "./use-builder-state";

export function DocumentBuilder({
  templateKey,
  mode,
  initialLayout,
  sharedBranding,
  logoBase64,
  assets,
  variableValues,
  allowedScopes,
  bodyPreviewLabel,
  backgroundPreviewUrl,
  isLoadingBackground = false,
  onChromePreviewChange,
  onSave,
  onReset,
  onPreviewPdf,
  onUploadAsset,
  onDeleteAsset,
  isSaving = false,
  shortcutsDisabled = false,
}: DocumentBuilderProps) {
  const [zoom, setZoom] = useState<ZoomLevel>(0.75);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [snapToGuides, setSnapToGuides] = useState(true);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("sample");
  const [saveError, setSaveError] = useState<string | null>(null);

  const builder = useBuilderState({
    templateKey,
    mode,
    initialLayout,
    sharedBranding,
    shortcutsDisabled,
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  );

  // Notifie uniquement les changements theme/header/footer (ignore draft.overlay)
  const onChromePreviewChangeRef = useRef(onChromePreviewChange);
  useEffect(() => {
    onChromePreviewChangeRef.current = onChromePreviewChange;
  }, [onChromePreviewChange]);

  const chromeTheme = builder.draft.theme;
  const chromeHeader =
    builder.draft.kind === "full-page" ? null : builder.draft.header;
  const chromeFooter =
    builder.draft.kind === "full-page" ? null : builder.draft.footer;

  useEffect(() => {
    if (!onChromePreviewChangeRef.current || !chromeHeader || !chromeFooter) {
      return;
    }
    onChromePreviewChangeRef.current({
      theme: chromeTheme,
      header: chromeHeader,
      footer: chromeFooter,
    });
  }, [chromeTheme, chromeHeader, chromeFooter]);

  const effectiveScopes = useMemo<readonly VariableScope[]>(() => {
    if (allowedScopes) return allowedScopes;
    if (
      templateKey === "attestation" ||
      templateKey === "fiche-formative" ||
      mode === "full-page"
    ) {
      return ["shared", "session", "attestation"];
    }
    return ["shared", "session"];
  }, [allowedScopes, mode, templateKey]);

  const mergedVariableValues = useMemo(
    () => ({ ...getSampleVariableValues(), ...variableValues }),
    [variableValues]
  );

  const contractEvaluation = useMemo(() => {
    const candidate = toStoredTemplateLayout(templateKey, builder.draft);
    return evaluateTemplateContract(templateKey, candidate, sharedBranding);
  }, [templateKey, builder.draft, sharedBranding]);

  const hasValidationBlocker = !contractEvaluation.isValidForSave;
  const quickAddZone = resolveQuickAddZone(builder.draft, builder.selection);

  const handleQuickAddBlock = (type: CanvasBlockType, assetId?: string) => {
    const targetZone = resolveQuickAddZone(builder.draft, builder.selection);
    if (!targetZone) return;

    const existing = getZoneBlockList(builder.draft, targetZone);
    const bounds = getZoneBounds(builder.draft, targetZone);
    const offset = (existing.length % 5) * 4;
    const baseY =
      targetZone === "overlay" && builder.draft.kind !== "full-page"
        ? builder.draft.header.heightMm + 12 + offset
        : Math.min(4 + offset, Math.max(1, bounds.heightMm - 6));

    const rawBlock = createDefaultBlock(type, {
      x: 12 + offset,
      y: baseY,
      assetId,
      pageTarget:
        targetZone === "overlay" && contractEvaluation.contract?.multiPage
          ? type === "signature"
            ? "last"
            : "all"
          : undefined,
    });
    const clamped = clampRectToBounds(rawBlock, bounds, 0.5);
    builder.addBlock(targetZone, { ...rawBlock, ...clamped });
  };

  const handlePlaceContractSignature = (
    requirement: TemplateSignatureRequirement
  ) => {
    const targetZone: BuilderZoneKey =
      builder.draft.kind === "full-page" ? "page" : "overlay";
    builder.addBlock(
      targetZone,
      buildContractSignatureBlock(builder.draft, targetZone, requirement)
    );
  };

  const handlePlaceContractVariable = (
    requirement: TemplateVariableRequirement
  ) => {
    const targetZone: BuilderZoneKey =
      builder.draft.kind === "full-page" ? "page" : "overlay";
    builder.addBlock(
      targetZone,
      buildContractVariableBlock(
        builder.draft,
        targetZone,
        requirement,
        Boolean(contractEvaluation.contract?.multiPage)
      )
    );
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const data = event.active.data.current;
    if (!isPaletteDragData(data)) return;
    const targetZone = parseDropZoneId(event.over?.id);
    if (!targetZone) return;

    builder.addBlock(
      targetZone,
      buildDroppedBlock({
        draft: builder.draft,
        targetZone,
        blockType: data.blockType,
        assetId: data.assetId,
        multiPage: Boolean(contractEvaluation.contract?.multiPage),
        zoom,
        snapToGrid,
        snapToGuides,
        activeRect: event.active.rect.current.translated,
        overRect: event.over?.rect ?? null,
      })
    );
  };

  const buildValidatedLayout = (): StoredTemplateLayout | null => {
    const candidate = toStoredTemplateLayout(templateKey, builder.draft);
    const parsed = storedTemplateLayoutSchema.safeParse(candidate);
    if (
      !parsed.success ||
      !isCompatibleTemplateLayout(templateKey, parsed.data)
    ) {
      setSaveError(
        "La mise en page contient des valeurs invalides et ne peut pas être enregistrée."
      );
      return null;
    }
    return parsed.data;
  };

  const handleSave = async () => {
    setSaveError(null);
    if (hasValidationBlocker) return;
    const validLayout = buildValidatedLayout();
    if (!validLayout) return;
    try {
      await onSave(validLayout);
      builder.markSaved();
    } catch (error) {
      logger.error({ err: error }, "Erreur lors de l'enregistrement du modèle");
      setSaveError("Impossible d'enregistrer le modèle. Veuillez réessayer.");
    }
  };

  const handlePreviewPdf = async () => {
    if (!onPreviewPdf) return;
    setSaveError(null);
    const validLayout = buildValidatedLayout();
    if (validLayout) await onPreviewPdf(validLayout);
  };

  const handleReset = async () => {
    setSaveError(null);
    try {
      if (onReset) await onReset();
      builder.resetDraft();
    } catch (error) {
      logger.error(
        { err: error },
        "Erreur lors de la réinitialisation du modèle"
      );
      setSaveError(
        "Impossible de réinitialiser le modèle. Veuillez réessayer."
      );
    }
  };

  const activeBlock = builder.selectedBlock;
  const selectedZone = builder.selection?.zone;
  const selectedZoneReadOnly = Boolean(
    builder.draft.kind === "chrome-override" &&
    ((selectedZone === "header" && builder.draft.inheritHeader) ||
      (selectedZone === "footer" && builder.draft.inheritFooter))
  );

  return (
    <div data-testid="document-builder" className="flex flex-col gap-3">
      <BuilderToolbar
        zoom={zoom}
        onZoomChange={setZoom}
        snapToGrid={snapToGrid}
        onToggleSnapToGrid={() => setSnapToGrid((prev) => !prev)}
        snapToGuides={snapToGuides}
        onToggleSnapToGuides={() => setSnapToGuides((prev) => !prev)}
        previewMode={previewMode}
        onPreviewModeChange={setPreviewMode}
        canUndo={builder.canUndo}
        canRedo={builder.canRedo}
        onUndo={builder.undo}
        onRedo={builder.redo}
        isDirty={builder.isDirty}
        isSaving={isSaving}
        hasValidationBlocker={hasValidationBlocker}
        warningCount={contractEvaluation.warnings.length}
        onSave={() => void handleSave()}
        onReset={onReset ? () => void handleReset() : undefined}
        onPreviewPdf={onPreviewPdf ? () => void handlePreviewPdf() : undefined}
      />

      {hasValidationBlocker ? (
        <Alert
          variant="destructive"
          data-testid="attestation-signature-warning"
        >
          <AlertTriangle className="size-4" />
          <AlertTitle>Éléments obligatoires manquants</AlertTitle>
          <AlertDescription>
            Ce document signé électroniquement requiert avant enregistrement :{" "}
            <strong>
              {contractEvaluation.blockingErrors
                .map((issue) => issue.label)
                .join(", ")}
            </strong>
            .
          </AlertDescription>
        </Alert>
      ) : null}

      {saveError ? (
        <Alert variant="destructive" data-testid="builder-save-error">
          <AlertTriangle className="size-4" />
          <AlertDescription>{saveError}</AlertDescription>
        </Alert>
      ) : null}

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[256px_minmax(0,1fr)_280px]">
          <BlockPalette
            mode={mode}
            assets={assets}
            disabled={quickAddZone === null}
            contractEvaluation={contractEvaluation}
            onPlaceContractSignature={handlePlaceContractSignature}
            onPlaceContractVariable={handlePlaceContractVariable}
            onResetOverlay={
              builder.draft.kind === "chrome-override"
                ? builder.resetOverlay
                : undefined
            }
            onQuickAddBlock={handleQuickAddBlock}
            onUploadAsset={onUploadAsset}
            onDeleteAsset={onDeleteAsset}
          />

          <BuilderCanvas
            mode={mode}
            draft={builder.draft}
            zoom={zoom}
            snapToGrid={snapToGrid}
            snapToGuides={snapToGuides}
            previewSamples={previewMode === "sample"}
            variableValues={mergedVariableValues}
            logoBase64={logoBase64}
            assets={assets}
            selection={builder.selection}
            bodyPreviewLabel={bodyPreviewLabel}
            backgroundPreviewUrl={backgroundPreviewUrl}
            isLoadingBackground={isLoadingBackground}
            onSelectBlock={builder.selectBlock}
            onClearSelection={builder.clearSelection}
            onMoveBlock={builder.moveBlock}
            onResizeBlock={builder.resizeBlock}
            onDisableInheritance={(field) =>
              builder.setInheritFlag(field, false)
            }
          />

          {activeBlock && selectedZone ? (
            <BlockInspector
              block={activeBlock}
              zoneBounds={getZoneBounds(builder.draft, selectedZone)}
              readOnly={selectedZoneReadOnly}
              showPageTarget={
                selectedZone === "overlay" &&
                Boolean(contractEvaluation.contract?.multiPage)
              }
              allowedScopes={effectiveScopes}
              onUpdate={(patch) =>
                builder.updateBlock(selectedZone, activeBlock.id, patch)
              }
              onResize={(rect) =>
                builder.resizeBlock(selectedZone, activeBlock.id, rect)
              }
              onDelete={() => builder.deleteBlock(selectedZone, activeBlock.id)}
              onDuplicate={() =>
                builder.duplicateBlock(selectedZone, activeBlock.id)
              }
              onReorderZ={(dir) =>
                builder.reorderBlockZ(selectedZone, activeBlock.id, dir)
              }
            />
          ) : (
            <ThemeInspector
              draft={builder.draft}
              onUpdateTheme={builder.updateTheme}
              onUpdateZoneHeight={builder.updateZoneHeight}
              onSetInheritFlag={builder.setInheritFlag}
              onSetOrientation={builder.setOrientation}
            />
          )}
        </div>
      </DndContext>
    </div>
  );
}
