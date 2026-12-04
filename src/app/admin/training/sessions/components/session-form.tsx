"use client";

import dayjs from "dayjs";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { TriangleAlert } from "lucide-react";
import { logger } from "@/lib/logger";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { AddressAutocomplete } from "@/components/address-autocomplete";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { createTrainingSession, updateTrainingSession } from "../../actions";
import { DeleteSessionButton } from "./delete-session-button";
import {
  TrainingSession,
  SESSION_STATUS,
  type SessionFormateurUser,
} from "../../types";
import { formatFormateurName } from "../../lib/formateurs";
import {
  formatSupervisionSummary,
  isPseType,
  PSE_MAX_TRAINEES,
  PSE_MIN_TRAINEES,
  PSE_REGULATION_SOURCE,
} from "../../lib/group-rules";
import { formatSessionFormData, NO_RESPONSABLE } from "./session-form.utils";

const sessionSchema = z.object({
  title: z.string().min(3, "Titre requis"),
  type: z.enum(["PSC", "PSE1", "PSE2", "SST", "IPS", "FF", "FPS"]),
  location: z.string().min(2, "Lieu requis"),
  maxTrainees: z.number().min(1, "Minimum 1 stagiaire"),
  status: z.enum([
    SESSION_STATUS.PLANIFIEE,
    SESSION_STATUS.EN_COURS,
    SESSION_STATUS.TERMINEE,
    SESSION_STATUS.ANNULEE,
  ]),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  isFC: z.boolean(),
  responsablePedagogiqueId: z.string().optional(),
});

export type SessionFormValues = z.infer<typeof sessionSchema>;

interface SessionFormProps {
  sessionItem?: TrainingSession;
  /** Membres de l'organisme pouvant être responsable pédagogique */
  members?: SessionFormateurUser[];
  /** Formateurs affectés à la session, signalés dans la liste */
  formateurIds?: string[];
  onCancel?: () => void;
  onSuccess?: (id?: string) => void;
}

export function SessionForm({
  sessionItem,
  members = [],
  formateurIds = [],
  onCancel,
  onSuccess,
}: SessionFormProps) {
  const router = useRouter();

  const isClosed =
    sessionItem?.status === SESSION_STATUS.TERMINEE ||
    sessionItem?.status === SESSION_STATUS.ANNULEE;

  const form = useForm<SessionFormValues>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      title: sessionItem?.title || "",
      type: sessionItem?.type || "PSC",
      location: sessionItem?.location || "",
      maxTrainees: sessionItem?.maxTrainees || 10,
      status: sessionItem?.status || SESSION_STATUS.PLANIFIEE,
      startDate: sessionItem?.startDate
        ? dayjs(sessionItem.startDate).startOf("day").format("YYYY-MM-DD")
        : "",
      endDate: sessionItem?.endDate
        ? dayjs(sessionItem.endDate).startOf("day").format("YYYY-MM-DD")
        : "",
      isFC: sessionItem?.isFC ?? false,
      responsablePedagogiqueId:
        sessionItem?.responsablePedagogiqueId ?? NO_RESPONSABLE,
    },
  });

  const watchedType = useWatch({ control: form.control, name: "type" });
  const watchedIsFC = useWatch({ control: form.control, name: "isFC" });
  const watchedMaxTrainees = useWatch({
    control: form.control,
    name: "maxTrainees",
  });
  const watchedResponsable = useWatch({
    control: form.control,
    name: "responsablePedagogiqueId",
  });

  const pseCapacityAlerts: string[] = [];
  if (isPseType(watchedType) && Number(watchedMaxTrainees) > 0) {
    const cap = Number(watchedMaxTrainees);
    if (cap < PSE_MIN_TRAINEES) {
      pseCapacityAlerts.push(
        `Effectif minimum réglementaire en ${watchedType} : ${PSE_MIN_TRAINEES} apprenants.`
      );
    }
    if (cap > PSE_MAX_TRAINEES) {
      pseCapacityAlerts.push(
        `Effectif maximum réglementaire en ${watchedType} : ${PSE_MAX_TRAINEES} apprenants par session.`
      );
    }
    if (!watchedResponsable || watchedResponsable === NO_RESPONSABLE) {
      pseCapacityAlerts.push(
        `Un responsable pédagogique est obligatoire en ${watchedType}.`
      );
    }
  }
  const supervisionHint = formatSupervisionSummary(
    watchedType,
    Number(watchedMaxTrainees) || 0,
    watchedIsFC
  );

  async function onSubmit(data: SessionFormValues) {
    try {
      const formattedData = formatSessionFormData(data);

      if (sessionItem) {
        await updateTrainingSession(sessionItem.id, formattedData);
        toast.success("Session mise à jour");
        router.refresh();
        if (onSuccess) onSuccess(sessionItem.id);
      } else {
        const result = await createTrainingSession(formattedData);
        toast.success("Session créée");
        form.reset();
        if (onSuccess) {
          onSuccess(result.id);
        } else {
          router.push(`/admin/training/sessions/${result.id}`);
        }
      }
    } catch (error) {
      logger.error("Failed to save training session", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de l'enregistrement"
      );
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Titre (Ex: Session Grand Public)</FormLabel>
              <FormControl>
                <Input
                  placeholder="Formation d'Avril"
                  {...field}
                  disabled={isClosed}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type de formation</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={isClosed}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionnez un type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="PSC">PSC</SelectItem>
                    <SelectItem value="PSE1">PSE1</SelectItem>
                    <SelectItem value="PSE2">PSE2</SelectItem>
                    <SelectItem value="SST">SST</SelectItem>
                    <SelectItem value="IPS">IPS</SelectItem>
                    <SelectItem value="FF">FF</SelectItem>
                    <SelectItem value="FPS">FPS</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="maxTrainees"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max Stagiaires</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    {...field}
                    disabled={isClosed}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value ? Number(e.target.value) : ""
                      )
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="isFC"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start gap-3 rounded-md border p-4">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isClosed}
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>Formation Continue (FC)</FormLabel>
                <FormDescription>
                  Cochez si cette session est une formation continue annuelle
                </FormDescription>
              </div>
            </FormItem>
          )}
        />

        {supervisionHint && (
          <div
            role={pseCapacityAlerts.length > 0 ? "alert" : "note"}
            className={
              pseCapacityAlerts.length > 0
                ? "space-y-1 rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-xs text-amber-950 dark:text-amber-200"
                : "bg-muted/40 text-muted-foreground space-y-1 rounded-md border p-3 text-xs"
            }
          >
            <p className="flex items-center gap-1.5 font-medium">
              {pseCapacityAlerts.length > 0 && (
                <TriangleAlert
                  className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden
                />
              )}
              <span>
                Encadrement requis : {supervisionHint}
                {isPseType(watchedType) ? ` (${PSE_REGULATION_SOURCE})` : ""}.
              </span>
            </p>
            {pseCapacityAlerts.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-5">
                {pseCapacityAlerts.map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Lieu</FormLabel>
              <FormControl>
                <AddressAutocomplete
                  placeholder="Adresse ou salle"
                  {...field}
                  disabled={isClosed}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date de début prévisionnelle</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                    value={field.value || ""}
                    disabled={isClosed}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date de fin prévisionnelle</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                    value={field.value || ""}
                    disabled={isClosed}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="responsablePedagogiqueId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Responsable pédagogique</FormLabel>
              <Select
                onValueChange={field.onChange}
                value={field.value}
                disabled={isClosed}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Aucun" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value={NO_RESPONSABLE}>Aucun</SelectItem>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {formatFormateurName(member) || member.email}
                      {formateurIds.includes(member.id) && (
                        <span className="text-muted-foreground">
                          · formateur de la session
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                Mentionné sur les FISE PSE. Peut être l&apos;un des formateurs
                de la session.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {sessionItem && (
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Statut</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Statut" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {sessionItem.status !== SESSION_STATUS.TERMINEE && (
                      <SelectItem value={SESSION_STATUS.PLANIFIEE}>
                        Planifiée
                      </SelectItem>
                    )}
                    <SelectItem value={SESSION_STATUS.EN_COURS}>
                      En Cours
                    </SelectItem>
                    <SelectItem value={SESSION_STATUS.TERMINEE}>
                      Terminée
                    </SelectItem>
                    <SelectItem value={SESSION_STATUS.ANNULEE}>
                      Annulée
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="flex items-center justify-between pt-4">
          <div className="flex gap-2">
            {sessionItem && sessionItem.status !== SESSION_STATUS.TERMINEE && (
              <DeleteSessionButton
                sessionId={sessionItem.id}
                sessionTitle={sessionItem.title}
              />
            )}
          </div>
          <div className="flex gap-2">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Annuler
              </Button>
            )}
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? "Enregistrement..."
                : "Enregistrer"}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
