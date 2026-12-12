"use client";

import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  SIGNATURE_ROLE_LABELS,
  type ContractEvaluationResult,
  type TemplateSignatureRequirement,
  type TemplateVariableRequirement,
} from "@/lib/document-builder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface ContractChecklistProps {
  evaluation: ContractEvaluationResult;
  onPlaceSignature: (requirement: TemplateSignatureRequirement) => void;
  onPlaceVariable: (requirement: TemplateVariableRequirement) => void;
  onResetOverlay?: () => void;
}

export function ContractChecklist({
  evaluation,
  onPlaceSignature,
  onPlaceVariable,
  onResetOverlay,
}: ContractChecklistProps) {
  const { contract, signatures, variables, blockingErrors, warnings } =
    evaluation;
  if (!contract) return null;

  const missingCount = blockingErrors.length + warnings.length;

  return (
    <div
      data-testid="contract-checklist"
      className="bg-muted/30 flex flex-col gap-2.5 rounded-md border p-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold">Contrat du document</span>
        {blockingErrors.length > 0 ? (
          <Badge
            variant="destructive"
            className="h-5 px-1.5 text-[10px]"
            data-testid="contract-blocking-count"
          >
            {blockingErrors.length} requis
          </Badge>
        ) : missingCount > 0 ? (
          <Badge
            variant="warning"
            className="h-5 px-1.5 text-[10px]"
            data-testid="contract-warning-count"
          >
            {warnings.length} recomm.
          </Badge>
        ) : (
          <Badge
            variant="outline"
            className="h-5 border-emerald-500/40 bg-emerald-500/10 px-1.5 text-[10px] text-emerald-700"
            data-testid="contract-complete-badge"
          >
            Complet
          </Badge>
        )}
      </div>

      {signatures.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
            Signatures
          </span>
          {signatures.map(({ requirement, satisfied, blocking }) => (
            <div
              key={requirement.id}
              data-testid={`contract-item-${requirement.id}`}
              data-satisfied={satisfied ? "true" : "false"}
              className="bg-background flex items-center justify-between gap-1.5 rounded border px-2 py-1.5 text-[11px]"
            >
              <div className="flex min-w-0 items-start gap-1.5">
                {satisfied ? (
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                ) : blocking ? (
                  <AlertCircle className="text-destructive mt-0.5 size-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                )}
                <div className="min-w-0">
                  <div className="truncate font-medium">
                    {requirement.label}
                  </div>
                  <div className="text-muted-foreground truncate text-[10px]">
                    {requirement.acceptedRoles
                      .map((r) => SIGNATURE_ROLE_LABELS[r])
                      .join(" / ")}
                  </div>
                </div>
              </div>
              {!satisfied ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid={`contract-place-${requirement.id}`}
                  className="h-6 shrink-0 px-1.5 text-[10px]"
                  onClick={() => onPlaceSignature(requirement)}
                >
                  <Plus className="size-3" />
                  Placer
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {variables.length > 0 ? (
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
            Variables attendues
          </span>
          {variables.map(({ requirement, satisfied, blocking }) => (
            <div
              key={requirement.id}
              data-testid={`contract-item-${requirement.id}`}
              data-satisfied={satisfied ? "true" : "false"}
              className="bg-background flex items-center justify-between gap-1.5 rounded border px-2 py-1 text-[11px]"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {satisfied ? (
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                ) : blocking ? (
                  <AlertCircle className="text-destructive size-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="size-3.5 shrink-0 text-amber-500" />
                )}
                <span className="truncate" title={`{{${requirement.key}}}`}>
                  {requirement.label}
                </span>
              </div>
              {!satisfied ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid={`contract-place-${requirement.id}`}
                  className="h-6 shrink-0 px-1.5 text-[10px]"
                  onClick={() => onPlaceVariable(requirement)}
                >
                  <Plus className="size-3" />
                  Placer
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {onResetOverlay ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-testid="reset-overlay-button"
          className="text-muted-foreground h-7 justify-start px-2 text-[11px]"
          onClick={onResetOverlay}
        >
          <RotateCcw className="size-3" />
          Rétablir le calque par défaut
        </Button>
      ) : null}
    </div>
  );
}
