export const DOWNLOADS_TITLE = "Download EstateDesk for Windows, Mac, Linux and Mobile";
export const DOWNLOADS_DESCRIPTION =
  "Get EstateDesk for Windows, macOS, Linux or mobile. Install the property management app and save caretaker meter readings and maintenance reports offline.";

export function publicDownloadUrl(value: string | undefined, matchesPlatform: (url: URL) => boolean) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !url.username && !url.password && matchesPlatform(url) ? url.href : null;
  } catch {
    return null;
  }
}

export function windowsInstallerUrl() {
  return publicDownloadUrl(process.env.WINDOWS_DESKTOP_INSTALLER_URL, url => /\.exe$/i.test(url.pathname));
}
