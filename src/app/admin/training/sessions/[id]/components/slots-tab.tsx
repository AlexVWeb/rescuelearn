"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import "dayjs/locale/fr";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Clock,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createSlot } from "../../../actions";
import type { Slot } from "../../../types";
import { ResetSlotsButton } from "./reset-slots-button";
import { SlotFormFields } from "./slot-form-fields";
import { SlotRow } from "./slot-row";
import {
  dateInputToSlotDate,
  findOverlappingSlotIds,
  formatDuration,
  getNextSlotSuggestion,
  groupSlotsByDay,
  isDateWithinSession,
  validateSlotDraft,
  wouldOverlapWithOthers,
  type SlotDraft,
  type SlotSuggestion,
} from "./slot-utils";

dayjs.locale("fr");

interface SlotsTabProps {
  sessionId: string;
  slots: Slot[];
  sessionStartDate: Date | null;
  sessionEndDate: Date | null;
  sessionStatus?: string;
  recordedEmargementsBySlot?: Record<string, number>;
}

const EMPTY_DRAFT: SlotDraft = {
  label: "",
  date: "",
  startTime: "",
  endTime: "",
};

export function SlotsTab({
  sessionId,
  slots,
  sessionStartDate,
  sessionEndDate,
  sessionStatus,
  recordedEmargementsBySlot = {},
}: SlotsTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [slotDraft, setSlotDraft] = useState<SlotDraft>(EMPTY_DRAFT);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);

  const isClosed = sessionStatus === "terminée" || sessionStatus === "annulée";

  const suggestion = useMemo<SlotSuggestion | null>(
    () =>
      isClosed
        ? null
        : getNextSlotSuggestion(slots, sessionStartDate, sessionEndDate),
    [slots, sessionStartDate, sessionEndDate, isClosed]
  );

  // Tant que le brouillon est vierge (premier affichage ou après un ajout),
  // le formulaire reprend la suggestion ; dès que l'utilisateur saisit une valeur,
  // sa saisie est conservée.
  const isDraftPristine =
    !slotDraft.label &&
    !slotDraft.date &&
    !slotDraft.startTime &&
    !slotDraft.endTime;
  const newSlot: SlotDraft =
    isDraftPristine && suggestion ? suggestion : slotDraft;

  const validation = validateSlotDraft(newSlot);
  const isOutOfRange =
    Boolean(newSlot.date) &&
    !isDateWithinSession(newSlot.date, sessionStartDate, sessionEndDate);
  const newSlotOverlaps = wouldOverlapWithOthers(newSlot, slots);

  const dayGroups = useMemo(() => groupSlotsByDay(slots), [slots]);
  const overlappingSlotIds = useMemo(
    () => findOverlappingSlotIds(slots),
    [slots]
  );
  const totalMinutes = useMemo(
    () => dayGroups.reduce((acc, day) => acc + day.totalMinutes, 0),
    [dayGroups]
  );

  const showSuggestionChip =
    !isClosed &&
    suggestion !== null &&
    (newSlot.label !== suggestion.label ||
      newSlot.date !== suggestion.date ||
      newSlot.startTime !== suggestion.startTime ||
      newSlot.endTime !== suggestion.endTime);

  function handleAddSlot(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isClosed || isPending) return;

    if (!validation.valid) {
      toast.error(validation.error ?? "Veuillez remplir tous les champs");
      return;
    }

    startTransition(async () => {
      try {
        await createSlot(sessionId, {
          label: newSlot.label.trim(),
          date: dateInputToSlotDate(newSlot.date),
          startTime: newSlot.startTime,
          endTime: newSlot.endTime,
        });

        if (isOutOfRange) {
          toast.warning(
            "Créneau ajouté (date en dehors des dates prévues de la session)."
          );
        } else {
          toast.success("Créneau ajouté");
        }

        setSlotDraft(EMPTY_DRAFT);
        router.refresh();
      } catch (err) {
        logger.error("Failed to create slot", err);
        toast.error(
          err instanceof Error
            ? err.message
            : "Erreur lors de l'ajout du créneau"
        );
      }
    });
  }

  function applySuggestion() {
    if (!suggestion) return;
    setSlotDraft({
      label: suggestion.label,
      date: suggestion.date,
      startTime: suggestion.startTime,
      endTime: suggestion.endTime,
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Organisation des créneaux</CardTitle>
          <CardDescription>
            Définissez et ajustez les demi-journées de formation pour
            l&apos;émargement.
          </CardDescription>
          {sessionStartDate && sessionEndDate && (
            <CardAction>
              <Badge variant="outline" className="gap-1.5 tabular-nums">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {dayjs(sessionStartDate)
                  .startOf("day")
                  .format("DD/MM/YYYY")} –{" "}
                {dayjs(sessionEndDate).startOf("day").format("DD/MM/YYYY")}
              </Badge>
            </CardAction>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          {isClosed && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Session clôturée</AlertTitle>
              <AlertDescription>
                La session est clôturée. Les créneaux ne peuvent plus être
                modifiés.
              </AlertDescription>
            </Alert>
          )}

          {!isClosed && (
            <form
              onSubmit={handleAddSlot}
              className="bg-muted/25 space-y-3 rounded-xl border p-4"
            >
              <SlotFormFields
                idPrefix="new-slot"
                draft={newSlot}
                onChange={setSlotDraft}
                disabled={isPending}
                isOutOfSessionRange={isOutOfRange}
                hasOverlap={newSlotOverlaps}
                actionSlot={
                  <Button
                    type="submit"
                    disabled={isPending || !validation.valid}
                    className="w-full"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {isPending ? "Ajout…" : "Ajouter"}
                  </Button>
                }
              />

              {showSuggestionChip && suggestion && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-xs">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Sparkles
                      className="text-primary h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Suggestion :{" "}
                      <strong className="text-foreground font-medium">
                        {suggestion.label}
                      </strong>{" "}
                      le {dayjs(suggestion.date).format("DD/MM/YYYY")} (
                      {suggestion.startTime} – {suggestion.endTime})
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={applySuggestion}
                    className="h-7 px-2.5 text-xs"
                  >
                    Appliquer
                  </Button>
                </div>
              )}
            </form>
          )}

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold">Créneaux planifiés</h3>
                <Badge variant="secondary" className="tabular-nums">
                  {slots.length} créneau{slots.length > 1 ? "x" : ""}
                </Badge>
                {totalMinutes > 0 && (
                  <Badge
                    variant="outline"
                    className="text-muted-foreground gap-1 font-normal tabular-nums"
                  >
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {formatDuration(totalMinutes)} au total
                  </Badge>
                )}
              </div>

              {!isClosed && slots.length > 0 && (
                <ResetSlotsButton
                  sessionId={sessionId}
                  slotCount={slots.length}
                />
              )}
            </div>

            {slots.length === 0 ? (
              <div className="bg-muted/10 flex flex-col items-center justify-center rounded-xl border border-dashed py-10 text-center">
                <Calendar
                  className="text-muted-foreground/40 mb-2.5 h-8 w-8"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium">
                  Aucun créneau configuré pour le moment
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Ajoutez votre premier créneau ci-dessus pour ouvrir le suivi
                  d&apos;émargement.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {!isClosed && (
                  <p className="text-muted-foreground text-xs">
                    Cliquez sur « Modifier » ou double-cliquez sur un créneau
                    pour l&apos;éditer directement sans perdre les émargements.
                  </p>
                )}

                {dayGroups.map((group, index) => {
                  const isDayOutOfRange = !isDateWithinSession(
                    group.dateKey,
                    sessionStartDate,
                    sessionEndDate
                  );
                  return (
                    <section
                      key={group.dateKey}
                      aria-label={`Jour ${index + 1}, ${dayjs(group.date).format("dddd DD MMMM YYYY")}`}
                      className="space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className="font-medium tabular-nums"
                          >
                            Jour {index + 1}
                          </Badge>
                          <h4 className="text-sm font-medium capitalize">
                            {dayjs(group.date).format("dddd DD MMMM YYYY")}
                          </h4>
                          {isDayOutOfRange && (
                            <Badge
                              variant="outline"
                              className="border-warning-foreground/30 bg-warning text-warning-foreground gap-1 text-xs font-normal"
                            >
                              <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              Hors dates de session
                            </Badge>
                          )}
                        </div>
                        <span className="text-muted-foreground text-xs tabular-nums">
                          {group.slots.length} créneau
                          {group.slots.length > 1 ? "x" : ""}
                          {group.totalMinutes > 0 &&
                            ` (${formatDuration(group.totalMinutes)})`}
                        </span>
                      </div>

                      <ul className="bg-card divide-y overflow-hidden rounded-xl border">
                        {group.slots.map((slot) => (
                          <SlotRow
                            key={slot.id}
                            slot={slot}
                            allSlots={slots}
                            sessionStartDate={sessionStartDate}
                            sessionEndDate={sessionEndDate}
                            isClosed={isClosed}
                            isEditing={editingSlotId === slot.id}
                            isOverlapping={overlappingSlotIds.has(slot.id)}
                            recordedEmargements={
                              recordedEmargementsBySlot[slot.id] ?? 0
                            }
                            onStartEdit={() => setEditingSlotId(slot.id)}
                            onStopEdit={() =>
                              setEditingSlotId((current) =>
                                current === slot.id ? null : current
                              )
                            }
                          />
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
