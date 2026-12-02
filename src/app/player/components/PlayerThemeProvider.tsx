"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import {
  PLAYER_THEME_STORAGE_KEY,
  parsePlayerTheme,
  persistPlayerTheme,
  type PlayerTheme,
} from "../lib/player-theme";

interface PlayerThemeContextValue {
  theme: PlayerTheme;
  isDark: boolean;
  setTheme: (theme: PlayerTheme) => void;
  toggleTheme: () => void;
}

const PlayerThemeContext = createContext<PlayerThemeContextValue>({
  theme: "light",
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

interface PlayerThemeProviderProps {
  initialTheme: PlayerTheme;
  children: React.ReactNode;
}

/**
 * Gère le thème clair/sombre exclusivement pour l'espace Player.
 * Applique `.dark` et `data-player-theme` sur `<html>` afin que les portails
 * Radix (Dialog, AlertDialog), les toasts Sonner et les contrôles natifs
 * héritent du thème, puis nettoie systématiquement `<html>` au démontage
 * pour ne jamais impacter le site public ni l'administration.
 */
export function PlayerThemeProvider({
  initialTheme,
  children,
}: PlayerThemeProviderProps) {
  const [theme, setThemeState] = useState<PlayerTheme>(initialTheme);
  const isDark = theme === "dark";

  const setTheme = useCallback((nextTheme: PlayerTheme) => {
    setThemeState(nextTheme);
    persistPlayerTheme(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: PlayerTheme = prev === "dark" ? "light" : "dark";
      persistPlayerTheme(next);
      return next;
    });
  }, []);

  // Synchronise <html> pour les portails (Dialog, AlertDialog, Toaster) et les scrollbars
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    root.dataset.playerTheme = theme;
    root.style.colorScheme = theme;
  }, [isDark, theme]);

  // Nettoie <html> quand l'utilisateur quitte l'espace /player
  useEffect(() => {
    return () => {
      const root = document.documentElement;
      root.classList.remove("dark");
      delete root.dataset.playerTheme;
      root.style.colorScheme = "";
    };
  }, []);

  // Synchronisation entre onglets ouverts sur /player
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== PLAYER_THEME_STORAGE_KEY) return;
      setThemeState(parsePlayerTheme(event.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = useMemo(
    () => ({ theme, isDark, setTheme, toggleTheme }),
    [theme, isDark, setTheme, toggleTheme]
  );

  return (
    <PlayerThemeContext.Provider value={value}>
      <div
        className={cn(
          "flex min-h-screen flex-col bg-gray-50 text-gray-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100",
          isDark && "dark"
        )}
        data-player-theme={theme}
      >
        {children}
      </div>
    </PlayerThemeContext.Provider>
  );
}

export function usePlayerTheme(): PlayerThemeContextValue {
  return useContext(PlayerThemeContext);
}
