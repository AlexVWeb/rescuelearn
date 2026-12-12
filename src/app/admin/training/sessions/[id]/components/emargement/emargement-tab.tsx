"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Download, Eye, EyeOff, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Slot, Inscription, SessionFormateurUser } from "../../../../types";
import { generateEmargementPDF } from "../../../../lib/pdf-emargement";
import { buildFormateurEmargementRows } from "../../../../lib/formateurs";
import {
  buildSessionTemplateVariables,
  resolveEffectiveChromeForRender,
  type OrganismeTemplatesClientData,
} from "@/lib/document-builder/runtime";
import { useEmargement } from "./hooks/use-emargement";
import { EmargementTable } from "./components/emargement-table";
import { StatusLegend } from "./components/status-legend";

export interface EmargementTabProps {
  sessionId: string;
  sessionTitle: string;
  sessionLocation?: string | null;
  sessionType?: string;
  sessionStatus?: string;
  slots: Slot[];
  inscriptions: Inscription[];
  formateurs?: SessionFormateurUser[];
  currentUserId?: string | null;
  canManageAllFormateurs?: boolean;
  formateur?: { lastName: string | null; firstName: string | null };
  organismeLogoBase64?: string | null;
  documentTemplates?: OrganismeTemplatesClientData;
}

export function EmargementTab({
  sessionId,
  sessionTitle,
  sessionLocation,
  sessionType,
  sessionStatus,
  slots,
  inscriptions,
  formateurs = [],
  currentUserId = null,
  canManageAllFormateurs = false,
  formateur,
  organismeLogoBase64,
  documentTemplates,
}: EmargementTabProps) {
  const isClosed = sessionStatus === "terminée" || sessionStatus === "annulée";

  const {
    loading,
    isAutoRefresh,
    setIsAutoRefresh,
    handleStatusChange,
    handleFormateurStatusChange,
    handleBulkStatusChange,
    handleGeneratePin,
    handleGenerateSessionPin,
  } = useEmargement({ sessionId, slots });

  const hasFormateurs =
    buildFormateurEmargementRows(formateurs, slots).length > 0;

  if (slots.length === 0 || (inscriptions.length === 0 && !hasFormateurs)) {
    const missingSlots = slots.length === 0;
    return (
      <div className="bg-muted/20 flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-10 text-center">
        <p className="text-muted-foreground text-sm">
          {missingSlots
            ? "Aucun créneau planifié : l'émargement se base sur le programme."
            : "Aucun stagiaire inscrit à cette session."}
        </p>
        <Button variant="outline" asChild>
          <Link
            href={`?phase=prepare&section=${missingSlots ? "programme" : "stagiaires"}`}
            scroll={false}
          >
            {missingSlots ? "Ajouter des créneaux" : "Inscrire des stagiaires"}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold">Tableau d&apos;émargement</h2>
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "h-8 px-2 text-xs",
              isAutoRefresh
                ? "text-success hover:bg-success/10 hover:text-success"
                : "text-muted-foreground hover:bg-muted"
            )}
            onClick={() => setIsAutoRefresh(!isAutoRefresh)}
            title={isAutoRefresh ? "Désactiver le direct" : "Activer le direct"}
          >
            {isAutoRefresh ? (
              <Eye className="mr-2 h-3.5 w-3.5" />
            ) : (
              <EyeOff className="mr-2 h-3.5 w-3.5" />
            )}
            {isAutoRefresh ? "Direct activé" : "Direct désactivé"}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {!isClosed && (
            <Button
              variant="outline"
              onClick={handleGenerateSessionPin}
              disabled={loading}
            >
              <RefreshCw
                className={cn("mr-2 h-4 w-4", loading && "animate-spin")}
              />
              Générer PIN global
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              const emargementSession = {
                title: sessionTitle,
                location: sessionLocation,
                type: sessionType,
                slots,
              };
              void generateEmargementPDF(
                emargementSession,
                slots,
                inscriptions,
                {
                  formateurs,
                  organismeLogoBase64,
                  templateConfig: resolveEffectiveChromeForRender(
                    documentTemplates,
                    "emargement"
                  ),
                  templateAssets: documentTemplates?.assetsBase64,
                  templateVariables: buildSessionTemplateVariables(
                    documentTemplates?.organismeVariables,
                    emargementSession,
                    formateur
                  ),
                }
              );
            }}
          >
            <Download className="mr-2 h-4 w-4" /> Exporter PDF
          </Button>
        </div>
      </div>

      <EmargementTable
        slots={slots}
        inscriptions={inscriptions}
        formateurs={formateurs}
        currentUserId={currentUserId}
        canManageAllFormateurs={canManageAllFormateurs}
        loading={loading}
        isClosed={isClosed}
        onStatusChange={handleStatusChange}
        onFormateurStatusChange={handleFormateurStatusChange}
        onBulkStatusChange={handleBulkStatusChange}
        onGeneratePin={handleGeneratePin}
      />

      <StatusLegend />
    </div>
  );
}
