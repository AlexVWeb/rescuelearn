// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  EMARGEMENT_STATUS,
  type Inscription,
  type SessionFormateurUser,
  type Slot,
} from "../../../../../types";
import { EmargementTable } from "./emargement-table";

const slots: Slot[] = [
  {
    id: "slot-1",
    label: "Matin J1",
    date: new Date("2026-06-10T00:00:00Z"),
    startTime: "09:00",
    endTime: "12:30",
    trainingSessionId: "sess-1",
    formateurEmargements: [
      {
        id: "fem-1",
        userId: "f-1",
        slotId: "slot-1",
        status: EMARGEMENT_STATUS.EN_ATTENTE,
        validationCode: "778899",
        validatedAt: null,
      },
    ],
  },
];

const inscriptions: Inscription[] = [
  {
    id: "ins-1",
    traineeId: "t-1",
    trainingSessionId: "sess-1",
    status: "inscrit",
    trainee: {
      id: "t-1",
      firstName: "Alice",
      lastName: "Dupont",
      email: null,
      phone: null,
      dateOfBirth: null,
      address: null,
      organismeId: "org-1",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    emargements: [],
  },
];

const formateurs: SessionFormateurUser[] = [
  {
    id: "f-1",
    firstName: "Paul",
    lastName: "Durand",
    email: "paul@secours.fr",
  },
  {
    id: "f-2",
    firstName: "Claire",
    lastName: "Bernard",
    email: "claire@secours.fr",
  },
];

describe("EmargementTable", () => {
  beforeEach(() => {
    cleanup();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    });
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("affiche la section Formateurs sous les lignes des stagiaires", () => {
    render(
      <EmargementTable
        slots={slots}
        inscriptions={inscriptions}
        formateurs={formateurs}
        currentUserId="f-1"
        canManageAllFormateurs={false}
        loading={false}
        onStatusChange={vi.fn()}
        onFormateurStatusChange={vi.fn()}
        onBulkStatusChange={vi.fn()}
        onGeneratePin={vi.fn()}
      />
    );

    const rows = screen.getAllByRole("row");
    const rowTexts = rows.map((row) => row.textContent ?? "");
    const traineeRowIdx = rowTexts.findIndex((t) => t.includes("Alice Dupont"));
    const sectionRowIdx = rowTexts.findIndex((t) => t.includes("Formateurs"));
    const formateurRowIdx = rowTexts.findIndex((t) =>
      t.includes("Paul Durand")
    );

    expect(traineeRowIdx).toBeGreaterThan(0);
    expect(sectionRowIdx).toBeGreaterThan(traineeRowIdx);
    expect(formateurRowIdx).toBeGreaterThan(sectionRowIdx);
  });

  it("pour un formateur non-admin, active uniquement sa propre ligne (badge Moi) et désactive celle des collègues", () => {
    const onFormateurStatusChange = vi.fn();

    render(
      <EmargementTable
        slots={slots}
        inscriptions={inscriptions}
        formateurs={formateurs}
        currentUserId="f-1"
        canManageAllFormateurs={false}
        loading={false}
        onStatusChange={vi.fn()}
        onFormateurStatusChange={onFormateurStatusChange}
        onBulkStatusChange={vi.fn()}
        onGeneratePin={vi.fn()}
      />
    );

    expect(screen.getByText("Moi")).toBeTruthy();

    const ownGroup = screen.getByRole("group", {
      name: /Paul Durand, Matin J1/i,
    });
    const ownPresentBtn = within(ownGroup).getByRole("button", {
      name: "Présent",
    });
    expect((ownPresentBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(ownPresentBtn);
    expect(onFormateurStatusChange).toHaveBeenCalledWith(
      "f-1",
      "slot-1",
      "validé"
    );

    const colleagueGroup = screen.getByRole("group", {
      name: /Claire Bernard, Matin J1/i,
    });
    const colleaguePresentBtn = within(colleagueGroup).getByRole("button", {
      name: "Présent",
    });
    expect((colleaguePresentBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it("pour un admin, permet de pointer tous les formateurs affectés", () => {
    const onFormateurStatusChange = vi.fn();

    render(
      <EmargementTable
        slots={slots}
        inscriptions={inscriptions}
        formateurs={formateurs}
        currentUserId="admin-1"
        canManageAllFormateurs={true}
        loading={false}
        onStatusChange={vi.fn()}
        onFormateurStatusChange={onFormateurStatusChange}
        onBulkStatusChange={vi.fn()}
        onGeneratePin={vi.fn()}
      />
    );

    const colleagueGroup = screen.getByRole("group", {
      name: /Claire Bernard, Matin J1/i,
    });
    const presentBtn = within(colleagueGroup).getByRole("button", {
      name: "Présent",
    });
    expect((presentBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(presentBtn);
    expect(onFormateurStatusChange).toHaveBeenCalledWith(
      "f-2",
      "slot-1",
      "validé"
    );
  });

  it("affiche un formateur retiré ayant déjà émargé en lecture seule avec un badge Retiré", () => {
    const removedUser: SessionFormateurUser = {
      id: "f-old",
      firstName: "Marc",
      lastName: "Ancien",
      email: "marc@secours.fr",
    };
    const slotsWithRemoved: Slot[] = [
      {
        ...slots[0],
        formateurEmargements: [
          {
            id: "fem-old",
            userId: "f-old",
            slotId: "slot-1",
            status: EMARGEMENT_STATUS.VALIDE,
            validatedAt: new Date(),
            user: removedUser,
          },
        ],
      },
    ];

    render(
      <EmargementTable
        slots={slotsWithRemoved}
        inscriptions={inscriptions}
        formateurs={[formateurs[0]]}
        currentUserId="admin-1"
        canManageAllFormateurs={true}
        loading={false}
        onStatusChange={vi.fn()}
        onFormateurStatusChange={vi.fn()}
        onBulkStatusChange={vi.fn()}
        onGeneratePin={vi.fn()}
      />
    );

    expect(screen.getByText("Retiré")).toBeTruthy();
    const removedGroup = screen.getByRole("group", {
      name: /Marc Ancien, Matin J1/i,
    });
    const presentBtn = within(removedGroup).getByRole("button", {
      name: "Présent",
    });
    expect((presentBtn as HTMLButtonElement).disabled).toBe(true);
  });

  it("affiche la section Formateurs et le PIN même lorsqu'aucun stagiaire n'est inscrit", () => {
    render(
      <EmargementTable
        slots={slots}
        inscriptions={[]}
        formateurs={formateurs}
        currentUserId="f-1"
        canManageAllFormateurs={false}
        loading={false}
        onStatusChange={vi.fn()}
        onFormateurStatusChange={vi.fn()}
        onBulkStatusChange={vi.fn()}
        onGeneratePin={vi.fn()}
      />
    );

    expect(screen.getByText(/Aucun stagiaire inscrit/i)).toBeTruthy();
    expect(screen.getByText("Formateurs")).toBeTruthy();
    expect(screen.getByText(/PIN: 778899/)).toBeTruthy();
  });
});
