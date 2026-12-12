import { describe, it, expect } from "vitest";
import { parseSlotInput, slotInputSchema } from "./slot-schema";

describe("slot-schema", () => {
  const validPayload = {
    label: "  Jour 1 - Matin  ",
    date: new Date("2026-05-12T12:00:00.000Z"),
    startTime: "09:00",
    endTime: "12:30",
  };

  it("valide et nettoie un créneau conforme", () => {
    const parsed = parseSlotInput(validPayload);
    expect(parsed.label).toBe("Jour 1 - Matin");
    expect(parsed.date).toBeInstanceOf(Date);
    expect(parsed.startTime).toBe("09:00");
    expect(parsed.endTime).toBe("12:30");
  });

  it("accepte une date au format chaîne ISO et la convertit en Date", () => {
    const parsed = parseSlotInput({
      ...validPayload,
      date: "2026-05-12T12:00:00.000Z",
    });
    expect(parsed.date).toBeInstanceOf(Date);
    expect(parsed.date.toISOString()).toBe("2026-05-12T12:00:00.000Z");
  });

  it("rejette un libellé vide ou composé uniquement d'espaces", () => {
    expect(() => parseSlotInput({ ...validPayload, label: "   " })).toThrow(
      "Le libellé du créneau est obligatoire"
    );
  });

  it("rejette un libellé de plus de 120 caractères", () => {
    expect(() =>
      parseSlotInput({ ...validPayload, label: "a".repeat(121) })
    ).toThrow("Le libellé ne peut pas dépasser 120 caractères");
  });

  it("rejette une date invalide", () => {
    expect(() =>
      parseSlotInput({ ...validPayload, date: "not-a-date" })
    ).toThrow("La date du créneau est invalide");
  });

  it("rejette une heure de début ou de fin mal formatée", () => {
    expect(() =>
      parseSlotInput({ ...validPayload, startTime: "9h00" })
    ).toThrow("L'heure de début doit être au format HH:mm");

    expect(() => parseSlotInput({ ...validPayload, endTime: "25:00" })).toThrow(
      "L'heure de fin doit être au format HH:mm"
    );
  });

  it("rejette une heure de fin antérieure ou égale à l'heure de début", () => {
    expect(() =>
      parseSlotInput({ ...validPayload, startTime: "12:30", endTime: "12:30" })
    ).toThrow("L'heure de fin doit être postérieure à l'heure de début");

    expect(() =>
      parseSlotInput({ ...validPayload, startTime: "14:00", endTime: "12:30" })
    ).toThrow("L'heure de fin doit être postérieure à l'heure de début");
  });

  it("expose un schéma utilisable avec safeParse", () => {
    const result = slotInputSchema.safeParse({
      ...validPayload,
      endTime: "08:00",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["endTime"]);
    }
  });
});
