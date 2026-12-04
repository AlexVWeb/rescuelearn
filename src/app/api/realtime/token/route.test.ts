import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { jwtVerify } from "jose";
import { GET } from "./route";

const mockGetSession = vi.hoisted(() => vi.fn());
const mockPrisma = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
}));

vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
}));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mockGetSession } },
}));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe("GET /api/realtime/token", () => {
  const secret = "test-supabase-jwt-secret-32-chars-min";

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SUPABASE_JWT_SECRET", secret);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("retourne 401 sans session valide", async () => {
    mockGetSession.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("refuse 403 à un compte PLAYER (même rattaché à un organisme)", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "player-1" } });
    mockPrisma.user.findUnique.mockResolvedValue({
      organismeId: "org-1",
      roles: ["PLAYER"],
    });

    const res = await GET();
    expect(res.status).toBe(403);
  });

  it("refuse 403 à un formateur sans organisme associé", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "trainer-1" } });
    mockPrisma.user.findUnique.mockResolvedValue({
      organismeId: null,
      roles: ["FORMATEUR"],
    });

    const res = await GET();
    expect(res.status).toBe(403);
  });

  it("délivre un JWT signé contenant organisme_id pour un formateur d'organisme", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "trainer-1" } });
    mockPrisma.user.findUnique.mockResolvedValue({
      organismeId: "org-42",
      roles: ["FORMATEUR"],
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { token: string; expiresIn: number };
    expect(body.expiresIn).toBe(3600);

    const { payload } = await jwtVerify(
      body.token,
      new TextEncoder().encode(secret),
      { audience: "authenticated" }
    );
    expect(payload.sub).toBe("trainer-1");
    expect(payload.role).toBe("authenticated");
    expect(payload.organisme_id).toBe("org-42");
    expect(payload.is_super_admin).toBe(false);
  });

  it("autorise un SUPER_ADMIN même sans organismeId", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "sa-1" } });
    mockPrisma.user.findUnique.mockResolvedValue({
      organismeId: null,
      roles: ["SUPER_ADMIN"],
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { token: string };
    const { payload } = await jwtVerify(
      body.token,
      new TextEncoder().encode(secret)
    );
    expect(payload.is_super_admin).toBe(true);
    expect(payload.organisme_id).toBeNull();
  });
});
