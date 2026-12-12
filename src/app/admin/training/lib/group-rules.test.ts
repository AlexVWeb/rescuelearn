import { describe, it, expect } from "vitest";
import {
  getMaxPerGroup,
  getSupervisionRequirement,
  countDistinctStaff,
  formatSupervisionSummary,
  checkSupervisionRatio,
  requiredGroupCount,
  defaultGroupCount,
  groupName,
  isCountedInscription,
  checkGroups,
  balancedSizes,
  buildGroups,
} from "./group-rules";

describe("getMaxPerGroup", () => {
  it("applique les ratios nationaux", () => {
    expect(getMaxPerGroup("PSC")).toBe(10);
    expect(getMaxPerGroup("PSE1")).toBe(12);
    expect(getMaxPerGroup("PSE2")).toBe(12);
  });
  it("retourne null pour les types sans règle", () => {
    expect(getMaxPerGroup("SST")).toBeNull();
  });
});

describe("getSupervisionRequirement (Arrêté du 15 juin 2024)", () => {
  it("PSE initiale : 6-12 -> 1 RP + 1 formateur (total 2), 13-18 -> 1 RP + 2 formateurs (total 3)", () => {
    for (const n of [6, 10, 12]) {
      expect(getSupervisionRequirement("PSE1", n, false)).toMatchObject({
        responsablePedagogiqueRequired: 1,
        additionalFormateursRequired: 1,
        totalStaffRequired: 2,
      });
    }
    for (const n of [13, 15, 18]) {
      expect(getSupervisionRequirement("PSE2", n, false)).toMatchObject({
        responsablePedagogiqueRequired: 1,
        additionalFormateursRequired: 2,
        totalStaffRequired: 3,
      });
    }
  });

  it("PSE continue (FC) : 6-12 -> 1 RP + 0 formateur (total 1), 13-18 -> 1 RP + 1 formateur (total 2)", () => {
    for (const n of [6, 9, 12]) {
      expect(getSupervisionRequirement("PSE1", n, true)).toMatchObject({
        responsablePedagogiqueRequired: 1,
        additionalFormateursRequired: 0,
        totalStaffRequired: 1,
      });
    }
    for (const n of [13, 16, 18]) {
      expect(getSupervisionRequirement("PSE2", n, true)).toMatchObject({
        responsablePedagogiqueRequired: 1,
        additionalFormateursRequired: 1,
        totalStaffRequired: 2,
      });
    }
  });

  it("PSC : 10 apprenants max par formateur", () => {
    expect(getSupervisionRequirement("PSC", 10)).toMatchObject({
      totalStaffRequired: 1,
      responsablePedagogiqueRequired: 0,
    });
    expect(getSupervisionRequirement("PSC", 11)).toMatchObject({
      totalStaffRequired: 2,
    });
  });

  it("retourne null pour 0 apprenant ou type sans règle", () => {
    expect(getSupervisionRequirement("PSE1", 0)).toBeNull();
    expect(getSupervisionRequirement("SST", 12)).toBeNull();
  });
});

describe("countDistinctStaff", () => {
  it("ne double-compte pas le responsable pédagogique déjà présent dans les formateurs", () => {
    expect(countDistinctStaff(["f1", "f2"], "f1")).toBe(2);
    expect(countDistinctStaff(["f1", "f2"], "rp-1")).toBe(3);
    expect(countDistinctStaff(["f1"], null)).toBe(1);
  });
});

describe("checkSupervisionRatio", () => {
  it("valide les 4 paliers réglementaires PSE sans alerte", () => {
    // Initiale 6-12 : 1 RP + 1 formateur = 2
    expect(
      checkSupervisionRatio({
        type: "PSE1",
        isFC: false,
        traineeCount: 10,
        formateurIds: ["f1", "f2"],
        responsablePedagogiqueId: "f1",
      })
    ).toEqual([]);

    // Initiale 13-18 : 1 RP + 2 formateurs = 3
    expect(
      checkSupervisionRatio({
        type: "PSE1",
        isFC: false,
        traineeCount: 16,
        formateurIds: ["f1", "f2", "f3"],
        responsablePedagogiqueId: "f1",
      })
    ).toEqual([]);

    // Continue 6-12 : 1 RP seul = 1
    expect(
      checkSupervisionRatio({
        type: "PSE2",
        isFC: true,
        traineeCount: 12,
        formateurIds: ["f1"],
        responsablePedagogiqueId: "f1",
      })
    ).toEqual([]);

    // Continue 13-18 : 1 RP + 1 formateur = 2
    expect(
      checkSupervisionRatio({
        type: "PSE2",
        isFC: true,
        traineeCount: 15,
        formateurIds: ["f1", "f2"],
        responsablePedagogiqueId: "f1",
      })
    ).toEqual([]);
  });

  it("signale encadrement insuffisant, RP manquant, effectif < 6 et effectif > 18 en PSE", () => {
    const initUnder = checkSupervisionRatio({
      type: "PSE1",
      isFC: false,
      traineeCount: 10,
      formateurIds: ["f1"],
      responsablePedagogiqueId: null,
    });
    expect(initUnder.map((w) => w.code)).toContain(
      "missing_responsable_pedagogique"
    );
    expect(initUnder.map((w) => w.code)).toContain("not_enough_formateurs");

    const init13With2 = checkSupervisionRatio({
      type: "PSE1",
      isFC: false,
      traineeCount: 13,
      formateurIds: ["f1", "f2"],
      responsablePedagogiqueId: "f1",
    });
    expect(init13With2.map((w) => w.code)).toEqual(["not_enough_formateurs"]);

    const belowMin = checkSupervisionRatio({
      type: "PSE1",
      isFC: true,
      traineeCount: 4,
      formateurIds: ["f1"],
      responsablePedagogiqueId: "f1",
    });
    expect(belowMin.map((w) => w.code)).toEqual(["below_min_trainees"]);

    const overMax = checkSupervisionRatio({
      type: "PSE2",
      isFC: false,
      traineeCount: 19,
      formateurIds: ["f1", "f2", "f3", "f4"],
      responsablePedagogiqueId: "f1",
    });
    expect(overMax.map((w) => w.code)).toEqual(["over_max_trainees"]);
  });

  it("formate un résumé lisible", () => {
    expect(formatSupervisionSummary("PSE1", 15, false)).toContain(
      "3 encadrants minimum"
    );
    expect(formatSupervisionSummary("PSE1", 10, true)).toContain(
      "1 encadrant minimum"
    );
    expect(formatSupervisionSummary("PSC", 12, false)).toContain(
      "2 formateurs minimum"
    );
  });
});

describe("requiredGroupCount", () => {
  it("applique les paliers PSE initiale / continue et PSC", () => {
    expect(requiredGroupCount("PSE1", 10, false)).toBe(2);
    expect(requiredGroupCount("PSE1", 15, false)).toBe(3);
    expect(requiredGroupCount("PSE1", 10, true)).toBe(1);
    expect(requiredGroupCount("PSE1", 15, true)).toBe(2);
    expect(requiredGroupCount("PSC", 11)).toBe(2);
  });
  it("0 apprenant → 0 groupe", () => {
    expect(requiredGroupCount("PSC", 0)).toBe(0);
  });
  it("type sans règle → 1 groupe", () => {
    expect(requiredGroupCount("SST", 30)).toBe(1);
  });
});

describe("defaultGroupCount", () => {
  it("prend le max entre formateurs et groupes requis", () => {
    expect(defaultGroupCount("PSE1", 12, 3, false)).toBe(3);
    expect(defaultGroupCount("PSE1", 16, 2, false)).toBe(3);
  });
  it("au moins 1", () => {
    expect(defaultGroupCount("SST", 0, 0)).toBe(1);
  });
});

describe("groupName", () => {
  it("nomme A, B, … puis numérote", () => {
    expect(groupName(0)).toBe("Groupe A");
    expect(groupName(25)).toBe("Groupe Z");
    expect(groupName(26)).toBe("Groupe 27");
  });
});

describe("isCountedInscription", () => {
  it("exclut les éliminés", () => {
    expect(isCountedInscription("inscrit")).toBe(true);
    expect(isCountedInscription("éliminé")).toBe(false);
  });
});

describe("checkGroups", () => {
  const group = (
    id: string,
    traineeCount: number,
    formateurId: string | null
  ) => ({
    id,
    name: `G-${id}`,
    formateurId,
    traineeCount,
  });

  it("aucune alerte si conforme (PSE1 initiale 12 apprenants, 2 encadrants + RP)", () => {
    expect(
      checkGroups({
        type: "PSE1",
        isFC: false,
        groups: [group("a", 6, "f1"), group("b", 6, "f2")],
        formateurCount: 2,
        formateurIds: ["f1", "f2"],
        responsablePedagogiqueId: "f1",
        unassignedCount: 0,
      })
    ).toEqual([]);
  });

  it("signale un dépassement de ratio", () => {
    const warnings = checkGroups({
      type: "PSC",
      groups: [group("a", 11, "f1")],
      formateurCount: 1,
      unassignedCount: 0,
    });
    expect(warnings).toContainEqual(
      expect.objectContaining({ code: "over_capacity", groupId: "a" })
    );
  });

  it("signale un groupe sans formateur", () => {
    const warnings = checkGroups({
      type: "PSC",
      groups: [group("a", 5, null)],
      formateurCount: 1,
      unassignedCount: 0,
    });
    expect(warnings.map((w) => w.code)).toContain("no_formateur");
  });

  it("signale un formateur référent sur plusieurs groupes", () => {
    const warnings = checkGroups({
      type: "PSC",
      groups: [group("a", 5, "f1"), group("b", 5, "f1")],
      formateurCount: 2,
      unassignedCount: 0,
    });
    expect(warnings.map((w) => w.code)).toContain("duplicate_formateur");
  });

  it("signale un manque de formateurs au regard du ratio", () => {
    const warnings = checkGroups({
      type: "PSE1",
      isFC: false,
      groups: [group("a", 13, "f1")],
      formateurCount: 1,
      formateurIds: ["f1"],
      responsablePedagogiqueId: "f1",
      unassignedCount: 0,
    });
    expect(warnings.map((w) => w.code)).toContain("not_enough_formateurs");
  });

  it("signale les apprenants non affectés quand des groupes existent", () => {
    const warnings = checkGroups({
      type: "PSE1",
      isFC: true,
      groups: [group("a", 5, "f1")],
      formateurCount: 1,
      formateurIds: ["f1"],
      responsablePedagogiqueId: "f1",
      unassignedCount: 3,
    });
    expect(warnings.map((w) => w.code)).toContain("unassigned");
  });

  it("type sans ratio : pas d'alerte de capacité", () => {
    const warnings = checkGroups({
      type: "SST",
      groups: [group("a", 40, "f1")],
      formateurCount: 1,
      unassignedCount: 0,
    });
    expect(warnings).toEqual([]);
  });
});

describe("balancedSizes", () => {
  it("répartit avec un écart max de 1", () => {
    expect(balancedSizes(25, 3)).toEqual([9, 8, 8]);
    expect(balancedSizes(2, 3)).toEqual([1, 1, 0]);
  });
});

describe("buildGroups", () => {
  const trainees = [
    { inscriptionId: "i1", lastName: "Martin", firstName: "Paul", age: 40 },
    { inscriptionId: "i2", lastName: "Bernard", firstName: "Lea", age: 18 },
    { inscriptionId: "i3", lastName: "Dubois", firstName: "Ana", age: 30 },
    { inscriptionId: "i4", lastName: "Adam", firstName: "Zoé", age: 22 },
    { inscriptionId: "i5", lastName: "Petit", firstName: "Jo", age: null },
  ];

  it("crée le nombre demandé, nommé et avec référents dans l'ordre", () => {
    const groups = buildGroups(trainees, ["f1"], {
      count: 2,
      strategy: "alphabetical",
    });
    expect(groups.map((g) => g.name)).toEqual(["Groupe A", "Groupe B"]);
    expect(groups.map((g) => g.formateurId)).toEqual(["f1", null]);
  });

  it("alphabétique : blocs contigus équilibrés", () => {
    const groups = buildGroups(trainees, [], {
      count: 2,
      strategy: "alphabetical",
    });
    expect(groups[0].inscriptionIds).toEqual(["i4", "i2", "i3"]);
    expect(groups[1].inscriptionIds).toEqual(["i1", "i5"]);
  });

  it("aléatoire : affecte chaque apprenant une seule fois, tailles équilibrées", () => {
    const groups = buildGroups(trainees, [], {
      count: 2,
      strategy: "random",
      random: () => 0.42,
    });
    const all = groups.flatMap((g) => g.inscriptionIds).sort();
    expect(all).toEqual(["i1", "i2", "i3", "i4", "i5"]);
    expect(groups.map((g) => g.inscriptionIds.length)).toEqual([3, 2]);
  });

  it("mixAges : serpentin par âge, âges inconnus en dernier", () => {
    const groups = buildGroups(trainees, [], {
      count: 2,
      strategy: "mixAges",
    });
    expect(groups[0].inscriptionIds).toEqual(["i2", "i1", "i5"]);
    expect(groups[1].inscriptionIds).toEqual(["i4", "i3"]);
  });

  it("count < 1 est ramené à 1", () => {
    const groups = buildGroups(trainees, [], { count: 0, strategy: "random" });
    expect(groups).toHaveLength(1);
  });
});
