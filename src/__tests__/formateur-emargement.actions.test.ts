import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue({
    get: (name: string) => (name === "x-forwarded-for" ? "203.0.113.7" : null),
  }),
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: vi.fn(),
    },
  },
}));

const mockPrisma = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  slot: { findUnique: vi.fn() },
  trainingSession: { findUnique: vi.fn(), findFirst: vi.fn() },
  inscription: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  emargement: {
    upsert: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    findFirst: vi.fn(),
  },
  formateurEmargement: {
    upsert: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
  },
  rateLimit: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
  withOrganisme: vi.fn().mockReturnValue(mockPrisma),
}));

import { auth } from "@/lib/auth";
import {
  generateSlotPin,
  generateSessionPin,
  updateFormateurEmargementStatus,
  getSessionDetailsByPin,
  getTraineesByPinAndName,
  getFormateursByPinNameAndEmail,
  validatePresencePublic,
} from "@/app/admin/training/actions";
import { EMARGEMENT_STATUS } from "@/app/admin/training/types";

function mockAuthenticatedUser(
  options: { id?: string; organismeId?: string; roles?: string[] } = {}
) {
  const {
    id = "form-1",
    organismeId = "org-1",
    roles = ["FORMATEUR"],
  } = options;
  (
    auth.api.getSession as unknown as ReturnType<typeof vi.fn>
  ).mockResolvedValue({
    user: { id },
  });
  mockPrisma.user.findUnique.mockResolvedValue({
    id,
    organismeId,
    roles,
  });
}

function mockUnauthenticated() {
  (
    auth.api.getSession as unknown as ReturnType<typeof vi.fn>
  ).mockResolvedValue(null);
}

function pinFormateurEmargement(
  id: string,
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
  },
  status: string = EMARGEMENT_STATUS.EN_ATTENTE,
  assignedUserIds: string[] = [user.id]
) {
  return {
    id,
    status,
    userId: user.id,
    slotId: "slot-1",
    slot: {
      label: "Matin J1",
      trainingSession: {
        title: "PSC Mars",
        formateurId: assignedUserIds[0] ?? "owner-1",
        formateurs: assignedUserIds.map((userId) => ({ userId })),
      },
    },
    user,
  };
}

function pinTraineeEmargement(
  id: string,
  trainee: {
    id: string;
    firstName: string;
    lastName: string;
    dateOfBirth?: string | null;
  },
  status: string = EMARGEMENT_STATUS.EN_ATTENTE
) {
  return {
    id,
    status,
    inscriptionId: `ins-${trainee.id}`,
    slot: { label: "Matin J1", trainingSession: { title: "PSC Mars" } },
    inscription: { trainee },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockPrisma.$transaction.mockImplementation((ops: unknown) =>
    Array.isArray(ops) ? Promise.all(ops) : ops
  );
  mockPrisma.emargement.upsert.mockResolvedValue({});
  mockPrisma.emargement.findMany.mockResolvedValue([]);
  mockPrisma.formateurEmargement.upsert.mockResolvedValue({});
  mockPrisma.formateurEmargement.updateMany.mockResolvedValue({ count: 1 });
  mockPrisma.formateurEmargement.findMany.mockResolvedValue([]);
  mockPrisma.rateLimit.findUnique.mockResolvedValue(null);
});

describe("génération de PIN pour les formateurs", () => {
  it("generateSlotPin génère aussi un upsert FormateurEmargement pour chaque formateur affecté", async () => {
    mockAuthenticatedUser({ id: "form-1", roles: ["FORMATEUR"] });
    mockPrisma.slot.findUnique.mockResolvedValue({
      id: "slot-1",
      trainingSessionId: "session-1",
      trainingSession: {
        organismeId: "org-1",
        status: "en_cours",
        formateurId: "form-1",
        formateurs: [
          {
            userId: "form-1",
            user: { firstName: "Paul", lastName: "Durand", email: "p@s.fr" },
          },
          {
            userId: "form-2",
            user: { firstName: "Claire", lastName: "Bernard", email: "c@s.fr" },
          },
        ],
      },
    });
    mockPrisma.inscription.findMany.mockResolvedValue([]);

    const pin = await generateSlotPin("slot-1");

    expect(pin).toMatch(/^\d{6}$/);
    expect(mockPrisma.formateurEmargement.upsert).toHaveBeenCalledTimes(2);
    expect(mockPrisma.formateurEmargement.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_slotId: { userId: "form-1", slotId: "slot-1" } },
        update: { validationCode: pin, codeSentAt: expect.any(Date) },
        create: expect.objectContaining({
          userId: "form-1",
          slotId: "slot-1",
          formateurName: "Durand Paul",
          validationCode: pin,
        }),
      })
    );
  });

  it("generateSessionPin génère un upsert FormateurEmargement par combinaison (formateur × slot)", async () => {
    mockAuthenticatedUser({ id: "form-1", roles: ["FORMATEUR"] });
    mockPrisma.trainingSession.findUnique.mockResolvedValue({
      id: "session-1",
      organismeId: "org-1",
      status: "en_cours",
      formateurId: "form-1",
      formateurs: [
        {
          userId: "form-1",
          user: { firstName: "Paul", lastName: "Durand", email: "p@s.fr" },
        },
        {
          userId: "form-2",
          user: { firstName: "Claire", lastName: "Bernard", email: "c@s.fr" },
        },
      ],
      slots: [{ id: "slot-A" }, { id: "slot-B" }],
    });
    mockPrisma.inscription.findMany.mockResolvedValue([{ id: "ins-1" }]);

    const pinBySlot = await generateSessionPin("session-1");

    expect(mockPrisma.emargement.upsert).toHaveBeenCalledTimes(2);
    expect(mockPrisma.formateurEmargement.upsert).toHaveBeenCalledTimes(4);
    expect(mockPrisma.formateurEmargement.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_slotId: { userId: "form-2", slotId: "slot-B" } },
        update: {
          validationCode: pinBySlot["slot-B"],
          codeSentAt: expect.any(Date),
        },
      })
    );
  });
});

describe("updateFormateurEmargementStatus", () => {
  const openSlot = {
    id: "slot-1",
    trainingSessionId: "session-1",
    trainingSession: {
      organismeId: "org-1",
      status: "en_cours",
      formateurId: "owner-removed",
      formateur: { firstName: "Old", lastName: "Owner", email: "old@s.fr" },
      formateurs: [
        {
          userId: "form-1",
          user: { firstName: "Paul", lastName: "Durand", email: "p@s.fr" },
        },
        {
          userId: "form-2",
          user: { firstName: "Claire", lastName: "Bernard", email: "c@s.fr" },
        },
      ],
    },
  };

  it("rejette un utilisateur non authentifié", async () => {
    mockUnauthenticated();
    await expect(
      updateFormateurEmargementStatus(
        "form-1",
        "slot-1",
        EMARGEMENT_STATUS.VALIDE
      )
    ).rejects.toThrow("Non autorisé");
  });

  it("rejette un statut invalide (validation Zod)", async () => {
    mockAuthenticatedUser({ id: "form-1" });
    await expect(
      updateFormateurEmargementStatus("form-1", "slot-1", "invalide")
    ).rejects.toThrow();
    expect(mockPrisma.slot.findUnique).not.toHaveBeenCalled();
  });

  it("rejette un créneau d'un autre organisme", async () => {
    mockAuthenticatedUser({ id: "form-1", organismeId: "org-1" });
    mockPrisma.slot.findUnique.mockResolvedValue({
      ...openSlot,
      trainingSession: { ...openSlot.trainingSession, organismeId: "org-2" },
    });
    await expect(
      updateFormateurEmargementStatus(
        "form-1",
        "slot-1",
        EMARGEMENT_STATUS.VALIDE
      )
    ).rejects.toThrow("Créneau introuvable ou non autorisé");
  });

  it("rejette la modification sur une session clôturée", async () => {
    mockAuthenticatedUser({ id: "form-1" });
    mockPrisma.slot.findUnique.mockResolvedValue({
      ...openSlot,
      trainingSession: { ...openSlot.trainingSession, status: "terminée" },
    });
    await expect(
      updateFormateurEmargementStatus(
        "form-1",
        "slot-1",
        EMARGEMENT_STATUS.VALIDE
      )
    ).rejects.toThrow("Impossible de modifier une session clôturée");
  });

  it("rejette un formateur non affecté à la session (y compris le propriétaire retiré de formateurs, #5)", async () => {
    mockAuthenticatedUser({ id: "owner-removed", roles: ["ADMIN_ORGANISME"] });
    mockPrisma.slot.findUnique.mockResolvedValue(openSlot);
    await expect(
      updateFormateurEmargementStatus(
        "owner-removed",
        "slot-1",
        EMARGEMENT_STATUS.VALIDE
      )
    ).rejects.toThrow("Formateur non affecté à cette session");
  });

  it("autorise un formateur à émarger sa propre ligne (signedVia: 'self') et fige formateurName (#6)", async () => {
    mockAuthenticatedUser({ id: "form-1", roles: ["FORMATEUR"] });
    mockPrisma.slot.findUnique.mockResolvedValue(openSlot);

    await updateFormateurEmargementStatus(
      "form-1",
      "slot-1",
      EMARGEMENT_STATUS.VALIDE
    );

    expect(mockPrisma.formateurEmargement.upsert).toHaveBeenCalledWith({
      where: { userId_slotId: { userId: "form-1", slotId: "slot-1" } },
      update: {
        status: EMARGEMENT_STATUS.VALIDE,
        formateurName: "Durand Paul",
      },
      create: {
        userId: "form-1",
        slotId: "slot-1",
        status: EMARGEMENT_STATUS.VALIDE,
        formateurName: "Durand Paul",
      },
    });
    expect(mockPrisma.formateurEmargement.updateMany).toHaveBeenCalledWith({
      where: {
        userId: "form-1",
        slotId: "slot-1",
        status: EMARGEMENT_STATUS.VALIDE,
        signedVia: null,
      },
      data: {
        signedVia: "self",
        signedById: "form-1",
        validatedAt: expect.any(Date),
      },
    });
  });

  it("refuse à un formateur non-admin de modifier l'émargement d'un autre formateur", async () => {
    mockAuthenticatedUser({ id: "form-1", roles: ["FORMATEUR"] });
    mockPrisma.slot.findUnique.mockResolvedValue(openSlot);

    await expect(
      updateFormateurEmargementStatus(
        "form-2",
        "slot-1",
        EMARGEMENT_STATUS.VALIDE
      )
    ).rejects.toThrow("Vous ne pouvez modifier que votre propre émargement.");
    expect(mockPrisma.formateurEmargement.upsert).not.toHaveBeenCalled();
  });

  it.each(["ADMIN_ORGANISME", "SUPER_ADMIN"])(
    "autorise un %s à pointer un autre formateur (signedVia: 'admin')",
    async (role) => {
      mockAuthenticatedUser({ id: "admin-1", roles: [role] });
      mockPrisma.slot.findUnique.mockResolvedValue(openSlot);

      await updateFormateurEmargementStatus(
        "form-2",
        "slot-1",
        EMARGEMENT_STATUS.VALIDE
      );

      expect(mockPrisma.formateurEmargement.updateMany).toHaveBeenCalledWith({
        where: {
          userId: "form-2",
          slotId: "slot-1",
          status: EMARGEMENT_STATUS.VALIDE,
          signedVia: null,
        },
        data: {
          signedVia: "admin",
          signedById: "admin-1",
          validatedAt: expect.any(Date),
        },
      });
    }
  );

  it("efface la preuve de signature lorsqu'on passe en absent ou en_attente", async () => {
    mockAuthenticatedUser({ id: "form-1", roles: ["FORMATEUR"] });
    mockPrisma.slot.findUnique.mockResolvedValue(openSlot);

    await updateFormateurEmargementStatus(
      "form-1",
      "slot-1",
      EMARGEMENT_STATUS.ABSENT
    );

    expect(mockPrisma.formateurEmargement.upsert).toHaveBeenCalledWith({
      where: { userId_slotId: { userId: "form-1", slotId: "slot-1" } },
      update: {
        status: EMARGEMENT_STATUS.ABSENT,
        formateurName: "Durand Paul",
        signedVia: null,
        signedById: null,
        validatedAt: null,
      },
      create: {
        userId: "form-1",
        slotId: "slot-1",
        status: EMARGEMENT_STATUS.ABSENT,
        formateurName: "Durand Paul",
      },
    });
    expect(mockPrisma.formateurEmargement.updateMany).not.toHaveBeenCalled();
  });
});

describe("parcours public /validation par PIN pour les formateurs", () => {
  const paul = pinFormateurEmargement("fem-1", {
    id: "u-1",
    firstName: "Paul",
    lastName: "Durand",
    email: "paul.durand@secours.fr",
  });
  const claire = pinFormateurEmargement("fem-2", {
    id: "u-2",
    firstName: "Claire",
    lastName: "Durant",
    email: "claire.durant@secours.fr",
  });
  const stagiaireDupontSansDob = pinTraineeEmargement("em-1", {
    id: "t-1",
    firstName: "Marie",
    lastName: "Dupont",
    dateOfBirth: null,
  });
  const stagiaireDupuis = pinTraineeEmargement("em-2", {
    id: "t-2",
    firstName: "Luc",
    lastName: "Dupuis",
    dateOfBirth: "1991-02-03",
  });

  it("getSessionDetailsByPin fonctionne même sans aucun stagiaire inscrit", async () => {
    mockPrisma.emargement.findMany.mockResolvedValue([]);
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([paul]);

    const result = await getSessionDetailsByPin("123456");

    expect(result).toEqual({
      sessionTitle: "PSC Mars",
      slotLabel: "Matin J1",
    });
  });

  it("exige toujours l'e-mail (requiresEmail) pour un formateur même unique, sans divulguer son nom (#3)", async () => {
    mockPrisma.emargement.findMany.mockResolvedValue([]);
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([paul]);

    const result = await getTraineesByPinAndName("123456", "DUR");

    expect(result).toEqual({
      requiresDob: false,
      requiresEmail: true,
      trainees: [],
    });
  });

  it("ne bloque pas un stagiaire unique sans DDN lorsqu'un formateur partage son préfixe (#1 + #3)", async () => {
    const formateurDupuis = pinFormateurEmargement("fem-dup", {
      id: "u-dup",
      firstName: "Paul",
      lastName: "Dupuis",
      email: "paul.dupuis@secours.fr",
    });
    mockPrisma.emargement.findMany.mockResolvedValue([stagiaireDupontSansDob]);
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([
      formateurDupuis,
    ]);

    const searchResult = await getTraineesByPinAndName("123456", "dup");
    expect(searchResult).toEqual({
      requiresDob: false,
      requiresEmail: true,
      trainees: [
        {
          emargementId: "em-1",
          slotLabel: "Matin J1",
          sessionTitle: "PSC Mars",
          traineeId: "t-1",
          firstName: "Marie",
          lastName: "Dupont",
          status: EMARGEMENT_STATUS.EN_ATTENTE,
        },
      ],
    });

    // Le stagiaire sans DDN peut valider sa présence directement sans DDN
    const valResult = await validatePresencePublic({
      pin: "123456",
      emargementId: "em-1",
      lastNamePrefix: "dup",
    });
    expect(valResult).toEqual({ status: EMARGEMENT_STATUS.VALIDE });
    expect(mockPrisma.emargement.update).toHaveBeenCalledTimes(1);
  });

  it("exige DDN ET e-mail quand plusieurs stagiaires ET un formateur partagent le préfixe", async () => {
    const formateurDupuis = pinFormateurEmargement("fem-dup", {
      id: "u-dup",
      firstName: "Paul",
      lastName: "Dupuis",
      email: "paul.dupuis@secours.fr",
    });
    mockPrisma.emargement.findMany.mockResolvedValue([
      stagiaireDupontSansDob,
      stagiaireDupuis,
    ]);
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([
      formateurDupuis,
    ]);

    const result = await getTraineesByPinAndName("123456", "dup");

    expect(result).toEqual({
      requiresDob: true,
      requiresEmail: true,
      trainees: [],
    });
  });

  it("ignore un formateur retiré de la session même si sa ligne conserve un PIN (#4)", async () => {
    const removedFormateur = pinFormateurEmargement(
      "fem-removed",
      {
        id: "u-removed",
        firstName: "Marc",
        lastName: "Retire",
        email: "marc@secours.fr",
      },
      EMARGEMENT_STATUS.ABSENT,
      ["u-other"] // u-removed n'est plus dans formateurs !
    );
    mockPrisma.emargement.findMany.mockResolvedValue([]);
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([
      removedFormateur,
    ]);

    await expect(getSessionDetailsByPin("123456")).rejects.toThrow(
      "Code PIN invalide"
    );
  });

  it("getFormateursByPinNameAndEmail retourne le formateur correspondant (insensible à la casse/espaces)", async () => {
    mockPrisma.emargement.findMany.mockResolvedValue([]);
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([paul, claire]);

    const result = await getFormateursByPinNameAndEmail(
      "123456",
      "DUR",
      "  PAUL.DURAND@SECOURS.FR "
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      emargementId: "fem-1",
      kind: "formateur",
    });
    expect(result[0]).not.toHaveProperty("email");
  });

  it("utilise la même clé de rate-limit (PIN + IDs triés) pour toutes les variantes de préfixe (#7)", async () => {
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([paul]);

    await expect(
      getFormateursByPinNameAndEmail("123456", "dur", "mauvais@secours.fr")
    ).rejects.toThrow("Adresse e-mail incorrecte.");

    await expect(
      getFormateursByPinNameAndEmail("123456", "dura", "mauvais2@secours.fr")
    ).rejects.toThrow("Adresse e-mail incorrecte.");

    expect(mockPrisma.rateLimit.upsert).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { key: "validation:email:123456:fem-1" },
      })
    );
    expect(mockPrisma.rateLimit.upsert).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { key: "validation:email:123456:fem-1" },
      })
    );
  });

  it("refuse getFormateursByPinNameAndEmail si aucun formateur ne correspond au préfixe (#7)", async () => {
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([paul]);

    await expect(
      getFormateursByPinNameAndEmail("123456", "zzz", "paul.durand@secours.fr")
    ).rejects.toThrow("Formateur introuvable pour ce code.");
    expect(mockPrisma.rateLimit.upsert).not.toHaveBeenCalled();
  });

  it("validatePresencePublic exige TOUJOURS l'e-mail pour un formateur même unique, et enregistre signedById=null + formateurName (#3 + #6)", async () => {
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([paul]);

    await expect(
      validatePresencePublic({
        pin: "123456",
        emargementId: "fem-1",
        lastNamePrefix: "dur",
        kind: "formateur",
      })
    ).rejects.toThrow("Adresse e-mail incorrecte.");
    expect(mockPrisma.formateurEmargement.update).not.toHaveBeenCalled();

    const result = await validatePresencePublic({
      pin: "123456",
      emargementId: "fem-1",
      lastNamePrefix: "dur",
      kind: "formateur",
      email: "paul.durand@secours.fr",
    });

    expect(result).toEqual({ status: EMARGEMENT_STATUS.VALIDE });
    expect(mockPrisma.formateurEmargement.update).toHaveBeenCalledWith({
      where: { id: "fem-1" },
      data: {
        status: EMARGEMENT_STATUS.VALIDE,
        validatedAt: expect.any(Date),
        signedVia: "pin",
        signedById: null,
        formateurName: "Durand Paul",
      },
    });
    expect(mockPrisma.inscription.update).not.toHaveBeenCalled();
  });

  it("validatePresencePublic est idempotent si le formateur a déjà validé", async () => {
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([
      { ...paul, status: EMARGEMENT_STATUS.VALIDE },
    ]);

    const result = await validatePresencePublic({
      pin: "123456",
      emargementId: "fem-1",
      lastNamePrefix: "dur",
      kind: "formateur",
      email: "paul.durand@secours.fr",
    });

    expect(result).toEqual({ status: EMARGEMENT_STATUS.VALIDE });
    expect(mockPrisma.formateurEmargement.update).not.toHaveBeenCalled();
  });

  it("validatePresencePublic refuse un emargementId formateur qui ne correspond pas au PIN", async () => {
    mockPrisma.formateurEmargement.findMany.mockResolvedValue([paul]);

    await expect(
      validatePresencePublic({
        pin: "123456",
        emargementId: "fem-autre",
        lastNamePrefix: "dur",
        kind: "formateur",
        email: "paul.durand@secours.fr",
      })
    ).rejects.toThrow("Formateur introuvable pour ce code.");
    expect(mockPrisma.formateurEmargement.update).not.toHaveBeenCalled();
  });
});
