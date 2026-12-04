const PRODUCTION_ORIGIN = "https://estatedesk.co.ke";

function appOrigin(value = PRODUCTION_ORIGIN, packaged = true) {
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
      (packaged ? url.origin !== PRODUCTION_ORIGIN : url.protocol !== "https:" && !(local && url.protocol === "http:"))) {
    throw new Error("Use the production origin, or a development HTTPS/localhost origin.");
  }
  return url.origin;
}

function trustedNavigation(value, origin) {
  try {
    const url = new URL(value);
    return url.origin === origin && !url.username && !url.password;
  } catch { return false; }
}

function externalUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function publicRegistration(value, origin) {
  if (!trustedNavigation(value, origin)) return false;
  const path = new URL(value).pathname.replace(/\/$/, "");
  return path === "/register" || path === "/service-providers/register";
}

function workspaceUrl(value, origin) {
  if (typeof value !== "string" || value.length > 2048 || /[\\\u0000-\u0020]|%2f|%5c/i.test(value)) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  const url = new URL(value, origin);
  return /^\/(dashboard|platform)(?:\/|$)/.test(url.pathname) ? url.href : null;
}

function desktopLink(value, origin) {
  const prefix = "estatedesk://open/";
  return typeof value === "string" && value.startsWith(prefix)
    ? workspaceUrl(value.slice(prefix.length - 1), origin)
    : null;
}

module.exports = { appOrigin, trustedNavigation, externalUrl, publicRegistration, workspaceUrl, desktopLink };
