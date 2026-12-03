export const DOWNLOADS_TITLE = "Download EstateDesk for Windows, Mac, Linux and Mobile";
export const DOWNLOADS_DESCRIPTION =
  "Install the EstateDesk web app on Windows, macOS, Linux, iOS or Android. Find native installers when available and save supported caretaker work offline.";

function publicDownloadUrl(value: string | undefined, matchesPlatform: (url: URL) => boolean) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !url.username && !url.password && matchesPlatform(url) ? url.href : null;
  } catch {
    return null;
  }
}

const releaseTargets: Readonly<Record<string, () => string | null>> = {
  windows: () => publicDownloadUrl(process.env.WINDOWS_DESKTOP_INSTALLER_URL, url => /\.exe$/i.test(url.pathname)),
  macos: () => publicDownloadUrl(process.env.MACOS_DESKTOP_INSTALLER_URL, url => /\.dmg$/i.test(url.pathname)),
  "linux-deb": () => publicDownloadUrl(process.env.LINUX_DESKTOP_DEB_URL, url => /\.deb$/i.test(url.pathname)),
  "linux-appimage": () => publicDownloadUrl(process.env.LINUX_DESKTOP_APPIMAGE_URL, url => /\.appimage$/i.test(url.pathname)),
  ios: () => publicDownloadUrl(process.env.IOS_APP_STORE_URL, url =>
    url.hostname === "apps.apple.com" && /\/app\/(?:[^/]+\/)?id\d+\/?$/.test(url.pathname)),
  android: () => publicDownloadUrl(process.env.ANDROID_GOOGLE_PLAY_URL, url =>
    url.hostname === "play.google.com" && url.pathname === "/store/apps/details" && url.searchParams.get("id") === "ke.co.estatedesk.mobile"),
  "android-apk": () => publicDownloadUrl(process.env.ANDROID_APK_URL, url => /\.apk$/i.test(url.pathname)),
};

function isPublicDownloadTarget(target: string) {
  return Object.hasOwn(releaseTargets, target);
}

function publicDownloadDestination(target: string) {
  return isPublicDownloadTarget(target) ? releaseTargets[target]() : null;
}

export function publicDownloadPath(target: string) {
  return publicDownloadDestination(target) ? `/downloads/${target}` : null;
}

export function publicDownloadResponse(target: string) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  if (!isPublicDownloadTarget(target)) {
    return new Response(null, { status: 404, headers });
  }
  return new Response(null, {
    status: 307,
    headers: { ...headers, Location: publicDownloadDestination(target) ?? "/downloads" },
  });
}
