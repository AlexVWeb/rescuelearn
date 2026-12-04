import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { SignJWT } from "jose";

import { auth } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { hasRole, UserRole } from "@/lib/roles";

/**
 * Émet un JWT Supabase court pour l'utilisateur connecté (better-auth), afin
 * d'autoriser ses abonnements Supabase Realtime (Realtime Authorization).
 *
 * L'app n'utilise pas Supabase Auth : on forge donc nous-mêmes un JWT
 * `role: "authenticated"` signé avec le JWT secret du projet Supabase.
 * Les claims `organisme_id` et `is_super_admin` permettent aux policies RLS
 * (ex. QuizSession / QuizParticipant / QuizAnswer) d'isoler chaque organisme.
 * La clé `anon` publique reste, elle, en deny-all → l'API REST/Realtime n'est
 * pas exposée aux anonymes.
 *
 * Ce token ne doit JAMAIS être émis sans session valide.
 */

const TOKEN_TTL_SECONDS = 60 * 60; // 1 h

// Seul le personnel d'organisme (et super-admin) consomme postgres_changes
// (émargement + cockpit quiz formateur). Un joueur PLAYER n'y a jamais accès.
const REALTIME_STAFF_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN_ORGANISME,
  UserRole.FORMATEUR,
];

export async function GET() {
  const secret = process.env.SUPABASE_JWT_SECRET;
  if (!secret) {
    logger.error("SUPABASE_JWT_SECRET manquant : token Realtime indisponible");
    return NextResponse.json(
      { error: "Realtime indisponible" },
      { status: 503 }
    );
  }

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { organismeId: true, roles: true },
  });
  if (!dbUser) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const isSuperAdmin = hasRole(dbUser.roles, UserRole.SUPER_ADMIN);
  const isStaff = REALTIME_STAFF_ROLES.some((role) =>
    hasRole(dbUser.roles, role)
  );
  if (!isStaff || (!isSuperAdmin && !dbUser.organismeId)) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({
    role: "authenticated",
    organisme_id: dbUser.organismeId ?? null,
    is_super_admin: isSuperAdmin,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(session.user.id)
    .setAudience("authenticated")
    .setIssuedAt(now)
    .setExpirationTime(now + TOKEN_TTL_SECONDS)
    .sign(new TextEncoder().encode(secret));

  return NextResponse.json(
    { token, expiresIn: TOKEN_TTL_SECONDS },
    { headers: { "Cache-Control": "no-store" } }
  );
}
