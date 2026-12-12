import { describe, it, expect, vi, beforeEach } from "vitest";
import { TrainingSessionService } from "./session.service";

// --- Mocks ---

const mockPrisma = vi.hoisted(() => ({
  trainingSession: {
    create: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  member: {
    findMany: vi.fn(),
  },
  trainingSessionFormateur: {
    deleteMany: vi.fn(),
    createMany: vi.fn(),
  },
  formateurEmargement: {
    deleteMany: vi.fn(),
    updateMany: vi.fn(),
    createMany: vi.fn(),
  },
  slot: {
    findMany: vi.fn(),
  },
  trainingGroup: {
    updateMany: vi.fn(),
  },
  sessionDocument: {
    findMany: vi.fn().mockResolvedValue([]),
  },
  attestationSignature: {
    findFirst: vi.fn().mockResolvedValue(null),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

const mockDeleteFile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/r2", () => ({ deleteFile: mockDeleteFile }));

describe("TrainingSessionService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createSession", () => {
    it("creates a session", async () => {
      const data = { title: "Session 1" } as unknown as Parameters<
        typeof TrainingSessionService.createSession
      >[0];
      mockPrisma.trainingSession.create.mockResolvedValue({ id: "s1" });

      const result = await TrainingSessionService.createSession(
        data,
        "org-1",
        "form-1"
      );

      expect(result.id).toBe("s1");
      expect(mockPrisma.trainingSession.create).toHaveBeenCalledWith({
        data: {
          ...data,
          organismeId: "org-1",
          formateurId: "form-1",
          formateurs: { create: { userId: "form-1" } },
        },
      });
    });
    it("rejects a responsable pédagogique outside the organisme on create", async () => {
      const data = {
        title: "Session 1",
        responsablePedagogiqueId: "intrus",
      } as unknown as Parameters<
        typeof TrainingSessionService.createSession
      >[0];
      mockPrisma.member.findMany.mockResolvedValue([]);

      await expect(
        TrainingSessionService.createSession(data, "org-1", "form-1")
      ).rejects.toThrow("Responsable pédagogique invalide pour cet organisme");
      expect(mockPrisma.trainingSession.create).not.toHaveBeenCalled();
    });
  });

  describe("updateSession", () => {
    it("updates an existing session", async () => {
      const data = { title: "Updated" } as unknown as Parameters<
        typeof TrainingSessionService.updateSession
      >[1];
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });
      mockPrisma.trainingSession.update.mockResolvedValue({
        id: "s1",
        ...data,
      });

      const result = await TrainingSessionService.updateSession(
        "s1",
        data,
        "org-1"
      );

      expect(result.title).toBe("Updated");
      expect(mockPrisma.trainingSession.update).toHaveBeenCalledWith({
        where: { id: "s1" },
        data,
      });
    });

    it("allows updating status on a closed session", async () => {
      const data = { status: "en_cours" } as unknown as Parameters<
        typeof TrainingSessionService.updateSession
      >[1];
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "terminée",
      });
      mockPrisma.trainingSession.update.mockResolvedValue({
        id: "s1",
        status: "en_cours",
      });

      const result = await TrainingSessionService.updateSession(
        "s1",
        data,
        "org-1"
      );

      expect(result.status).toBe("en_cours");
    });

    it("throws error when trying to update non-status fields on a closed session", async () => {
      const data = { title: "New Title" } as unknown as Parameters<
        typeof TrainingSessionService.updateSession
      >[1];
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "terminée",
      });

      await expect(
        TrainingSessionService.updateSession("s1", data, "org-1")
      ).rejects.toThrow(
        "Seul le statut peut être modifié sur une session clôturée"
      );
    });

    it("sets a responsable pédagogique who is a member of the organisme", async () => {
      const data = {
        responsablePedagogiqueId: "user-2",
      } as unknown as Parameters<
        typeof TrainingSessionService.updateSession
      >[1];
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
        responsablePedagogiqueId: null,
      });
      mockPrisma.member.findMany.mockResolvedValue([{ userId: "user-2" }]);
      mockPrisma.trainingSession.update.mockResolvedValue({ id: "s1" });

      await TrainingSessionService.updateSession("s1", data, "org-1");

      expect(mockPrisma.member.findMany).toHaveBeenCalledWith({
        where: { organizationId: "org-1", userId: { in: ["user-2"] } },
        select: { userId: true },
      });
      expect(mockPrisma.trainingSession.update).toHaveBeenCalledWith({
        where: { id: "s1" },
        data,
      });
    });

    it("rejects a responsable pédagogique outside the organisme", async () => {
      const data = {
        responsablePedagogiqueId: "intrus",
      } as unknown as Parameters<
        typeof TrainingSessionService.updateSession
      >[1];
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
        responsablePedagogiqueId: null,
      });
      mockPrisma.member.findMany.mockResolvedValue([]);

      await expect(
        TrainingSessionService.updateSession("s1", data, "org-1")
      ).rejects.toThrow("Responsable pédagogique invalide pour cet organisme");
      expect(mockPrisma.trainingSession.update).not.toHaveBeenCalled();
    });

    it("refuses to change the responsable pédagogique of a closed session", async () => {
      const data = {
        responsablePedagogiqueId: "user-2",
      } as unknown as Parameters<
        typeof TrainingSessionService.updateSession
      >[1];
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "terminée",
        responsablePedagogiqueId: null,
      });

      await expect(
        TrainingSessionService.updateSession("s1", data, "org-1")
      ).rejects.toThrow(
        "Seul le statut peut être modifié sur une session clôturée"
      );
    });

    it("throws error when trying to change status from terminée to planifiée", async () => {
      const data = { status: "planifiée" } as unknown as Parameters<
        typeof TrainingSessionService.updateSession
      >[1];
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "terminée",
      });

      await expect(
        TrainingSessionService.updateSession("s1", data, "org-1")
      ).rejects.toThrow(
        "Impossible de faire repasser une session terminée au statut planifiée"
      );
    });

    it("ne renvoie jamais le hash du lien d'accès stagiaire", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        slots: [],
        inscriptions: [
          { id: "ins-1", accessTokenHash: "abc" },
          { id: "ins-2", accessTokenHash: null },
        ],
      });

      const result = await TrainingSessionService.getSessionById("s1", "org-1");

      expect(result.inscriptions).toEqual([
        { id: "ins-1", hasAccessLink: true },
        { id: "ins-2", hasAccessLink: false },
      ]);
    });

    it("throws error if session not found", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue(null);
      await expect(
        TrainingSessionService.updateSession(
          "s1",
          {} as unknown as Parameters<
            typeof TrainingSessionService.updateSession
          >[1],
          "org-1"
        )
      ).rejects.toThrow("Session introuvable");
    });
  });

  describe("deleteSession", () => {
    it("refuses while attestations are signed", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });
      mockPrisma.attestationSignature.findFirst.mockResolvedValueOnce({
        id: "sig",
      });

      await expect(
        TrainingSessionService.deleteSession("s1", "org-1")
      ).rejects.toThrow("Attestations signées : dépubliez-les pour modifier.");
      expect(mockPrisma.trainingSession.delete).not.toHaveBeenCalled();
    });

    it("deletes a session", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });
      mockPrisma.trainingSession.delete.mockResolvedValue({ id: "s1" });

      const result = await TrainingSessionService.deleteSession("s1", "org-1");

      expect(result.id).toBe("s1");
      expect(mockPrisma.trainingSession.delete).toHaveBeenCalledWith({
        where: { id: "s1" },
      });
    });

    it("supprime les supports R2 de la session supprimée", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });
      mockPrisma.sessionDocument.findMany.mockResolvedValue([
        { fileKey: "dev/organisme/org-1/session-documents/s1/1-livret.pdf" },
      ]);
      mockPrisma.trainingSession.delete.mockResolvedValue({ id: "s1" });

      await TrainingSessionService.deleteSession("s1", "org-1");

      expect(mockDeleteFile).toHaveBeenCalledWith(
        "dev/organisme/org-1/session-documents/s1/1-livret.pdf"
      );
    });

    it("throws error when trying to delete a completed session", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "terminée",
      });

      await expect(
        TrainingSessionService.deleteSession("s1", "org-1")
      ).rejects.toThrow("Impossible de supprimer une session terminée");
    });

    it("throws error if session not found", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue(null);
      await expect(
        TrainingSessionService.deleteSession("s1", "org-1")
      ).rejects.toThrow("Session introuvable");
    });
  });

  describe("getSessionById", () => {
    it("returns session with relations", async () => {
      const mockSession = { id: "s1", slots: [], inscriptions: [] };
      mockPrisma.trainingSession.findFirst.mockResolvedValue(mockSession);

      const result = await TrainingSessionService.getSessionById("s1", "org-1");

      expect(result.id).toBe("s1");
      expect(mockPrisma.trainingSession.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "s1", organismeId: "org-1" },
          include: expect.objectContaining({
            slots: expect.objectContaining({
              orderBy: { date: "asc" },
              include: {
                formateurEmargements: {
                  include: {
                    user: {
                      select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                      },
                    },
                  },
                },
              },
            }),
          }),
        })
      );
    });

    it("throws error if session not found", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue(null);
      await expect(
        TrainingSessionService.getSessionById("s1", "org-1")
      ).rejects.toThrow("Session introuvable");
    });
  });

  describe("setFormateurs", () => {
    beforeEach(() => {
      mockPrisma.$transaction.mockResolvedValue([]);
      mockPrisma.slot.findMany.mockResolvedValue([]);
    });

    it("refuses while attestations are signed", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });
      mockPrisma.attestationSignature.findFirst.mockResolvedValueOnce({
        id: "sig",
      });

      await expect(
        TrainingSessionService.setFormateurs("s1", ["u1"], "org-1")
      ).rejects.toThrow("Attestations signées : dépubliez-les pour modifier.");
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it("updates assigned formateurs differentially and cleans only pending trainer attendance for removed trainers", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });
      mockPrisma.member.findMany.mockResolvedValue([
        {
          userId: "u1",
          user: { firstName: "Paul", lastName: "Durand", email: "p@s.fr" },
        },
        {
          userId: "u2",
          user: { firstName: "Claire", lastName: "Bernard", email: "c@s.fr" },
        },
      ]);
      mockPrisma.formateurEmargement.deleteMany.mockReturnValue(
        "cleanup-pending-emargements"
      );
      mockPrisma.formateurEmargement.updateMany.mockReturnValue(
        "clear-removed-pins"
      );

      await TrainingSessionService.setFormateurs(
        "s1",
        ["u1", "u2", "u1"],
        "org-1"
      );

      expect(mockPrisma.member.findMany).toHaveBeenCalledWith({
        where: { organizationId: "org-1", userId: { in: ["u1", "u2"] } },
        select: {
          userId: true,
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      });
      expect(
        mockPrisma.trainingSessionFormateur.deleteMany
      ).toHaveBeenCalledWith({
        where: { trainingSessionId: "s1", userId: { notIn: ["u1", "u2"] } },
      });
      expect(
        mockPrisma.trainingSessionFormateur.createMany
      ).toHaveBeenCalledWith({
        data: [
          { trainingSessionId: "s1", userId: "u1" },
          { trainingSessionId: "s1", userId: "u2" },
        ],
        skipDuplicates: true,
      });
      expect(mockPrisma.formateurEmargement.deleteMany).toHaveBeenCalledWith({
        where: {
          slot: { trainingSessionId: "s1" },
          userId: { notIn: ["u1", "u2"] },
          status: "en_attente",
        },
      });
      // #4 : efface le PIN des lignes déjà enregistrées des formateurs retirés
      expect(mockPrisma.formateurEmargement.updateMany).toHaveBeenCalledWith({
        where: {
          slot: { trainingSessionId: "s1" },
          userId: { notIn: ["u1", "u2"] },
        },
        data: { validationCode: null, codeSentAt: null },
      });
      expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
      expect(mockPrisma.$transaction.mock.calls[0][0]).toContain(
        "cleanup-pending-emargements"
      );
      expect(mockPrisma.$transaction.mock.calls[0][0]).toContain(
        "clear-removed-pins"
      );
    });

    it("propage le PIN actif des créneaux aux nouveaux formateurs ajoutés après génération (#2)", async () => {
      const sentAt = new Date("2026-06-10T09:00:00Z");
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "en_cours",
      });
      mockPrisma.member.findMany.mockResolvedValue([
        {
          userId: "u1",
          user: { firstName: "Paul", lastName: "Durand", email: "p@s.fr" },
        },
        {
          userId: "u2",
          user: { firstName: "Claire", lastName: "Bernard", email: "c@s.fr" },
        },
      ]);
      mockPrisma.slot.findMany.mockResolvedValue([
        {
          id: "slot-1",
          emargements: [{ validationCode: "654321", codeSentAt: sentAt }],
          formateurEmargements: [],
        },
        {
          id: "slot-2",
          emargements: [],
          formateurEmargements: [],
        },
      ]);

      await TrainingSessionService.setFormateurs("s1", ["u1", "u2"], "org-1");

      expect(mockPrisma.formateurEmargement.createMany).toHaveBeenCalledWith({
        data: [
          {
            slotId: "slot-1",
            userId: "u1",
            formateurName: "Durand Paul",
            validationCode: "654321",
            codeSentAt: sentAt,
          },
          {
            slotId: "slot-1",
            userId: "u2",
            formateurName: "Bernard Claire",
            validationCode: "654321",
            codeSentAt: sentAt,
          },
        ],
        skipDuplicates: true,
      });
      expect(mockPrisma.formateurEmargement.updateMany).toHaveBeenCalledWith({
        where: {
          slotId: "slot-1",
          userId: { in: ["u1", "u2"] },
          validationCode: null,
        },
        data: { validationCode: "654321", codeSentAt: sentAt },
      });
    });

    it("clears the referent of groups led by removed formateurs", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });
      mockPrisma.member.findMany.mockResolvedValue([{ userId: "u1" }]);
      mockPrisma.trainingGroup.updateMany.mockReturnValue("groups-op");

      await TrainingSessionService.setFormateurs("s1", ["u1"], "org-1");

      expect(mockPrisma.trainingGroup.updateMany).toHaveBeenCalledWith({
        where: { trainingSessionId: "s1", formateurId: { notIn: ["u1"] } },
        data: { formateurId: null },
      });
      // Dans la même transaction que le remplacement des formateurs
      expect(mockPrisma.$transaction.mock.calls[0][0]).toContain("groups-op");
    });

    it("throws if the session does not belong to the organisme", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue(null);

      await expect(
        TrainingSessionService.setFormateurs("s1", ["u1"], "org-1")
      ).rejects.toThrow("Session introuvable");
    });

    it("requires at least one formateur", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });

      await expect(
        TrainingSessionService.setFormateurs("s1", [], "org-1")
      ).rejects.toThrow("Au moins un formateur doit être affecté");
    });

    it.each(["terminée", "annulée"])(
      "refuses changes on a %s session",
      async (status) => {
        mockPrisma.trainingSession.findFirst.mockResolvedValue({
          id: "s1",
          status,
        });

        await expect(
          TrainingSessionService.setFormateurs("s1", ["u1"], "org-1")
        ).rejects.toThrow(
          "Impossible de modifier les formateurs d'une session clôturée"
        );
      }
    );

    it("rejects users that are not members of the organisme", async () => {
      mockPrisma.trainingSession.findFirst.mockResolvedValue({
        id: "s1",
        status: "planifiée",
      });
      mockPrisma.member.findMany.mockResolvedValue([{ userId: "u1" }]);

      await expect(
        TrainingSessionService.setFormateurs("s1", ["u1", "outsider"], "org-1")
      ).rejects.toThrow("Formateur invalide pour cet organisme");
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
