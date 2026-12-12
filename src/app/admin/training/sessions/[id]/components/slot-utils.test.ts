import dayjs from "dayjs";
import {
  dateInputToSlotDate,
  findOverlappingSlotIds,
  formatDuration,
  getNextSlotSuggestion,
  getSlotDurationMinutes,
  groupSlotsByDay,
  isDateWithinSession,
  isDraftDirty,
  sortSlotsChronologically,
  toDateInputValue,
  toMinutes,
  validateSlotDraft,
  wouldOverlapWithOthers,
} from "./slot-utils";
import { Slot } from "../../../types";

describe("slot-utils", () => {
  const sessionStart = dayjs("2024-04-01").toDate();
  const sessionEnd = dayjs("2024-04-03").toDate();

  describe("isDateWithinSession", () => {
    it("should return true if date is within session range", () => {
      expect(isDateWithinSession("2024-04-01", sessionStart, sessionEnd)).toBe(
        true
      );
      expect(isDateWithinSession("2024-04-02", sessionStart, sessionEnd)).toBe(
        true
      );
      expect(isDateWithinSession("2024-04-03", sessionStart, sessionEnd)).toBe(
        true
      );
    });

    it("should return false if date is outside session range", () => {
      expect(isDateWithinSession("2024-03-31", sessionStart, sessionEnd)).toBe(
        false
      );
      expect(isDateWithinSession("2024-04-04", sessionStart, sessionEnd)).toBe(
        false
      );
    });

    it("should return true if session dates are null", () => {
      expect(isDateWithinSession("2024-04-01", null, null)).toBe(true);
    });
  });

  describe("getNextSlotSuggestion", () => {
    it("should suggest Jour 1 - Matin if no slots exist", () => {
      const suggestion = getNextSlotSuggestion([], sessionStart, sessionEnd);
      expect(suggestion).toEqual({
        label: "Jour 1 - Matin",
        date: "2024-04-01",
        startTime: "09:00",
        endTime: "12:30",
      });
    });

    it("should suggest Après-midi if Matin exists on the same day", () => {
      const slots: Slot[] = [
        {
          id: "1",
          label: "Jour 1 - Matin",
          date: dayjs("2024-04-01").toDate(),
          startTime: "09:00",
          endTime: "12:30",
          trainingSessionId: "session1",
        },
      ];
      const suggestion = getNextSlotSuggestion(slots, sessionStart, sessionEnd);
      expect(suggestion).toEqual({
        label: "Jour 1 - Après-midi",
        date: "2024-04-01",
        startTime: "13:30",
        endTime: "17:00",
      });
    });

    it("should suggest next day Matin if both Matin and Après-midi exist", () => {
      const slots: Slot[] = [
        {
          id: "1",
          label: "Jour 1 - Matin",
          date: dayjs("2024-04-01").toDate(),
          startTime: "09:00",
          endTime: "12:30",
          trainingSessionId: "session1",
        },
        {
          id: "2",
          label: "Jour 1 - Après-midi",
          date: dayjs("2024-04-01").toDate(),
          startTime: "13:30",
          endTime: "17:00",
          trainingSessionId: "session1",
        },
      ];
      const suggestion = getNextSlotSuggestion(slots, sessionStart, sessionEnd);
      expect(suggestion).toEqual({
        label: "Jour 2 - Matin",
        date: "2024-04-02",
        startTime: "09:00",
        endTime: "12:30",
      });
    });

    it("should return null if the next suggested day is after sessionEnd", () => {
      const sessionEndShort = dayjs("2024-04-01").toDate();
      const slots: Slot[] = [
        {
          id: "1",
          label: "Jour 1 - Matin",
          date: dayjs("2024-04-01").toDate(),
          startTime: "09:00",
          endTime: "12:30",
          trainingSessionId: "session1",
        },
        {
          id: "2",
          label: "Jour 1 - Après-midi",
          date: dayjs("2024-04-01").toDate(),
          startTime: "13:30",
          endTime: "17:00",
          trainingSessionId: "session1",
        },
      ];
      const suggestion = getNextSlotSuggestion(
        slots,
        sessionStart,
        sessionEndShort
      );
      expect(suggestion).toBeNull();
    });

    it("should handle potential timezone shifts during suggestion", () => {
      // Create a slot that might be shifted (e.g., 23:00 the day before in UTC)
      // This happens when a date is 2026-03-16 00:00:00 local time (UTC+1)
      const problematicDate = new Date("2026-03-16T00:00:00Z");
      // If we are in UTC+1, this is March 16th 01:00.
      // If we are in UTC, this is March 16th 00:00.

      const slots: Slot[] = [
        {
          id: "1",
          label: "Jour 1 - Matin",
          date: problematicDate,
          startTime: "09:00",
          endTime: "12:30",
          trainingSessionId: "session1",
        },
      ];

      const suggestion = getNextSlotSuggestion(
        slots,
        dayjs("2026-03-16").toDate(),
        dayjs("2026-03-20").toDate()
      );

      // The suggestion should be for the same day (March 16)
      expect(suggestion?.date).toBe("2026-03-16");
      expect(suggestion?.label).toContain("Après-midi");
    });
  });

  describe("duration & date helpers", () => {
    it("converts date inputs safely", () => {
      const slotDate = dateInputToSlotDate("2026-05-12");
      expect(toDateInputValue(slotDate)).toBe("2026-05-12");
    });

    it("parses HH:mm to minutes and computes durations", () => {
      expect(toMinutes("09:30")).toBe(570);
      expect(toMinutes("invalid")).toBeNull();
      expect(getSlotDurationMinutes("09:00", "12:30")).toBe(210);
      expect(getSlotDurationMinutes("12:30", "09:00")).toBe(0);
      expect(getSlotDurationMinutes("bad", "12:30")).toBe(0);
    });

    it("formats durations cleanly in French", () => {
      expect(formatDuration(0)).toBe("0 min");
      expect(formatDuration(-10)).toBe("0 min");
      expect(formatDuration(45)).toBe("45 min");
      expect(formatDuration(180)).toBe("3h");
      expect(formatDuration(210)).toBe("3h30");
      expect(formatDuration(185)).toBe("3h05");
    });
  });

  describe("sorting, day grouping & overlaps", () => {
    const sampleSlots: Slot[] = [
      {
        id: "s3",
        label: "Jour 2 - Matin",
        date: dayjs("2024-04-02").toDate(),
        startTime: "09:00",
        endTime: "12:30",
        trainingSessionId: "session1",
      },
      {
        id: "s2",
        label: "Jour 1 - Après-midi",
        date: dayjs("2024-04-01").toDate(),
        startTime: "13:30",
        endTime: "17:00",
        trainingSessionId: "session1",
      },
      {
        id: "s1",
        label: "Jour 1 - Matin",
        date: dayjs("2024-04-01").toDate(),
        startTime: "09:00",
        endTime: "12:30",
        trainingSessionId: "session1",
      },
    ];

    it("sorts chronologically and groups by day with cumulative duration", () => {
      const sorted = sortSlotsChronologically(sampleSlots);
      expect(sorted.map((s) => s.id)).toEqual(["s1", "s2", "s3"]);

      const groups = groupSlotsByDay(sampleSlots);
      expect(groups).toHaveLength(2);
      expect(groups[0].dateKey).toBe("2024-04-01");
      expect(groups[0].slots.map((s) => s.id)).toEqual(["s1", "s2"]);
      expect(groups[0].totalMinutes).toBe(420);
      expect(groups[1].dateKey).toBe("2024-04-02");
      expect(groups[1].totalMinutes).toBe(210);
    });

    it("detects overlapping slots on the same day without flagging adjacent slots", () => {
      const adjacent: Slot[] = [
        { ...sampleSlots[2], id: "a", startTime: "09:00", endTime: "12:00" },
        { ...sampleSlots[2], id: "b", startTime: "12:00", endTime: "15:00" },
      ];
      expect(findOverlappingSlotIds(adjacent).size).toBe(0);

      const overlapping: Slot[] = [
        { ...sampleSlots[2], id: "a", startTime: "09:00", endTime: "13:00" },
        { ...sampleSlots[2], id: "b", startTime: "12:30", endTime: "17:00" },
        sampleSlots[0], // Jour 2, ne chevauche pas
      ];
      const ids = findOverlappingSlotIds(overlapping);
      expect(ids.has("a")).toBe(true);
      expect(ids.has("b")).toBe(true);
      expect(ids.has("s3")).toBe(false);
    });

    it("checks candidate overlap while excluding the edited slot itself", () => {
      expect(
        wouldOverlapWithOthers(
          { date: "2024-04-01", startTime: "11:00", endTime: "14:00" },
          sampleSlots
        )
      ).toBe(true);

      // En éditant s1 lui-même sans déborder sur s2
      expect(
        wouldOverlapWithOthers(
          { date: "2024-04-01", startTime: "08:30", endTime: "12:30" },
          sampleSlots,
          "s1"
        )
      ).toBe(false);

      // Date vide -> pas de chevauchement
      expect(
        wouldOverlapWithOthers(
          { date: "", startTime: "09:00", endTime: "12:00" },
          sampleSlots
        )
      ).toBe(false);
    });
  });

  describe("draft validation & dirty state", () => {
    const slot: Slot = {
      id: "s1",
      label: "Jour 1 - Matin",
      date: dayjs("2024-04-01").toDate(),
      startTime: "09:00",
      endTime: "12:30",
      trainingSessionId: "session1",
    };

    it("validates valid and invalid drafts", () => {
      expect(
        validateSlotDraft({
          label: "Jour 1 - Matin",
          date: "2024-04-01",
          startTime: "09:00",
          endTime: "12:30",
        })
      ).toEqual({ valid: true, error: null });

      expect(
        validateSlotDraft({
          label: "   ",
          date: "2024-04-01",
          startTime: "09:00",
          endTime: "12:30",
        }).valid
      ).toBe(false);

      expect(
        validateSlotDraft({
          label: "a".repeat(121),
          date: "2024-04-01",
          startTime: "09:00",
          endTime: "12:30",
        }).valid
      ).toBe(false);

      expect(
        validateSlotDraft({
          label: "Test",
          date: "",
          startTime: "09:00",
          endTime: "12:30",
        }).valid
      ).toBe(false);

      expect(
        validateSlotDraft({
          label: "Test",
          date: "2024-04-01",
          startTime: "bad",
          endTime: "12:30",
        }).valid
      ).toBe(false);

      expect(
        validateSlotDraft({
          label: "Test",
          date: "2024-04-01",
          startTime: "09:00",
          endTime: "bad",
        }).valid
      ).toBe(false);

      expect(
        validateSlotDraft({
          label: "Test",
          date: "2024-04-01",
          startTime: "13:00",
          endTime: "12:30",
        })
      ).toEqual({
        valid: false,
        error: "L'heure de fin doit être postérieure à l'heure de début",
      });
    });

    it("detects whether a draft differs from the original slot", () => {
      expect(
        isDraftDirty(
          {
            label: "  Jour 1 - Matin ",
            date: "2024-04-01",
            startTime: "09:00",
            endTime: "12:30",
          },
          slot
        )
      ).toBe(false);

      expect(
        isDraftDirty(
          {
            label: "Jour 1 - Matin",
            date: "2024-04-01",
            startTime: "08:30",
            endTime: "12:30",
          },
          slot
        )
      ).toBe(true);
    });
  });
});
