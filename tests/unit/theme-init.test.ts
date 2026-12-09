import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { join } from "node:path";
import {
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
  buildThemeCookie,
  isThemePreference,
} from "../../apps/web/src/lib/theme/preference";

const ROOT = join(import.meta.dirname, "..", "..");
const themeInitScript = readFileSync(join(ROOT, "apps/web/public/theme-init.js"), "utf8");

describe("theme initialization", () => {
  it("supports only explicit light and dark preferences", () => {
    assert.equal(isThemePreference("system"), false);
    assert.equal(isThemePreference("light"), true);
    assert.equal(isThemePreference("dark"), true);
  });

  it("builds a theme preference cookie", () => {
    assert.match(buildThemeCookie("dark"), new RegExp(`${THEME_COOKIE_NAME}=dark`));
    assert.match(buildThemeCookie("light"), /SameSite=Lax/);
  });

  it("applies the theme before paint without request-time root cookies", () => {
    const layout = readFileSync(join(ROOT, "apps/web/src/app/layout.tsx"), "utf8");
    assert.match(layout, /id="estatedesk-theme-init" src="\/theme-init.js"/);
    assert.doesNotMatch(layout, /await cookies\(/);
    assert.match(themeInitScript, /localStorage\.getItem/);
    assert.match(themeInitScript, /classList\.add\(resolvedTheme\)/);
    assert.match(themeInitScript, new RegExp(THEME_STORAGE_KEY));
  });
});

it("migrates the old system setting once and persists only light or dark", async () => {
  const { runInNewContext } = await import("node:vm");
  for (const stored of ["system", "dark", "light", null]) {
    let preference = stored;
    const classes = new Set<string>();
    const root = { classList: { remove: (...values: string[]) => values.forEach(value => classes.delete(value)), add: (value: string) => classes.add(value) }, style: { colorScheme: "" }, dataset: {} as Record<string, string> };
    runInNewContext(themeInitScript, { window: { localStorage: { getItem: () => preference, setItem: (_key: string, value: string) => { preference = value; } }, matchMedia: () => ({ matches: true }) }, document: { documentElement: root, cookie: "" } });
    assert.equal(preference, stored === "system" || stored === "dark" ? "dark" : "light");
    assert.equal(root.dataset.theme, preference);
    assert.equal(classes.has(preference!), true);
  }
});
