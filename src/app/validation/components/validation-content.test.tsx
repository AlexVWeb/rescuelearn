// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

const mockActions = vi.hoisted(() => ({
  getSessionDetailsByPin: vi.fn(),
  getTraineesByPinAndName: vi.fn(),
  getTraineesByPinNameAndDob: vi.fn(),
  getFormateursByPinNameAndEmail: vi.fn(),
  validatePresencePublic: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("pin=123456"),
}));

vi.mock("../../admin/training/actions", () => mockActions);

import { ValidationContent } from "./validation-content";

describe("ValidationContent (/validation formateurs)", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    mockActions.getSessionDetailsByPin.mockResolvedValue({
      sessionTitle: "PSC Mars",
      slotLabel: "Matin J1",
    });
    mockActions.validatePresencePublic.mockResolvedValue({ status: "validé" });
  });

  afterEach(() => {
    cleanup();
  });

  async function typePrefix(prefix: string) {
    await screen.findByText("PSC Mars");
    const inputs = screen.getAllByRole("textbox");
    for (let i = 0; i < prefix.length; i++) {
      fireEvent.change(inputs[i], { target: { value: prefix[i] } });
    }
  }

  it("exige l'e-mail pour un formateur (même unique) puis valide avec e-mail et kind='formateur' (#3)", async () => {
    mockActions.getTraineesByPinAndName.mockResolvedValue({
      requiresDob: false,
      requiresEmail: true,
      trainees: [],
    });
    mockActions.getFormateursByPinNameAndEmail.mockResolvedValue([
      {
        emargementId: "fem-1",
        slotLabel: "Matin J1",
        sessionTitle: "PSC Mars",
        traineeId: "u-1",
        firstName: "Paul",
        lastName: "Durand",
        status: "en_attente",
        kind: "formateur",
      },
    ]);

    render(<ValidationContent />);
    await typePrefix("DUR");

    const emailInput = await screen.findByPlaceholderText(
      /votre\.email@exemple\.fr/i
    );
    fireEvent.change(emailInput, {
      target: { value: "paul.durand@secours.fr" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    await screen.findByText("Paul Durand");
    expect(screen.getByText("Formateur")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Paul Durand/i }));

    await waitFor(() => {
      expect(mockActions.getFormateursByPinNameAndEmail).toHaveBeenCalledWith(
        "123456",
        "DUR",
        "paul.durand@secours.fr"
      );
      expect(mockActions.validatePresencePublic).toHaveBeenCalledWith({
        pin: "123456",
        emargementId: "fem-1",
        lastNamePrefix: "DUR",
        dateOfBirth: undefined,
        email: "paul.durand@secours.fr",
        kind: "formateur",
      });
    });
  });

  it("affiche le stagiaire unique sans DDN tout en proposant la bascule e-mail pour le formateur (#1 + #3)", async () => {
    mockActions.getTraineesByPinAndName.mockResolvedValue({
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
          status: "en_attente",
        },
      ],
    });
    mockActions.getFormateursByPinNameAndEmail.mockResolvedValue([
      {
        emargementId: "fem-dup",
        slotLabel: "Matin J1",
        sessionTitle: "PSC Mars",
        traineeId: "u-dup",
        firstName: "Paul",
        lastName: "Dupuis",
        status: "en_attente",
        kind: "formateur",
      },
    ]);

    render(<ValidationContent />);
    await typePrefix("DUP");

    // Le stagiaire unique est immédiatement confirmable (pas de DDN exigée)
    await screen.findByText("Marie Dupont");
    // Et le formateur peut basculer vers la vérification par e-mail
    const switchBtn = screen.getByRole("button", {
      name: /Je suis formateur/i,
    });
    fireEvent.click(switchBtn);

    const emailInput = await screen.findByPlaceholderText(
      /votre\.email@exemple\.fr/i
    );
    fireEvent.change(emailInput, { target: { value: "paul@secours.fr" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    await screen.findByText("Paul Dupuis");
    expect(screen.getByText("Formateur")).toBeTruthy();
  });

  it("propose le choix Stagiaire (DDN) ou Formateur (e-mail) en cas d'ambiguïté mixte (2+ stagiaires + formateur)", async () => {
    mockActions.getTraineesByPinAndName.mockResolvedValue({
      requiresDob: true,
      requiresEmail: true,
      trainees: [],
    });
    mockActions.getFormateursByPinNameAndEmail.mockResolvedValue([
      {
        emargementId: "fem-2",
        slotLabel: "Matin J1",
        sessionTitle: "PSC Mars",
        traineeId: "u-2",
        firstName: "Paul",
        lastName: "Dupuis",
        status: "en_attente",
        kind: "formateur",
      },
    ]);

    render(<ValidationContent />);
    await typePrefix("DUP");

    const formateurTab = await screen.findByRole("button", {
      name: "Formateur",
    });
    fireEvent.click(formateurTab);

    const emailInput = screen.getByPlaceholderText(/votre\.email@exemple\.fr/i);
    fireEvent.change(emailInput, { target: { value: "paul@secours.fr" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    await screen.findByText("Paul Dupuis");
    expect(screen.getByText("Formateur")).toBeTruthy();
  });
});
