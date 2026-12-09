export const THEME_STORAGE_KEY = "theme";
export const THEME_COOKIE_NAME = "estatedesk-theme";
export const THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type ThemePreference = "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export function isThemePreference(
  value: string | null | undefined,
): value is ThemePreference {
  return value === "light" || value === "dark";
}

export function buildThemeCookie(theme: ThemePreference) {
  return `${THEME_COOKIE_NAME}=${theme}; path=/; max-age=${THEME_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}
