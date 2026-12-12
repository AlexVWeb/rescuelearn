"use client";

import React, { useRef, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import {
  FileImage,
  Hash,
  Heading1,
  ImageOff,
  Minus,
  PenTool,
  Plus,
  Square,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import type {
  CanvasBlockType,
  ContractEvaluationResult,
  TemplateSignatureRequirement,
  TemplateVariableRequirement,
} from "@/lib/document-builder";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ContractChecklist } from "./contract-checklist";
import type {
  BuilderAsset,
  DocumentBuilderMode,
  PaletteDragData,
} from "./types";

interface PaletteItemConfig {
  type: CanvasBlockType;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  fullPageOnly?: boolean;
}

const PALETTE_ITEMS: readonly PaletteItemConfig[] = [
  {
    type: "logo",
    label: "Logo organisme",
    description: "Logo officiel",
    icon: FileImage,
  },
  {
    type: "heading",
    label: "Titre",
    description: "Titre ou sous-titre",
    icon: Heading1,
  },
  {
    type: "text",
    label: "Texte / Variables",
    description: "Paragraphe dynamique",
    icon: Type,
  },
  {
    type: "divider",
    label: "Séparateur",
    description: "Ligne horizontale/verticale",
    icon: Minus,
  },
  {
    type: "box",
    label: "Cadre / Fond",
    description: "Rectangle décoratif",
    icon: Square,
  },
  {
    type: "page-number",
    label: "Pagination",
    description: "Page X / Y",
    icon: Hash,
  },
  {
    type: "signature",
    label: "Signature",
    description: "Cadre de signature (variables)",
    icon: PenTool,
  },
];

function DraggablePaletteButton({
  item,
  disabled,
  onQuickAdd,
}: {
  item: PaletteItemConfig;
  disabled?: boolean;
  onQuickAdd: (type: CanvasBlockType) => void;
}) {
  const dragData: PaletteDragData = {
    source: "palette",
    blockType: item.type,
  };

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${item.type}`,
    data: dragData,
    disabled,
  });

  const Icon = item.icon;

  return (
    <button
      ref={setNodeRef}
      type="button"
      disabled={disabled}
      onClick={() => onQuickAdd(item.type)}
      data-testid={`palette-item-${item.type}`}
      className="bg-background hover:bg-accent/60 flex w-full cursor-grab items-center gap-2.5 rounded-md border px-2.5 py-2 text-left text-xs transition-colors active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
      style={{ opacity: isDragging ? 0.5 : undefined }}
      {...attributes}
      {...listeners}
    >
      <Icon className="text-muted-foreground size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{item.label}</div>
        <div className="text-muted-foreground truncate text-[11px]">
          {item.description}
        </div>
      </div>
      <Plus className="text-muted-foreground size-3.5 shrink-0" />
    </button>
  );
}

function DraggableAssetItem({
  asset,
  disabled,
  onQuickAdd,
  onDeleteAsset,
}: {
  asset: BuilderAsset;
  disabled?: boolean;
  onQuickAdd: (assetId: string) => void;
  onDeleteAsset?: (assetId: string) => Promise<void>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const dragData: PaletteDragData = {
    source: "palette",
    blockType: "image",
    assetId: asset.id,
  };

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:image:${asset.id}`,
    data: dragData,
    disabled,
  });

  const handleConfirmDelete = async () => {
    if (!onDeleteAsset || isDeleting) return;
    setIsDeleting(true);
    try {
      await onDeleteAsset(asset.id);
    } finally {
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div
      className="bg-background flex items-center gap-2 rounded-md border p-1.5"
      style={{ opacity: isDragging ? 0.5 : undefined }}
    >
      <button
        ref={setNodeRef}
        type="button"
        disabled={disabled}
        onClick={() => onQuickAdd(asset.id)}
        data-testid={`palette-asset-${asset.id}`}
        className="hover:bg-accent/50 flex min-w-0 flex-1 cursor-grab items-center gap-2 rounded p-1 text-left text-xs active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
        {...attributes}
        {...listeners}
      >
        {asset.dataUrl ? (
          // eslint-disable-next-line nextjs/no-img-element
          <img
            src={asset.dataUrl}
            alt={asset.label}
            className="size-8 shrink-0 rounded border object-contain"
          />
        ) : (
          <div className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded border">
            <ImageOff className="size-3.5" />
          </div>
        )}
        <span className="truncate font-medium">{asset.label}</span>
      </button>
      {onDeleteAsset ? (
        confirmDelete ? (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="h-6 px-2 text-[11px]"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              Confirmer
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-1.5 text-[11px]"
              disabled={isDeleting}
              onClick={() => setConfirmDelete(false)}
            >
              Annuler
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive size-7 shrink-0"
            onClick={() => setConfirmDelete(true)}
            aria-label={`Supprimer ${asset.label}`}
          >
            <Trash2 className="size-3.5" />
          </Button>
        )
      ) : null}
    </div>
  );
}

export interface BlockPaletteProps {
  mode: DocumentBuilderMode;
  assets: BuilderAsset[];
  disabled?: boolean;
  contractEvaluation?: ContractEvaluationResult;
  onPlaceContractSignature?: (
    requirement: TemplateSignatureRequirement
  ) => void;
  onPlaceContractVariable?: (requirement: TemplateVariableRequirement) => void;
  onResetOverlay?: () => void;
  onQuickAddBlock: (type: CanvasBlockType, assetId?: string) => void;
  onUploadAsset?: (file: File) => Promise<BuilderAsset | null>;
  onDeleteAsset?: (assetId: string) => Promise<void>;
}

export function BlockPalette({
  mode,
  assets,
  disabled = false,
  contractEvaluation,
  onPlaceContractSignature,
  onPlaceContractVariable,
  onResetOverlay,
  onQuickAddBlock,
  onUploadAsset,
  onDeleteAsset,
}: BlockPaletteProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const visibleItems = PALETTE_ITEMS.filter(
    (item) => !item.fullPageOnly || mode === "full-page"
  );

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onUploadAsset) return;
    setIsUploading(true);
    try {
      await onUploadAsset(file);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <aside
      data-testid="block-palette"
      className="bg-card flex flex-col gap-3 rounded-lg border p-3"
    >
      {contractEvaluation?.contract &&
      onPlaceContractSignature &&
      onPlaceContractVariable ? (
        <>
          <ContractChecklist
            evaluation={contractEvaluation}
            onPlaceSignature={onPlaceContractSignature}
            onPlaceVariable={onPlaceContractVariable}
            onResetOverlay={onResetOverlay}
          />
          <Separator />
        </>
      ) : null}

      <div>
        <h2 className="text-sm font-semibold">Blocs disponibles</h2>
        <p className="text-muted-foreground text-xs">
          Glissez ou cliquez pour ajouter
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        {visibleItems.map((item) => (
          <DraggablePaletteButton
            key={item.type}
            item={item}
            disabled={disabled}
            onQuickAdd={(type) => onQuickAddBlock(type)}
          />
        ))}
      </div>

      <Separator />

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold">Bibliothèque d&apos;images</h3>
          {onUploadAsset ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={handleFileChange}
                aria-label="Importer une image PNG ou JPEG"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="size-3.5" />
                {isUploading ? "Envoi..." : "Importer"}
              </Button>
            </>
          ) : null}
        </div>

        {assets.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            Aucune image importée (PNG/JPEG).
          </p>
        ) : (
          <div className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-0.5">
            {assets.map((asset) => (
              <DraggableAssetItem
                key={asset.id}
                asset={asset}
                disabled={disabled}
                onQuickAdd={(assetId) => onQuickAddBlock("image", assetId)}
                onDeleteAsset={onDeleteAsset}
              />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
