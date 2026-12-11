// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const confettiMock = vi.fn();
vi.mock("canvas-confetti", () => ({
  default: (...args: unknown[]) => confettiMock(...args),
}));

import {
  LearningPath,
  type LevelNode,
} from "@/app/player/components/LearningPath";

const SAMPLE_LEVELS: LevelNode[] = [
  {
    id: "n-1",
    title: "Protéger la zone",
    subtitle: "Niveau 1",
    description: "Analyser les dangers immédiats et baliser.",
    type: "quiz",
    status: "completed",
    xpReward: 25,
    themeColor: "from-green-400 to-green-500 border-green-600",
    icon: "shield",
    sector: {
      id: "sec-1",
      title: "Protection",
      subtitle: "Sécuriser la zone et supprimer le danger",
      theme: "sky",
      icon: "shield",
      sceneryKind: "cones",
    },
  },
  {
    id: "n-2",
    title: "Alerter les secours",
    subtitle: "Niveau 2",
    description: "Connaître le 15, le 18 et le 112.",
    type: "snv",
    status: "current",
    xpReward: 30,
    themeColor: "from-blue-400 to-blue-500 border-blue-600",
    icon: "phone",
    sector: {
      id: "sec-2",
      title: "Alerte",
      subtitle: "Transmettre un message clair aux secours",
      theme: "amber",
      icon: "phone",
      sceneryKind: "station",
    },
  },
  {
    id: "n-3",
    title: "Relevage et brancardage",
    subtitle: "Niveau 3",
    description: "Évacuer une victime en équipe.",
    type: "card",
    status: "locked",
    xpReward: 40,
    themeColor: "from-amber-400 to-amber-500 border-amber-600",
    icon: "ambulance",
    sector: {
      id: "sec-3",
      title: "Transport (relevage / brancardage)",
      subtitle: "Immobiliser et évacuer en sécurité",
      theme: "indigo",
      icon: "ambulance",
      sceneryKind: "none",
    },
  },
];

describe("LearningPath", () => {
  beforeEach(() => {
    confettiMock.mockReset();
  });

  it("renders the sinuous map, administrable sectors, Rescuy badge, and all steps", () => {
    render(
      <LearningPath
        levels={SAMPLE_LEVELS}
        levelName="GQS"
        nextLevel="PSC"
        roadStyle="trail"
        onLevelClick={vi.fn()}
      />
    );

    expect(screen.getByText("Chemin de Secourisme")).toBeDefined();
    expect(
      screen.getByText(/1 sur 3 étapes validée · Filière GQS/)
    ).toBeDefined();
    expect(screen.getByText("Protection")).toBeDefined();
    expect(screen.getByText("Alerte")).toBeDefined();
    expect(
      screen.getByText("Transport (relevage / brancardage)")
    ).toBeDefined();
    expect(screen.getByText("Rescuy")).toBeDefined();
    expect(screen.getByText("Débloque PSC")).toBeDefined();
    expect(screen.getByText("Jouer !")).toBeDefined();
    expect(screen.getByText("Protéger la zone")).toBeDefined();
    expect(screen.getByText("Alerter les secours")).toBeDefined();
    expect(screen.getByText("Relevage et brancardage")).toBeDefined();
  });

  it("renders Bonhomme Rescuy by default and switches to Ambulance Rescuy when configured", () => {
    const { container, rerender } = render(
      <LearningPath
        levels={SAMPLE_LEVELS}
        vehicleStyle="rescuer"
        onLevelClick={vi.fn()}
      />
    );

    expect(
      container.querySelector("[data-rescuy-style='rescuer']")
    ).not.toBeNull();

    rerender(
      <LearningPath
        levels={SAMPLE_LEVELS}
        vehicleStyle="ambulance"
        onLevelClick={vi.fn()}
      />
    );

    expect(
      container.querySelector("[data-rescuy-style='ambulance']")
    ).not.toBeNull();
  });

  it("respects showVehicle={false} and minimal roadStyle", () => {
    render(
      <LearningPath
        levels={SAMPLE_LEVELS}
        roadStyle="minimal"
        showVehicle={false}
        showScenery={false}
        onLevelClick={vi.fn()}
      />
    );

    expect(screen.queryByText("Rescuy")).toBeNull();
  });

  it("opens an interactive popover on unlocked node click and launches on CTA click", () => {
    const handleLaunch = vi.fn();
    const handleSelect = vi.fn();

    render(
      <LearningPath
        levels={SAMPLE_LEVELS}
        onNodeSelect={handleSelect}
        onLevelClick={handleLaunch}
      />
    );

    const currentBtn = screen.getByRole("button", {
      name: /Alerter les secours - Étape en cours/i,
    });
    fireEvent.click(currentBtn);

    expect(handleSelect).toHaveBeenCalledWith(SAMPLE_LEVELS[1]);
    expect(handleLaunch).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog", {
      name: /Détails de l'étape Alerter les secours/i,
    });
    expect(dialog).toBeDefined();
    expect(screen.getByText("Connaître le 15, le 18 et le 112.")).toBeDefined();
    expect(screen.getByText("+30 XP")).toBeDefined();

    const launchBtn = screen.getByRole("button", {
      name: /Commencer l'étape/i,
    });
    fireEvent.click(launchBtn);

    expect(handleLaunch).toHaveBeenCalledOnce();
    expect(handleLaunch).toHaveBeenCalledWith(SAMPLE_LEVELS[1]);
  });

  it("shows replay CTA on completed nodes and closes popover on Escape", async () => {
    render(<LearningPath levels={SAMPLE_LEVELS} onLevelClick={vi.fn()} />);

    const completedBtn = screen.getByRole("button", {
      name: /Protéger la zone - Terminée/i,
    });
    fireEvent.click(completedBtn);

    expect(
      screen.getByRole("button", { name: /Rejouer cette étape/i })
    ).toBeDefined();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("notifies parent immediately on locked node click without opening a popover", () => {
    const handleLevelClick = vi.fn();
    render(
      <LearningPath levels={SAMPLE_LEVELS} onLevelClick={handleLevelClick} />
    );

    const lockedBtn = screen.getByRole("button", {
      name: /Relevage et brancardage - Verrouillée/i,
    });
    fireEvent.click(lockedBtn);

    expect(handleLevelClick).toHaveBeenCalledOnce();
    expect(handleLevelClick).toHaveBeenCalledWith(SAMPLE_LEVELS[2]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("triggers confetti celebration when celebratedNodeId matches a node", () => {
    render(
      <LearningPath
        levels={SAMPLE_LEVELS}
        celebratedNodeId="n-1"
        onLevelClick={vi.fn()}
      />
    );

    expect(confettiMock).toHaveBeenCalledOnce();
  });
});
