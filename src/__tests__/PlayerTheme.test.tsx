// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import {
  PLAYER_THEME_COOKIE_NAME,
  PLAYER_THEME_STORAGE_KEY,
  parsePlayerTheme,
  persistPlayerTheme,
  readStoredPlayerTheme,
  serializePlayerThemeCookie,
} from "@/app/player/lib/player-theme";
import {
  PlayerThemeProvider,
  usePlayerTheme,
} from "@/app/player/components/PlayerThemeProvider";
import { PlayerThemeToggle } from "@/app/player/components/PlayerThemeToggle";

function ThemeConsumer() {
  const { theme, isDark, setTheme } = usePlayerTheme();
  return (
    <div>
      <span data-testid="theme-value">{theme}</span>
      <span data-testid="is-dark">{String(isDark)}</span>
      <button type="button" onClick={() => setTheme("dark")}>
        Force Dark
      </button>
      <button type="button" onClick={() => setTheme("light")}>
        Force Light
      </button>
    </div>
  );
}

describe("player-theme helpers", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = `${PLAYER_THEME_COOKIE_NAME}=; Path=/player; Max-Age=0`;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parses theme values safely with light as default", () => {
    expect(parsePlayerTheme("dark")).toBe("dark");
    expect(parsePlayerTheme("light")).toBe("light");
    expect(parsePlayerTheme(undefined)).toBe("light");
    expect(parsePlayerTheme(null)).toBe("light");
    expect(parsePlayerTheme("invalid")).toBe("light");
  });

  it("serializes the cookie scoped to /player with optional Secure flag", () => {
    expect(serializePlayerThemeCookie("dark", false)).toBe(
      `${PLAYER_THEME_COOKIE_NAME}=dark; Path=/player; Max-Age=31536000; SameSite=Lax`
    );
    expect(serializePlayerThemeCookie("light", true)).toBe(
      `${PLAYER_THEME_COOKIE_NAME}=light; Path=/player; Max-Age=31536000; SameSite=Lax; Secure`
    );
  });

  it("reads and persists theme preference in localStorage and cookie", () => {
    expect(readStoredPlayerTheme()).toBeNull();

    persistPlayerTheme("dark");
    expect(window.localStorage.getItem(PLAYER_THEME_STORAGE_KEY)).toBe("dark");
    expect(readStoredPlayerTheme()).toBe("dark");

    persistPlayerTheme("light");
    expect(window.localStorage.getItem(PLAYER_THEME_STORAGE_KEY)).toBe("light");
    expect(readStoredPlayerTheme()).toBe("light");
  });

  it("ignores unknown localStorage values and handles storage errors gracefully", () => {
    window.localStorage.setItem(PLAYER_THEME_STORAGE_KEY, "sepia");
    expect(readStoredPlayerTheme()).toBeNull();

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Quota / security error");
    });
    expect(readStoredPlayerTheme()).toBeNull();

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Private mode");
    });
    expect(() => persistPlayerTheme("dark")).not.toThrow();
  });
});

describe("PlayerThemeProvider & PlayerThemeToggle", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    delete document.documentElement.dataset.playerTheme;
    document.documentElement.style.colorScheme = "";
  });

  afterEach(() => {
    document.documentElement.classList.remove("dark");
    delete document.documentElement.dataset.playerTheme;
    document.documentElement.style.colorScheme = "";
  });

  it("initializes in light mode by default without applying dark class", () => {
    render(
      <PlayerThemeProvider initialTheme="light">
        <PlayerThemeToggle />
        <ThemeConsumer />
      </PlayerThemeProvider>
    );

    expect(screen.getByTestId("theme-value").textContent).toBe("light");
    expect(screen.getByTestId("is-dark").textContent).toBe("false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.playerTheme).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");

    const toggle = screen.getByRole("button", {
      name: /Activer le thème sombre/i,
    });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
  });

  it("initializes directly in dark mode when initialTheme is dark", () => {
    const { container } = render(
      <PlayerThemeProvider initialTheme="dark">
        <PlayerThemeToggle />
        <ThemeConsumer />
      </PlayerThemeProvider>
    );

    expect(screen.getByTestId("theme-value").textContent).toBe("dark");
    expect(screen.getByTestId("is-dark").textContent).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.playerTheme).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(container.firstElementChild?.classList.contains("dark")).toBe(true);

    const toggle = screen.getByRole("button", {
      name: /Activer le thème clair/i,
    });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });

  it("toggles between light and dark themes and persists the choice", () => {
    render(
      <PlayerThemeProvider initialTheme="light">
        <PlayerThemeToggle />
        <ThemeConsumer />
      </PlayerThemeProvider>
    );

    const toDarkBtn = screen.getByRole("button", {
      name: /Activer le thème sombre/i,
    });
    fireEvent.click(toDarkBtn);

    expect(screen.getByTestId("theme-value").textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.playerTheme).toBe("dark");
    expect(window.localStorage.getItem(PLAYER_THEME_STORAGE_KEY)).toBe("dark");

    const toLightBtn = screen.getByRole("button", {
      name: /Activer le thème clair/i,
    });
    expect(toLightBtn.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toLightBtn);

    expect(screen.getByTestId("theme-value").textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.playerTheme).toBe("light");
    expect(window.localStorage.getItem(PLAYER_THEME_STORAGE_KEY)).toBe("light");
  });

  it("supports explicit setTheme calls", () => {
    render(
      <PlayerThemeProvider initialTheme="light">
        <ThemeConsumer />
      </PlayerThemeProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Force Dark" }));
    expect(screen.getByTestId("theme-value").textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Force Light" }));
    expect(screen.getByTestId("theme-value").textContent).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("cleans up html root dark class and dataset on unmount", () => {
    const { unmount } = render(
      <PlayerThemeProvider initialTheme="dark">
        <PlayerThemeToggle />
      </PlayerThemeProvider>
    );

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.dataset.playerTheme).toBe("dark");

    unmount();

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.playerTheme).toBeUndefined();
    expect(document.documentElement.style.colorScheme).toBe("");
  });

  it("synchronizes theme changes across tabs via storage event", () => {
    render(
      <PlayerThemeProvider initialTheme="light">
        <ThemeConsumer />
      </PlayerThemeProvider>
    );

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "other-key",
          newValue: "dark",
        })
      );
    });
    expect(screen.getByTestId("theme-value").textContent).toBe("light");

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: PLAYER_THEME_STORAGE_KEY,
          newValue: "dark",
        })
      );
    });
    expect(screen.getByTestId("theme-value").textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
