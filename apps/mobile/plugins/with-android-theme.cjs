const { withDangerousMod } = require("expo/config-plugins");
const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");

module.exports = function withAndroidTheme(config, palette) {
  return withDangerousMod(config, ["android", async (result) => {
    const resources = join(result.modRequest.platformProjectRoot, "app/src/main/res");
    for (const [mode, folder] of [["light", "values"], ["dark", "values-night"]]) {
      const directory = join(resources, folder);
      await mkdir(directory, { recursive: true });
      const colors = Object.entries(palette[mode]).map(([key, color]) => `  <color name="estate_theme_${key}">${color}</color>`);
      await writeFile(join(directory, "estate_theme.xml"), ["<resources>", ...colors, "</resources>", ""].join("\n"));
    }
    return result;
  }]);
};
