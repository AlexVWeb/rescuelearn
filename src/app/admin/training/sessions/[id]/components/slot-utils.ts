import dayjs from "dayjs";
import { Slot } from "../../../types";
import { SLOT_TIME_REGEX } from "../../../lib/slot-schema";

export interface SlotSuggestion {
  label: string;
  startTime: string;
  endTime: string;
  date: string; // ISO format yyyy-MM-dd
}

export interface SlotDraft {
  label: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface SlotDayGroup {
  dateKey: string; // YYYY-MM-DD
  date: Date;
  slots: Slot[];
  totalMinutes: number;
}

export function toDateInputValue(date: Date): string {
  return dayjs(date).startOf("day").format("YYYY-MM-DD");
}

export function dateInputToSlotDate(dateStr: string): Date {
  return dayjs(dateStr).hour(12).minute(0).second(0).millisecond(0).toDate();
}

export function toMinutes(time: string): number | null {
  if (!SLOT_TIME_REGEX.test(time)) return null;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function getSlotDurationMinutes(
  startTime: string,
  endTime: string
): number {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start === null || end === null || end <= start) return 0;
  return end - start;
}

export function formatDuration(totalMinutes: number): string {
  if (totalMinutes <= 0) return "0 min";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h${String(minutes).padStart(2, "0")}`;
}

export function sortSlotsChronologically(slots: Slot[]): Slot[] {
  return [...slots].sort((a, b) => {
    const dayDiff =
      dayjs(a.date).startOf("day").valueOf() -
      dayjs(b.date).startOf("day").valueOf();
    if (dayDiff !== 0) return dayDiff;
    return (
      a.startTime.localeCompare(b.startTime) ||
      a.endTime.localeCompare(b.endTime)
    );
  });
}

export function groupSlotsByDay(slots: Slot[]): SlotDayGroup[] {
  const sorted = sortSlotsChronologically(slots);
  const map = new Map<string, SlotDayGroup>();

  for (const slot of sorted) {
    const dateKey = toDateInputValue(slot.date);
    let group = map.get(dateKey);
    if (!group) {
      group = {
        dateKey,
        date: dayjs(slot.date).startOf("day").toDate(),
        slots: [],
        totalMinutes: 0,
      };
      map.set(dateKey, group);
    }
    group.slots.push(slot);
    group.totalMinutes += getSlotDurationMinutes(slot.startTime, slot.endTime);
  }

  return Array.from(map.values());
}

function intervalsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = toMinutes(startA);
  const eA = toMinutes(endA);
  const sB = toMinutes(startB);
  const eB = toMinutes(endB);
  if (
    sA === null ||
    eA === null ||
    sB === null ||
    eB === null ||
    eA <= sA ||
    eB <= sB
  ) {
    return false;
  }
  return sA < eB && sB < eA;
}

export function findOverlappingSlotIds(slots: Slot[]): Set<string> {
  const overlapping = new Set<string>();
  const groups = groupSlotsByDay(slots);

  for (const group of groups) {
    for (let i = 0; i < group.slots.length; i++) {
      for (let j = i + 1; j < group.slots.length; j++) {
        const a = group.slots[i];
        const b = group.slots[j];
        if (intervalsOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
          overlapping.add(a.id);
          overlapping.add(b.id);
        }
      }
    }
  }

  return overlapping;
}

export function wouldOverlapWithOthers(
  candidate: Pick<SlotDraft, "date" | "startTime" | "endTime">,
  slots: Slot[],
  excludeSlotId?: string
): boolean {
  if (!candidate.date) return false;
  return slots.some((slot) => {
    if (excludeSlotId && slot.id === excludeSlotId) return false;
    if (toDateInputValue(slot.date) !== candidate.date) return false;
    return intervalsOverlap(
      candidate.startTime,
      candidate.endTime,
      slot.startTime,
      slot.endTime
    );
  });
}

export function validateSlotDraft(draft: SlotDraft): {
  valid: boolean;
  error: string | null;
} {
  const label = draft.label.trim();
  if (!label) {
    return { valid: false, error: "Le libellé du créneau est obligatoire" };
  }
  if (label.length > 120) {
    return {
      valid: false,
      error: "Le libellé ne peut pas dépasser 120 caractères",
    };
  }
  if (!draft.date || !dayjs(draft.date).isValid()) {
    return { valid: false, error: "La date est obligatoire" };
  }
  if (!SLOT_TIME_REGEX.test(draft.startTime)) {
    return { valid: false, error: "L'heure de début est invalide" };
  }
  if (!SLOT_TIME_REGEX.test(draft.endTime)) {
    return { valid: false, error: "L'heure de fin est invalide" };
  }
  if (draft.endTime <= draft.startTime) {
    return {
      valid: false,
      error: "L'heure de fin doit être postérieure à l'heure de début",
    };
  }
  return { valid: true, error: null };
}

export function isDraftDirty(draft: SlotDraft, slot: Slot): boolean {
  return (
    draft.label.trim() !== slot.label.trim() ||
    draft.date !== toDateInputValue(slot.date) ||
    draft.startTime !== slot.startTime ||
    draft.endTime !== slot.endTime
  );
}

export function getNextSlotSuggestion(
  slots: Slot[],
  sessionStartDate: Date | null,
  sessionEndDate: Date | null
): SlotSuggestion | null {
  // Par défaut, on commence à la date de début de session ou aujourd'hui
  const defaultDate = sessionStartDate
    ? toDateInputValue(sessionStartDate)
    : dayjs().startOf("day").format("YYYY-MM-DD");

  if (slots.length === 0) {
    return {
      label: "Jour 1 - Matin",
      date: defaultDate,
      startTime: "09:00",
      endTime: "12:30",
    };
  }

  // Trier les créneaux par date et heure de début
  const sortedSlots = sortSlotsChronologically(slots);

  const lastSlot = sortedSlots[sortedSlots.length - 1];
  const lastSlotDate = dayjs(lastSlot.date).startOf("day");
  const lastSlotDateStr = lastSlotDate.format("YYYY-MM-DD");

  // Compter combien de créneaux on a pour cette dernière date
  const slotsOnLastDate = sortedSlots.filter((s) =>
    dayjs(s.date).startOf("day").isSame(lastSlotDate, "day")
  );

  // Si on a déjà un créneau le matin (avant 13h), on propose l'après-midi
  const hasMorning = slotsOnLastDate.some(
    (s) => parseInt(s.startTime.split(":")[0]) < 13
  );
  const hasAfternoon = slotsOnLastDate.some(
    (s) => parseInt(s.startTime.split(":")[0]) >= 13
  );

  if (hasMorning && !hasAfternoon) {
    const dayNumber = Math.ceil(sortedSlots.length / 2) || 1;
    return {
      label: `Jour ${dayNumber} - Après-midi`,
      date: lastSlotDateStr,
      startTime: "13:30",
      endTime: "17:00",
    };
  }

  const nextDate = lastSlotDate.add(1, "day");

  if (
    sessionEndDate &&
    nextDate.isAfter(dayjs(sessionEndDate).startOf("day"))
  ) {
    return null;
  }

  const nextDateStr = nextDate.format("YYYY-MM-DD");
  const nextDayNumber = Math.floor(sortedSlots.length / 2) + 1;

  return {
    label: `Jour ${nextDayNumber} - Matin`,
    date: nextDateStr,
    startTime: "09:00",
    endTime: "12:30",
  };
}

export function isDateWithinSession(
  dateStr: string,
  sessionStartDate: Date | null,
  sessionEndDate: Date | null
): boolean {
  if (!sessionStartDate || !sessionEndDate) return true;

  const date = dayjs(dateStr).startOf("day");
  const start = dayjs(sessionStartDate).startOf("day");
  const end = dayjs(sessionEndDate).startOf("day");

  return (
    (date.isSame(start) || date.isAfter(start)) &&
    (date.isSame(end) || date.isBefore(end))
  );
}
