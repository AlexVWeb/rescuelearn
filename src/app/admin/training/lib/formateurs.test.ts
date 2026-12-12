import { describe, it, expect } from "vitest";
import {
  buildFormateurEmargementRows,
  getFormateurEmargementStatus,
  getSlotPin,
  isAssignedFormateur,
  resolveAssignedFormateurIds,
  toPdfFormateur,
} from "./formateurs";
import {
  EMARGEMENT_STATUS,
  type Inscription,
  type SessionFormateurUser,
  type Slot,
} from "../types";

const fallback = { lastName: "CONNECTE", firstName: "User" };

describe("toPdfFormateur", () => {
  it("joins all assigned formateurs", () => {
    expect(
      toPdfFormateur(
        [
          { lastName: "DUPONT", firstName: "Jean" },
          { lastName: "MARTIN", firstName: null },
        ],
        fallback
      )
    ).toEqual({ lastName: "DUPONT Jean, MARTIN", firstName: null });
  });

  it("falls back when no formateur is assigned", () => {
    expect(toPdfFormateur([], fallback)).toBe(fallback);
  });

  it("falls back when assigned formateurs have no name", () => {
    expect(
      toPdfFormateur([{ lastName: null, firstName: null }], fallback)
    ).toBe(fallback);
  });
});

describe("buildFormateurEmargementRows & helpers", () => {
  const paul: SessionFormateurUser = {
    id: "u-1",
    firstName: "Paul",
    lastName: "Durand",
    email: "paul@secours.fr",
  };
  const removed: SessionFormateurUser = {
    id: "u-old",
    firstName: "Marc",
    lastName: "Ancien",
    email: "marc@secours.fr",
  };
  const baseSlot: Slot = {
    id: "slot-1",
    label: "Matin",
    date: new Date("2026-06-10T00:00:00Z"),
    startTime: "09:00",
    endTime: "12:30",
    trainingSessionId: "sess-1",
    formateurEmargements: [
      {
        id: "fem-1",
        userId: "u-1",
        slotId: "slot-1",
        status: EMARGEMENT_STATUS.VALIDE,
        validationCode: "654321",
        validatedAt: new Date(),
        user: paul,
      },
      {
        id: "fem-old",
        userId: "u-old",
        slotId: "slot-1",
        status: EMARGEMENT_STATUS.ABSENT,
        validatedAt: null,
        user: removed,
      },
    ],
  };

  it("déduplique les formateurs affectés et ajoute les formateurs historiques enregistrés", () => {
    const rows = buildFormateurEmargementRows([paul, paul], [baseSlot]);
    expect(rows).toEqual([
      { user: paul, isRemoved: false },
      { user: removed, isRemoved: true },
    ]);
  });

  it("retourne le statut d'un formateur sur un créneau ou en_attente par défaut", () => {
    expect(getFormateurEmargementStatus(baseSlot, "u-1")).toBe("validé");
    expect(getFormateurEmargementStatus(baseSlot, "u-old")).toBe("absent");
    expect(getFormateurEmargementStatus(baseSlot, "inconnu")).toBe(
      "en_attente"
    );
  });

  it("lit le PIN depuis les inscriptions puis retombe sur les émargements formateurs", () => {
    expect(getSlotPin([], baseSlot)).toBe("654321");

    const ins: Inscription = {
      id: "ins-1",
      traineeId: "t-1",
      trainingSessionId: "sess-1",
      status: "inscrit",
      emargements: [
        {
          id: "em-1",
          inscriptionId: "ins-1",
          slotId: "slot-1",
          status: EMARGEMENT_STATUS.EN_ATTENTE,
          validationCode: "111222",
          validatedAt: null,
        },
      ],
    };
    expect(getSlotPin([ins], baseSlot)).toBe("111222");
  });

  it("préserve et regroupe un formateur dont le compte User a été supprimé (userId: null, formateurName)", () => {
    const slot1: Slot = {
      ...baseSlot,
      id: "slot-1",
      formateurEmargements: [
        {
          id: "fem-del-1",
          userId: null,
          slotId: "slot-1",
          status: EMARGEMENT_STATUS.VALIDE,
          validatedAt: new Date(),
          formateurName: "ANCIEN Compte",
          user: null,
        },
      ],
    };
    const slot2: Slot = {
      ...baseSlot,
      id: "slot-2",
      formateurEmargements: [
        {
          id: "fem-del-2",
          userId: null,
          slotId: "slot-2",
          status: EMARGEMENT_STATUS.ABSENT,
          validatedAt: null,
          formateurName: "ANCIEN Compte",
          user: null,
        },
      ],
    };

    const rows = buildFormateurEmargementRows([], [slot1, slot2]);
    expect(rows).toHaveLength(1);
    expect(rows[0].isRemoved).toBe(true);
    expect(rows[0].user.lastName).toBe("ANCIEN Compte");
    expect(getFormateurEmargementStatus(slot1, rows[0].user.id)).toBe("validé");
    expect(getFormateurEmargementStatus(slot2, rows[0].user.id)).toBe("absent");
  });
});

describe("resolveAssignedFormateurIds & isAssignedFormateur (#5)", () => {
  it("n'accepte pas le propriétaire (formateurId) s'il n'est plus dans la liste formateurs", () => {
    const session = {
      formateurId: "owner-1",
      formateurs: [{ userId: "form-2" }, { userId: "form-3" }],
    };
    expect(resolveAssignedFormateurIds(session)).toEqual(["form-2", "form-3"]);
    expect(isAssignedFormateur("owner-1", session)).toBe(false);
    expect(isAssignedFormateur("form-2", session)).toBe(true);
  });

  it("retombe sur formateurId uniquement si la liste formateurs est vide", () => {
    const session = { formateurId: "owner-1", formateurs: [] };
    expect(resolveAssignedFormateurIds(session)).toEqual(["owner-1"]);
    expect(isAssignedFormateur("owner-1", session)).toBe(true);
    expect(isAssignedFormateur("other", session)).toBe(false);
  });
});
