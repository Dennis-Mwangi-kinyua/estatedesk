import { readFile, writeFile } from "node:fs/promises";

const version = process.argv[2];

if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version ?? "")) {
  console.error("Usage: npm run version:set -- 0.2.1");
  process.exit(1);
}

async function updateJson(path, updater) {
  const value = JSON.parse(await readFile(path, "utf8"));
  updater(value);
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

const mobileVersion = version.split("-")[0];

await updateJson("apps/mobile/package.json", (value) => { value.version = mobileVersion; });
await updateJson("package.json", (value) => { value.version = version; });
await updateJson("apps/web/package.json", (value) => { value.version = version; });
await updateJson("apps/desktop/package.json", (value) => { value.version = version; });
await updateJson("package-lock.json", (value) => {
  value.version = version;
  value.packages[""].version = version;
  value.packages["apps/web"].version = version;
  value.packages["apps/desktop"].version = version;
  value.packages["apps/mobile"].version = mobileVersion;
});

const serviceWorkerPath = "apps/web/public/sw.js";
const serviceWorker = await readFile(serviceWorkerPath, "utf8");
const cacheVersionPattern = /^const CACHE_VERSION = "estatedesk-pwa-v[^"]+";/m;
const updatedServiceWorker = serviceWorker.replace(
  cacheVersionPattern,
  `const CACHE_VERSION = "estatedesk-pwa-v${version}";`,
);

if (!cacheVersionPattern.test(serviceWorker)) {
  console.error("Could not update the service-worker cache version.");
  process.exit(1);
}

await writeFile(serviceWorkerPath, updatedServiceWorker);
console.log(`EstateDesk release version set to ${version}.`);
