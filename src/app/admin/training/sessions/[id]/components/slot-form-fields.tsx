"use client";

import { AlertTriangle, Calendar, Clock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  formatDuration,
  getSlotDurationMinutes,
  type SlotDraft,
} from "./slot-utils";

interface SlotFormFieldsProps {
  idPrefix: string;
  draft: SlotDraft;
  onChange: (next: SlotDraft) => void;
  disabled?: boolean;
  isOutOfSessionRange?: boolean;
  hasOverlap?: boolean;
  autoFocusLabel?: boolean;
  actionSlot?: React.ReactNode;
}

export function SlotFormFields({
  idPrefix,
  draft,
  onChange,
  disabled = false,
  isOutOfSessionRange = false,
  hasOverlap = false,
  autoFocusLabel = false,
  actionSlot,
}: SlotFormFieldsProps) {
  const durationMinutes = getSlotDurationMinutes(
    draft.startTime,
    draft.endTime
  );
  const hasInvalidTimeOrder =
    Boolean(draft.startTime) &&
    Boolean(draft.endTime) &&
    draft.endTime <= draft.startTime;

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <div
          className={cn(
            "space-y-1.5 sm:col-span-2",
            actionSlot ? "lg:col-span-3" : "lg:col-span-5"
          )}
        >
          <Label htmlFor={`${idPrefix}-label`} className="text-xs font-medium">
            Libellé
          </Label>
          <Input
            id={`${idPrefix}-label`}
            value={draft.label}
            onChange={(e) => onChange({ ...draft, label: e.target.value })}
            placeholder="Ex : Jour 1 - Matin"
            maxLength={120}
            disabled={disabled}
            autoFocus={autoFocusLabel}
            className="bg-background"
          />
        </div>

        <div className="space-y-1.5 lg:col-span-3">
          <Label
            htmlFor={`${idPrefix}-date`}
            className="flex items-center gap-1.5 text-xs font-medium"
          >
            <Calendar
              className="text-muted-foreground h-3.5 w-3.5"
              aria-hidden="true"
            />
            Date
          </Label>
          <Input
            id={`${idPrefix}-date`}
            type="date"
            value={draft.date}
            onChange={(e) => onChange({ ...draft, date: e.target.value })}
            disabled={disabled}
            aria-invalid={isOutOfSessionRange || undefined}
            className={cn(
              "bg-background tabular-nums",
              isOutOfSessionRange &&
                "border-warning-foreground/50 focus-visible:ring-warning-foreground/30"
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:col-span-1 lg:col-span-4">
          <div className="space-y-1.5">
            <Label
              htmlFor={`${idPrefix}-start`}
              className="flex items-center gap-1.5 text-xs font-medium"
            >
              <Clock
                className="text-muted-foreground h-3.5 w-3.5"
                aria-hidden="true"
              />
              Début
            </Label>
            <Input
              id={`${idPrefix}-start`}
              type="time"
              value={draft.startTime}
              onChange={(e) =>
                onChange({ ...draft, startTime: e.target.value })
              }
              disabled={disabled}
              aria-invalid={hasInvalidTimeOrder || undefined}
              className="bg-background tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <Label
                htmlFor={`${idPrefix}-end`}
                className="flex items-center gap-1.5 text-xs font-medium"
              >
                <Clock
                  className="text-muted-foreground h-3.5 w-3.5"
                  aria-hidden="true"
                />
                Fin
              </Label>
              {durationMinutes > 0 && (
                <span className="text-muted-foreground text-[11px] font-medium tabular-nums">
                  {formatDuration(durationMinutes)}
                </span>
              )}
            </div>
            <Input
              id={`${idPrefix}-end`}
              type="time"
              value={draft.endTime}
              onChange={(e) => onChange({ ...draft, endTime: e.target.value })}
              disabled={disabled}
              aria-invalid={hasInvalidTimeOrder || undefined}
              className={cn(
                "bg-background tabular-nums",
                hasInvalidTimeOrder &&
                  "border-destructive focus-visible:ring-destructive/30"
              )}
            />
          </div>
        </div>

        {actionSlot && (
          <div className="sm:col-span-2 lg:col-span-2">{actionSlot}</div>
        )}
      </div>

      {hasInvalidTimeOrder && (
        <p role="alert" className="text-destructive text-xs font-medium">
          L&apos;heure de fin doit être postérieure à l&apos;heure de début.
        </p>
      )}

      {!hasInvalidTimeOrder && (isOutOfSessionRange || hasOverlap) && (
        <div
          role="status"
          className="bg-warning text-warning-foreground flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-3 py-2 text-xs"
        >
          {isOutOfSessionRange && (
            <span className="flex items-center gap-1.5">
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              Date en dehors des dates prévues de la session.
            </span>
          )}
          {hasOverlap && (
            <span className="flex items-center gap-1.5">
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              Chevauchement horaire avec un autre créneau de cette journée.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
