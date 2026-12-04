"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import {
  AlertTriangle,
  Check,
  Clock,
  Pencil,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deleteSlot, updateSlot } from "../../../actions";
import type { Slot } from "../../../types";
import { SlotFormFields } from "./slot-form-fields";
import {
  dateInputToSlotDate,
  formatDuration,
  getSlotDurationMinutes,
  isDateWithinSession,
  isDraftDirty,
  toDateInputValue,
  validateSlotDraft,
  wouldOverlapWithOthers,
  type SlotDraft,
} from "./slot-utils";

interface SlotRowProps {
  slot: Slot;
  allSlots: Slot[];
  sessionStartDate: Date | null;
  sessionEndDate: Date | null;
  isClosed: boolean;
  isEditing: boolean;
  isOverlapping: boolean;
  recordedEmargements: number;
  onStartEdit: () => void;
  onStopEdit: () => void;
}

function buildDraftFromSlot(slot: Slot): SlotDraft {
  return {
    label: slot.label,
    date: toDateInputValue(slot.date),
    startTime: slot.startTime,
    endTime: slot.endTime,
  };
}

export function SlotRow({
  slot,
  allSlots,
  sessionStartDate,
  sessionEndDate,
  isClosed,
  isEditing,
  isOverlapping,
  recordedEmargements,
  onStartEdit,
  onStopEdit,
}: SlotRowProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<SlotDraft>(() => buildDraftFromSlot(slot));
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const durationMinutes = getSlotDurationMinutes(slot.startTime, slot.endTime);

  function openEdit() {
    if (isClosed) return;
    setDraft(buildDraftFromSlot(slot));
    onStartEdit();
  }

  function handleCancel() {
    setDraft(buildDraftFromSlot(slot));
    onStopEdit();
  }

  const validation = validateSlotDraft(draft);
  const dirty = isDraftDirty(draft, slot);
  const isDraftOutOfRange =
    Boolean(draft.date) &&
    !isDateWithinSession(draft.date, sessionStartDate, sessionEndDate);
  const draftOverlaps = wouldOverlapWithOthers(draft, allSlots, slot.id);

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isClosed || isPending) return;

    if (!validation.valid) {
      toast.error(
        validation.error ?? "Veuillez vérifier les champs du créneau"
      );
      return;
    }

    if (!dirty) {
      onStopEdit();
      return;
    }

    startTransition(async () => {
      try {
        await updateSlot(slot.id, {
          label: draft.label.trim(),
          date: dateInputToSlotDate(draft.date),
          startTime: draft.startTime,
          endTime: draft.endTime,
        });

        if (isDraftOutOfRange) {
          toast.warning(
            "Créneau mis à jour (date en dehors des dates prévues de la session)."
          );
        } else {
          toast.success("Créneau mis à jour");
        }

        onStopEdit();
        router.refresh();
      } catch (err) {
        logger.error("Failed to update slot", err);
        toast.error(
          err instanceof Error
            ? err.message
            : "Impossible de modifier le créneau"
        );
      }
    });
  }

  function handleDelete() {
    if (isClosed || isPending) return;
    startTransition(async () => {
      try {
        await deleteSlot(slot.id);
        toast.success("Créneau supprimé");
        setDeleteOpen(false);
        router.refresh();
      } catch (err) {
        logger.error("Failed to delete slot", err);
        toast.error(
          err instanceof Error
            ? err.message
            : "Impossible de supprimer le créneau"
        );
      }
    });
  }

  if (isEditing && !isClosed) {
    return (
      <li className="bg-muted/30 ring-primary/25 p-4 ring-1 ring-inset">
        <form
          onSubmit={handleSave}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              handleCancel();
            }
          }}
          className="space-y-3"
        >
          <SlotFormFields
            idPrefix={`edit-slot-${slot.id}`}
            draft={draft}
            onChange={setDraft}
            disabled={isPending}
            isOutOfSessionRange={isDraftOutOfRange}
            hasOverlap={draftOverlaps}
            autoFocusLabel
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-muted-foreground text-xs">
              {recordedEmargements > 0
                ? `${recordedEmargements} émargement${recordedEmargements > 1 ? "s enregistrés seront conservés" : " enregistré sera conservé"} sur ce créneau.`
                : "Entrée pour enregistrer, Échap pour annuler."}
            </p>
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancel}
                disabled={isPending}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Annuler
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending || !validation.valid || !dirty}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {isPending ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li
      onDoubleClick={openEdit}
      className="hover:bg-muted/30 flex flex-col justify-between gap-3 px-4 py-3 transition-colors sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5">
        <div className="bg-muted text-foreground inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium tabular-nums">
          <Clock
            className="text-muted-foreground h-3.5 w-3.5"
            aria-hidden="true"
          />
          <span>
            {slot.startTime} – {slot.endTime}
          </span>
          {durationMinutes > 0 && (
            <span className="text-muted-foreground text-xs font-normal">
              ({formatDuration(durationMinutes)})
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="truncate font-medium">{slot.label}</span>

          {isOverlapping && (
            <Badge
              variant="outline"
              className="border-warning-foreground/30 bg-warning text-warning-foreground gap-1 text-xs font-normal"
            >
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Chevauchement
            </Badge>
          )}

          {recordedEmargements > 0 && (
            <Badge
              variant="secondary"
              className="text-muted-foreground gap-1 text-xs font-normal tabular-nums"
            >
              <Users className="h-3 w-3" aria-hidden="true" />
              {recordedEmargements} émargement
              {recordedEmargements > 1 ? "s" : ""}
            </Badge>
          )}
        </div>
      </div>

      {!isClosed && (
        <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground h-8 px-2.5"
            onClick={openEdit}
            disabled={isPending}
            aria-label={`Modifier le créneau ${slot.label}`}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Modifier</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 w-8"
            onClick={() => setDeleteOpen(true)}
            disabled={isPending}
            aria-label={`Supprimer le créneau ${slot.label}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      )}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer « {slot.label} » ?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  Le créneau du{" "}
                  <span className="text-foreground font-medium">
                    {dayjs(slot.date).format("dddd DD MMMM YYYY")}
                  </span>{" "}
                  ({slot.startTime} – {slot.endTime}) sera supprimé du
                  programme.
                </p>
                {recordedEmargements > 0 && (
                  <p className="text-destructive font-medium">
                    Attention : {recordedEmargements} émargement
                    {recordedEmargements > 1
                      ? "s sont déjà enregistrés"
                      : " est déjà enregistré"}{" "}
                    sur ce créneau et seront définitivement supprimés. Pour
                    corriger un horaire ou un libellé sans perdre les présences,
                    utilisez plutôt « Modifier ».
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={isPending}
              className={buttonVariants({ variant: "destructive" })}
            >
              {isPending ? "Suppression…" : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}
