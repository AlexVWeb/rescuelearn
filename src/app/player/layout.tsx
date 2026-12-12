import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import logoImg from "@/app/icon.png";
import { auth } from "@/lib/auth";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasRole, UserRole } from "@/lib/roles";
import { SentryUser } from "@/components/sentry-user";
import { setSentryUser } from "@/lib/sentry/user";
import Link from "next/link";
import { User as UserIcon } from "lucide-react";
import { PlayerNav } from "./components/PlayerNav";
import { PlayerSignOutButton } from "./components/PlayerSignOutButton";
import { PlayerThemeProvider } from "./components/PlayerThemeProvider";
import { PlayerThemeToggle } from "./components/PlayerThemeToggle";
import { PLAYER_THEME_COOKIE_NAME, parsePlayerTheme } from "./lib/player-theme";
import {
  isFeatureEnabled,
  FeatureKey,
  getPlayerModulesState,
} from "@/lib/features";
import { PlayerModulesProvider } from "./components/PlayerModulesProvider";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function PlayerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const playerEnabled = await isFeatureEnabled(FeatureKey.PLAYER_SYSTEM);
  if (!playerEnabled) {
    redirect("/section-disabled");
  }

  const reqHeaders = await headers();
  const pathname = reqHeaders.get("x-pathname") || "";
  if (
    pathname.startsWith("/player/progresser") ||
    pathname.startsWith("/player/progression")
  ) {
    const duolingoEnabled = await isFeatureEnabled(FeatureKey.DUOLINGO_SYSTEM);
    if (!duolingoEnabled) {
      redirect("/section-disabled");
    }
  }

  if (!session) {
    redirect("/login");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      roles: true,
      emailVerified: true,
    },
  });

  if (!dbUser) {
    redirect("/login");
  }

  const userRoles = (
    typeof dbUser.roles === "string" ? JSON.parse(dbUser.roles) : dbUser.roles
  ) as string[];

  // Vérifie si l'utilisateur possède le rôle PLAYER
  if (!hasRole(userRoles, UserRole.PLAYER)) {
    redirect("/");
  }

  // Vérifie si l'adresse email est validée
  if (!dbUser.emailVerified) {
    redirect(`/verify-email?email=${encodeURIComponent(dbUser.email)}`);
  }

  setSentryUser({ id: dbUser.id, roles: userRoles });

  const modules = await getPlayerModulesState();
  const cookieStore = await cookies();
  const initialTheme = parsePlayerTheme(
    cookieStore.get(PLAYER_THEME_COOKIE_NAME)?.value
  );

  return (
    <PlayerThemeProvider initialTheme={initialTheme}>
      <SentryUser id={dbUser.id} roles={userRoles} />
      {/* Header / Navbar */}
      <header
        className="sticky top-0 z-40 w-full border-b border-gray-200 bg-white shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-slate-950/50 dark:backdrop-blur-md"
        role="banner"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/player"
              className="flex items-center gap-2 rounded-md px-2 py-1 text-xl font-bold text-blue-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:focus-visible:outline-blue-400"
            >
              <Image
                src={logoImg}
                alt="RescueLearn Logo"
                width={32}
                height={32}
                className="shrink-0 rounded-lg"
              />
              <span>RescueLearn</span>
              <span className="ml-1.5 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-500 dark:bg-slate-800 dark:text-slate-300">
                Élève
              </span>
            </Link>
            <div className="hidden md:block">
              <PlayerNav />
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4">
            <PlayerThemeToggle />

            <Link
              href="/player/profil"
              className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 transition-colors hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-slate-800 dark:focus-visible:outline-blue-400"
              aria-label="Mon profil"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 dark:ring-1 dark:ring-blue-800/60">
                <UserIcon className="h-4 w-4" />
              </div>
              <span className="hidden text-sm font-medium text-gray-700 sm:inline-block dark:text-slate-200">
                {dbUser.name}
              </span>
            </Link>

            {/* Bouton de déconnexion utilisant un composant interactif léger */}
            <PlayerSignOutButton />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <PlayerModulesProvider modules={modules}>
            {children}
          </PlayerModulesProvider>
        </div>
      </main>
    </PlayerThemeProvider>
  );
}
