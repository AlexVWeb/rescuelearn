// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SupervisionWarningBanner } from "./supervision-warning-banner";
import { checkSupervisionRatio } from "@/app/admin/training/lib/group-rules";

describe("SupervisionWarningBanner", () => {
  it("ne rend rien lorsqu'il n'y a aucun avertissement", () => {
    const { container } = render(
      <SupervisionWarningBanner
        sessionType="PSE1"
        isFC={false}
        traineeCount={10}
        warnings={[]}
        isClosed={false}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("affiche les avertissements PSE (Arrêté du 15 juin 2024) et le bouton Modifier", () => {
    const onEdit = vi.fn();
    const warnings = checkSupervisionRatio({
      type: "PSE1",
      isFC: false,
      traineeCount: 15,
      formateurIds: ["f1"],
      responsablePedagogiqueId: null,
    });

    render(
      <SupervisionWarningBanner
        sessionType="PSE1"
        isFC={false}
        traineeCount={15}
        warnings={warnings}
        isClosed={false}
        onEditSession={onEdit}
      />
    );

    expect(
      screen.getByText(
        /Avertissement d'encadrement \(PSE1 — Formation initiale\)/
      )
    ).toBeTruthy();
    expect(
      screen.getByText(/Aucun responsable pédagogique désigné/)
    ).toBeTruthy();
    expect(screen.getByText(/Encadrement insuffisant en PSE1/)).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Modifier la session" })
    );
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
});
