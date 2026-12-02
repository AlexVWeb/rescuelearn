export type PlayerTheme = "light" | "dark";

export const PLAYER_THEME_STORAGE_KEY = "rescuelearn-player-theme";
export const PLAYER_THEME_COOKIE_NAME = "rl_player_theme";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/**
 * Normalise une valeur de thème issue d'un cookie ou du localStorage.
 * Retourne "light" par défaut pour préserver la charte d'origine.
 */
export function parsePlayerTheme(
  value: string | null | undefined
): PlayerTheme {
  return value === "dark" ? "dark" : "light";
}

/**
 * Construit la chaîne Set-Cookie côté client, restreinte à l'espace /player.
 */
export function serializePlayerThemeCookie(
  theme: PlayerTheme,
  isSecure = false
): string {
  const parts = [
    `${PLAYER_THEME_COOKIE_NAME}=${theme}`,
    "Path=/player",
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}`,
    "SameSite=Lax",
  ];
  if (isSecure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

/**
 * Lit la préférence mémorisée dans localStorage sans lever d'erreur
 * (navigation privée, quota ou environnement sans DOM).
 */
export function readStoredPlayerTheme(): PlayerTheme | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(PLAYER_THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") {
      return stored;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Persiste le thème Player dans localStorage et dans un cookie scopé à /player
 * (permet le rendu SSR sans flash lors des chargements suivants).
 */
export function persistPlayerTheme(theme: PlayerTheme): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PLAYER_THEME_STORAGE_KEY, theme);
  } catch {
    // Stockage indisponible (mode privé strict) : le cookie prend le relais
  }
  if (typeof document !== "undefined") {
    const isSecure = window.location?.protocol === "https:";
    document.cookie = serializePlayerThemeCookie(theme, isSecure);
  }
}
