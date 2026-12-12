import { z } from "zod";

export const SLOT_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const slotInputSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, "Le libellé du créneau est obligatoire")
      .max(120, "Le libellé ne peut pas dépasser 120 caractères"),
    date: z.coerce
      .date({ message: "La date du créneau est invalide" })
      .refine((value) => !Number.isNaN(value.getTime()), {
        message: "La date du créneau est invalide",
      }),
    startTime: z
      .string()
      .regex(SLOT_TIME_REGEX, "L'heure de début doit être au format HH:mm"),
    endTime: z
      .string()
      .regex(SLOT_TIME_REGEX, "L'heure de fin doit être au format HH:mm"),
  })
  .refine((value) => value.endTime > value.startTime, {
    message: "L'heure de fin doit être postérieure à l'heure de début",
    path: ["endTime"],
  });

export type SlotInput = {
  label: string;
  date: Date;
  startTime: string;
  endTime: string;
};

export function parseSlotInput(data: unknown): SlotInput {
  const result = slotInputSchema.safeParse(data);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new Error(firstIssue?.message ?? "Données du créneau invalides");
  }
  return result.data;
}
