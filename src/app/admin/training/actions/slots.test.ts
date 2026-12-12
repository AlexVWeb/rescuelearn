import { describe, it, expect, vi, beforeEach } from "vitest";
import { createSlot, updateSlot, deleteSlot, resetSlots } from "./slots";
import { requireOrganisme } from "@/lib/context";

// --- Mocks ---

const mockPrisma = vi.hoisted(() => ({
  trainingSession: {
    findFirst: vi.fn(),
  },
  slot: {
    create: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
  emargement: {
    count: vi.fn(),
  },
  formateurEmargement: {
    count: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/context", () => ({
  requireOrganisme: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

describe("Slot Actions", () => {
  const mockUser = {
    id: "user-1",
    organismeId: "org-1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireOrganisme).mockResolvedValue(
      mockUser as unknown as Awaited<ReturnType<typeof requireOrganisme>>
    );
  });

  describe("createSlot", () => {
    it("successfully creates a slot", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        organismeId: "org-1",
        status: "planifiée",
      });
      mockPrisma.slot.create.mockResolvedValue({ id: "slot-1" });

      const data = {
        label: "Day 1",
        date: new Date(),
        startTime: "09:00",
        endTime: "17:00",
      };
      const result = await createSlot("s1", data);

      expect(result.id).toBe("slot-1");
      expect(mockPrisma.slot.create).toHaveBeenCalledWith({
        data: { ...data, trainingSessionId: "s1" },
      });
    });

    it("throws error if session is closed", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        organismeId: "org-1",
        status: "terminée",
      });

      await expect(
        createSlot("s1", {
          label: "Day 1",
          date: new Date(),
          startTime: "09:00",
          endTime: "17:00",
        })
      ).rejects.toThrow("Impossible de modifier une session clôturée");
    });

    it("throws error if session not found", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue(null);

      await expect(
        createSlot("s1", {} as unknown as Parameters<typeof createSlot>[1])
      ).rejects.toThrow("Session introuvable");
    });

    it("throws error if endTime is not after startTime", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        organismeId: "org-1",
        status: "planifiée",
      });

      await expect(
        createSlot("s1", {
          label: "Day 1",
          date: new Date("2026-05-12T12:00:00.000Z"),
          startTime: "14:00",
          endTime: "12:00",
        })
      ).rejects.toThrow(
        "L'heure de fin doit être postérieure à l'heure de début"
      );
      expect(mockPrisma.slot.create).not.toHaveBeenCalled();
    });
  });

  describe("updateSlot", () => {
    const validUpdate = {
      label: "  Jour 1 - Matin (corrigé)  ",
      date: new Date("2026-05-12T12:00:00.000Z"),
      startTime: "08:30",
      endTime: "12:00",
    };

    it("successfully updates a slot with trimmed label", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue({
        id: "slot-1",
        trainingSession: { organismeId: "org-1", status: "planifiée" },
      });
      mockPrisma.slot.update.mockResolvedValue({
        id: "slot-1",
        ...validUpdate,
        label: "Jour 1 - Matin (corrigé)",
      });

      const result = await updateSlot("slot-1", validUpdate);

      expect(result.id).toBe("slot-1");
      expect(mockPrisma.slot.update).toHaveBeenCalledWith({
        where: { id: "slot-1" },
        data: {
          label: "Jour 1 - Matin (corrigé)",
          date: validUpdate.date,
          startTime: "08:30",
          endTime: "12:00",
        },
      });
    });

    it("throws error if slot does not exist", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue(null);

      await expect(updateSlot("missing", validUpdate)).rejects.toThrow(
        "Créneau introuvable ou non autorisé"
      );
      expect(mockPrisma.slot.update).not.toHaveBeenCalled();
    });

    it("throws error if slot belongs to another organisme", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue({
        id: "slot-1",
        trainingSession: { organismeId: "org-other", status: "planifiée" },
      });

      await expect(updateSlot("slot-1", validUpdate)).rejects.toThrow(
        "Créneau introuvable ou non autorisé"
      );
      expect(mockPrisma.slot.update).not.toHaveBeenCalled();
    });

    it("throws error if session is closed or cancelled", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue({
        id: "slot-1",
        trainingSession: { organismeId: "org-1", status: "terminée" },
      });

      await expect(updateSlot("slot-1", validUpdate)).rejects.toThrow(
        "Impossible de modifier une session clôturée"
      );

      mockPrisma.slot.findUnique.mockResolvedValue({
        id: "slot-1",
        trainingSession: { organismeId: "org-1", status: "annulée" },
      });

      await expect(updateSlot("slot-1", validUpdate)).rejects.toThrow(
        "Impossible de modifier une session clôturée"
      );
      expect(mockPrisma.slot.update).not.toHaveBeenCalled();
    });

    it("throws error on invalid label or time range", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue({
        id: "slot-1",
        trainingSession: { organismeId: "org-1", status: "en_cours" },
      });

      await expect(
        updateSlot("slot-1", { ...validUpdate, label: "   " })
      ).rejects.toThrow("Le libellé du créneau est obligatoire");

      await expect(
        updateSlot("slot-1", {
          ...validUpdate,
          startTime: "15:00",
          endTime: "14:00",
        })
      ).rejects.toThrow(
        "L'heure de fin doit être postérieure à l'heure de début"
      );
      expect(mockPrisma.slot.update).not.toHaveBeenCalled();
    });
  });

  describe("deleteSlot", () => {
    it("successfully deletes a slot", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue({
        id: "slot-1",
        trainingSession: { organismeId: "org-1", status: "planifiée" },
      });
      mockPrisma.slot.delete.mockResolvedValue({ id: "slot-1" });

      const result = await deleteSlot("slot-1");

      expect(result.id).toBe("slot-1");
      expect(mockPrisma.slot.delete).toHaveBeenCalledWith({
        where: { id: "slot-1" },
      });
    });

    it("throws error if session is closed", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue({
        id: "slot-1",
        trainingSession: { organismeId: "org-1", status: "terminée" },
      });

      await expect(deleteSlot("slot-1")).rejects.toThrow(
        "Impossible de modifier une session clôturée"
      );
    });

    it("throws error if slot not found or unauthorized", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue({
        id: "slot-1",
        trainingSession: { organismeId: "org-other", status: "planifiée" },
      });

      await expect(deleteSlot("slot-1")).rejects.toThrow(
        "Créneau introuvable ou non autorisé"
      );
    });

    it("throws error if slot does not exist", async () => {
      mockPrisma.slot.findUnique.mockResolvedValue(null);

      await expect(deleteSlot("none")).rejects.toThrow(
        "Créneau introuvable ou non autorisé"
      );
    });
  });

  describe("resetSlots", () => {
    beforeEach(() => {
      mockPrisma.$transaction.mockImplementation(
        (fn: (tx: typeof mockPrisma) => unknown) => fn(mockPrisma)
      );
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        organismeId: "org-1",
        status: "planifiée",
      });
      mockPrisma.emargement.count.mockResolvedValue(0);
      mockPrisma.formateurEmargement.count.mockResolvedValue(0);
    });

    it("supprime tous les créneaux de la session", async () => {
      mockPrisma.emargement.count.mockResolvedValue(0);
      mockPrisma.slot.deleteMany.mockResolvedValue({ count: 4 });

      const result = await resetSlots("s1");

      expect(result).toEqual({ success: true, deleted: 4 });
      expect(mockPrisma.trainingSession.findFirst).toHaveBeenCalledWith({
        where: { id: "s1", organismeId: "org-1" },
      });
      expect(mockPrisma.slot.deleteMany).toHaveBeenCalledWith({
        where: { trainingSessionId: "s1" },
      });
    });

    it("refuse si des émargements sont enregistrés", async () => {
      mockPrisma.emargement.count.mockResolvedValue(3);

      const result = await resetSlots("s1");

      expect(result.success).toBe(false);
      expect(!result.success && result.error).toMatch(
        /^3 émargements sont déjà enregistrés/
      );
      expect(mockPrisma.emargement.count).toHaveBeenCalledWith({
        where: {
          slot: { trainingSessionId: "s1" },
          status: { not: "en_attente" },
        },
      });
      expect(mockPrisma.slot.deleteMany).not.toHaveBeenCalled();
    });

    it("refuse si seuls des émargements formateurs sont enregistrés", async () => {
      mockPrisma.emargement.count.mockResolvedValue(0);
      mockPrisma.formateurEmargement.count.mockResolvedValue(2);

      const result = await resetSlots("s1");

      expect(result.success).toBe(false);
      expect(!result.success && result.error).toMatch(
        /^2 émargements sont déjà enregistrés/
      );
      expect(mockPrisma.formateurEmargement.count).toHaveBeenCalledWith({
        where: {
          slot: { trainingSessionId: "s1" },
          status: { not: "en_attente" },
        },
      });
      expect(mockPrisma.slot.deleteMany).not.toHaveBeenCalled();
    });

    it("cumule les émargements stagiaires et formateurs enregistrés", async () => {
      mockPrisma.emargement.count.mockResolvedValue(1);
      mockPrisma.formateurEmargement.count.mockResolvedValue(2);

      const result = await resetSlots("s1");

      expect(result.success).toBe(false);
      expect(!result.success && result.error).toMatch(
        /^3 émargements sont déjà enregistrés/
      );
      expect(mockPrisma.slot.deleteMany).not.toHaveBeenCalled();
    });

    it("refuse une session clôturée", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        organismeId: "org-1",
        status: "terminée",
      });

      const result = await resetSlots("s1");

      expect(result).toEqual({
        success: false,
        error: "Impossible de modifier une session clôturée",
      });
      expect(mockPrisma.slot.deleteMany).not.toHaveBeenCalled();
    });

    it("rejette une session d'un autre organisme", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue(null);

      await expect(resetSlots("s1")).rejects.toThrow("Session introuvable");
      expect(mockPrisma.slot.deleteMany).not.toHaveBeenCalled();
    });
  });
});
