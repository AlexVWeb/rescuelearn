"use client";

import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  formatSupervisionSummary,
  isPseType,
  PSE_REGULATION_SOURCE,
  type GroupWarning,
} from "@/app/admin/training/lib/group-rules";

interface SupervisionWarningBannerProps {
  sessionType: string;
  isFC: boolean;
  traineeCount: number;
  warnings: GroupWarning[];
  isClosed: boolean;
  onEditSession?: () => void;
}

export function SupervisionWarningBanner({
  sessionType,
  isFC,
  traineeCount,
  warnings,
  isClosed,
  onEditSession,
}: SupervisionWarningBannerProps) {
  if (warnings.length === 0) return null;

  const summary = formatSupervisionSummary(sessionType, traineeCount, isFC);
  const needsEdit = warnings.some(
    (w) =>
      w.code === "missing_responsable_pedagogique" ||
      w.code === "over_max_trainees"
  );

  return (
    <Alert
      role="alert"
      className="border-amber-500/50 bg-amber-500/10 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400"
    >
      <TriangleAlert className="h-4 w-4" aria-hidden />
      <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
        <span>
          Avertissement d&apos;encadrement ({sessionType}
          {isPseType(sessionType)
            ? isFC
              ? " — Formation continue"
              : " — Formation initiale"
            : ""}
          )
        </span>
        {!isClosed && needsEdit && onEditSession && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 border-amber-600/40 bg-transparent text-xs hover:bg-amber-500/15"
            onClick={onEditSession}
          >
            Modifier la session
          </Button>
        )}
      </AlertTitle>
      <AlertDescription className="space-y-1.5 text-amber-900/90 dark:text-amber-200/90">
        <ul className="list-disc space-y-0.5 pl-4">
          {warnings.map((w) => (
            <li key={`${w.code}-${w.groupId ?? ""}`}>{w.message}</li>
          ))}
        </ul>
        {summary && (
          <p className="text-xs opacity-85">
            Règle applicable : {summary}
            {isPseType(sessionType) ? ` (${PSE_REGULATION_SOURCE})` : ""}.
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}
