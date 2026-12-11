import { describe, it, expect, vi, beforeEach } from "vitest";
import { UserRole } from "@/lib/roles";

vi.mock("@/lib/context", () => ({
  getUserContext: vi.fn(),
}));

const mockPrisma = vi.hoisted(() => ({
  progressionTree: {
    update: vi.fn(),
  },
  progressionSector: {
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    delete: vi.fn(),
  },
  progressionNode: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { getUserContext } from "@/lib/context";
import {
  assignNodeSectorAction,
  createProgressionSectorAction,
  deleteProgressionSectorAction,
  updateProgressionSectorAction,
  updateTreeVisualSettingsAction,
} from "@/app/actions/progression-admin-actions";

describe("progression sectors & visual admin actions", () => {
  const mockUser = (roles: string[]) => {
    vi.mocked(getUserContext).mockResolvedValue({
      id: "admin-1",
      email: "admin@rescuelearn.fr",
      name: "Admin",
      roles,
    } as unknown as Awaited<ReturnType<typeof getUserContext>>);
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks non-super-admin users on sector creation and visual settings", async () => {
    mockUser([UserRole.PLAYER]);

    const res1 = await createProgressionSectorAction({
      treeId: "tree-1",
      title: "Protection",
      theme: "sky",
      icon: "shield",
      sceneryKind: "cones",
    });
    expect(res1.success).toBe(false);
    expect(res1.error).toBe("Action non autorisée.");

    const res2 = await updateTreeVisualSettingsAction("tree-1", {
      roadStyle: "trail",
      showScenery: true,
      showVehicle: false,
      vehicleStyle: "rescuer",
    });
    expect(res2.success).toBe(false);
    expect(res2.error).toBe("Action non autorisée.");
  });

  it("validates payload and creates a manual sector for SUPER_ADMIN", async () => {
    mockUser([UserRole.SUPER_ADMIN]);

    const invalid = await createProgressionSectorAction({
      treeId: "tree-1",
      title: "   ",
      theme: "sky",
      icon: "shield",
      sceneryKind: "cones",
    });
    expect(invalid.success).toBe(false);

    mockPrisma.progressionSector.count.mockResolvedValue(2);
    mockPrisma.progressionSector.create.mockResolvedValue({
      id: "sec-3",
      treeId: "tree-1",
      title: "Transport (relevage / brancardage)",
      subtitle: "Évacuation en sécurité",
      theme: "indigo",
      icon: "ambulance",
      sceneryKind: "cones",
      order: 2,
    });

    const ok = await createProgressionSectorAction({
      treeId: "tree-1",
      title: "Transport (relevage / brancardage)",
      subtitle: "Évacuation en sécurité",
      theme: "indigo",
      icon: "ambulance",
      sceneryKind: "cones",
    });

    expect(ok.success).toBe(true);
    expect(mockPrisma.progressionSector.create).toHaveBeenCalledWith({
      data: {
        treeId: "tree-1",
        title: "Transport (relevage / brancardage)",
        subtitle: "Évacuation en sécurité",
        theme: "indigo",
        icon: "ambulance",
        sceneryKind: "cones",
        order: 2,
      },
    });
  });

  it("updates and deletes a sector and re-indexes remaining sectors", async () => {
    mockUser([UserRole.SUPER_ADMIN]);
    mockPrisma.progressionSector.update.mockResolvedValue({
      id: "sec-1",
      title: "Alerte",
    });

    const updated = await updateProgressionSectorAction("sec-1", {
      title: "Alerte",
      subtitle: null,
      theme: "amber",
      icon: "phone",
      sceneryKind: "station",
    });
    expect(updated.success).toBe(true);

    mockPrisma.progressionSector.findUnique.mockResolvedValue({
      id: "sec-1",
      treeId: "tree-1",
    });
    mockPrisma.progressionSector.delete.mockResolvedValue({ id: "sec-1" });
    mockPrisma.progressionSector.findMany.mockResolvedValue([
      { id: "sec-2", order: 1 },
    ]);

    const deleted = await deleteProgressionSectorAction("sec-1");
    expect(deleted.success).toBe(true);
    expect(mockPrisma.progressionSector.delete).toHaveBeenCalledWith({
      where: { id: "sec-1" },
    });
    expect(mockPrisma.progressionSector.update).toHaveBeenCalledWith({
      where: { id: "sec-2" },
      data: { order: 0 },
    });
  });

  it("assigns a sector only if it belongs to the same tree", async () => {
    mockUser([UserRole.SUPER_ADMIN]);
    mockPrisma.progressionNode.findUnique.mockResolvedValue({
      treeId: "tree-1",
    });
    mockPrisma.progressionSector.findFirst.mockResolvedValue(null);

    const rejected = await assignNodeSectorAction("node-1", "other-tree-sec");
    expect(rejected.success).toBe(false);
    expect(mockPrisma.progressionNode.update).not.toHaveBeenCalled();

    mockPrisma.progressionSector.findFirst.mockResolvedValue({ id: "sec-1" });
    mockPrisma.progressionNode.update.mockResolvedValue({
      id: "node-1",
      sectorId: "sec-1",
    });

    const assigned = await assignNodeSectorAction("node-1", "sec-1");
    expect(assigned.success).toBe(true);
    expect(mockPrisma.progressionNode.update).toHaveBeenCalledWith({
      where: { id: "node-1" },
      data: { sectorId: "sec-1" },
    });
  });

  it("updates tree visual road settings", async () => {
    mockUser([UserRole.SUPER_ADMIN]);
    mockPrisma.progressionTree.update.mockResolvedValue({
      id: "tree-1",
      roadStyle: "neon",
      showScenery: false,
      showVehicle: true,
      vehicleStyle: "rescuer",
    });

    const res = await updateTreeVisualSettingsAction("tree-1", {
      roadStyle: "neon",
      showScenery: false,
      showVehicle: true,
      vehicleStyle: "rescuer",
    });
    expect(res.success).toBe(true);
    expect(mockPrisma.progressionTree.update).toHaveBeenCalledWith({
      where: { id: "tree-1" },
      data: {
        roadStyle: "neon",
        showScenery: false,
        showVehicle: true,
        vehicleStyle: "rescuer",
      },
    });
  });
});
