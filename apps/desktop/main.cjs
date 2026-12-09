const { app, BrowserWindow, dialog, Menu, Notification, Tray, nativeTheme, session: electronSession, shell } = require("electron");
const path = require("node:path");
const { installPermissions } = require("./permissions.cjs");
const { appOrigin, trustedNavigation, externalUrl, publicRegistration } = require("./policy.cjs");
const { desktopLink } = require("./policy.cjs");

app.enableSandbox();
const origin = appOrigin(app.isPackaged ? undefined : process.env.ESTATEDESK_DESKTOP_URL, app.isPackaged);
let window;
let tray;
let ready = false;
let checkForUpdates = () => {};
let loadWorkspace = () => {};
let pendingUrl = process.argv.map(arg => desktopLink(arg, origin)).find(Boolean);

function showWorkspace(url) {
  if (!window || window.isDestroyed()) {
    if (url) pendingUrl = url;
    if (ready) createWindow();
    return;
  }
  if (window.isMinimized()) window.restore();
  window.focus();
  if (url) loadWorkspace(url);
}

app.on("open-url", (event, url) => {
  event.preventDefault();
  const target = desktopLink(url, origin);
  if (target) showWorkspace(target);
});

async function openSystemStatus() {
  try {
    await shell.openExternal(new URL("/status", appOrigin()).href);
  } catch {
    if (window && !window.isDestroyed()) {
      dialog.showErrorBox("System status", "Open estatedesk.co.ke/status in your browser.");
    }
  }
}

function createWindow() {
  window = new BrowserWindow({
    title: "EstateDesk", width: 1280, height: 850, minWidth: 360, minHeight: 600,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#000000" : "#ffffff",
    webPreferences: {
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      webSecurity: true, webviewTag: false, partition: "persist:estatedesk",
    },
  });
  const activeWindow = window;
  const contents = activeWindow.webContents;
  const startupUrl = pendingUrl ?? `${origin}/login?source=desktop`;
  contents.on("did-start-loading", () => activeWindow.setProgressBar(2, { mode: "indeterminate" }));
  contents.on("did-stop-loading", () => activeWindow.setProgressBar(-1));
  const session = contents.session;
  let externalPrompt = false;
  const openExternal = async value => {
    const url = externalUrl(value);
    if (!url || externalPrompt || window.isDestroyed()) return;
    externalPrompt = true;
    try {
      const result = await dialog.showMessageBox(window, {
        type: "question", title: "Open in your browser?",
        message: `Open ${new URL(url).hostname} in your default browser?`,
        buttons: ["Cancel", "Open browser"], defaultId: 0, cancelId: 0,
      });
      if (result.response === 1) await shell.openExternal(url);
    } catch { /* A missing browser must not crash the workspace. */ }
    finally { externalPrompt = false; }
  };
  const revokePermissions = installPermissions(session, contents, window, origin, dialog);
  let linkedWorkspace = pendingUrl;
  let workspaceRequested = false;
  loadWorkspace = target => {
    workspaceRequested = true;
    linkedWorkspace = target;
    void contents.loadURL(target).catch(() => {});
  };
  contents.on("did-navigate", (_event, url) => {
    if (!trustedNavigation(url, origin)) return;
    const current = new URL(url);
    if (current.pathname === "/login") {
      revokePermissions();
      if (linkedWorkspace) {
        const target = new URL(linkedWorkspace);
        const returnTo = target.pathname + target.search + target.hash;
        if (current.searchParams.get("returnTo") !== returnTo) {
          current.searchParams.set("returnTo", returnTo);
          void contents.loadURL(current.href).catch(() => {});
        }
      }
    }
    linkedWorkspace = undefined;
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (trustedNavigation(url, origin) && !publicRegistration(url, origin)) void contents.loadURL(url).catch(() => {});
    else void openExternal(url);
    return { action: "deny" };
  });
  for (const eventName of ["will-navigate", "will-redirect"]) {
    contents.on(eventName, (event, url) => {
      if (!trustedNavigation(url, origin) || publicRegistration(url, origin)) { event.preventDefault(); void openExternal(url); }
    });
  }
  contents.on("will-attach-webview", event => event.preventDefault());
  contents.on("did-fail-load", async (_event, code, _description, url, mainFrame) => {
    if (!mainFrame || code === -3 || activeWindow.isDestroyed() || !trustedNavigation(url, origin)) return;
    const result = await dialog.showMessageBox(activeWindow, {
      type: "warning", title: "EstateDesk is unavailable",
      message: "Check your internet connection, then try again.", buttons: ["Retry", "Close", "System status"], cancelId: 1,
    });
    if (activeWindow.isDestroyed()) return;
    if (result.response === 0) void contents.loadURL(url).catch(() => {});
    else if (result.response === 2) void openSystemStatus();
    else activeWindow.close();
  });
  pendingUrl = undefined;
  const showStartup = async () => {
    session.preconnect({ url: origin, numSockets: 1 });
    try {
      await activeWindow.loadFile(path.join(__dirname, "loading.html"));
    } catch {
      // The hosted login can still load if the packaged splash is missing.
    }
    if (!activeWindow.isDestroyed() && !workspaceRequested) await contents.loadURL(startupUrl);
  };
  void showStartup().catch(() => {});
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", (_event, args) => {
    showWorkspace(args.map(arg => desktopLink(arg, origin)).find(Boolean));
  });
  app.whenReady().then(() => {
    if (app.isPackaged) app.setAsDefaultProtocolClient("estatedesk");
    const desktopAlerts = process.platform === "win32" && Notification.isSupported();
    const { installDesktopNotifications } = require("./notifications.cjs");
    const setAlerts = installDesktopNotifications({ Notification, origin, session: electronSession.fromPartition("persist:estatedesk"), openWorkspace: showWorkspace });
    if (desktopAlerts) app.setAppUserModelId("ke.co.estatedesk.desktop");
    function setBackgroundAlerts(enabled) {
      if (enabled && !tray) {
        const iconPath = app.isPackaged
          ? path.join(process.resourcesPath, "tray-icon.png")
          : path.join(__dirname, "../web/public/icons/icon-192.png");
        try {
          tray = new Tray(iconPath);
          tray.setToolTip("EstateDesk desktop alerts");
          tray.setContextMenu(Menu.buildFromTemplate([
            { label: "Open EstateDesk", click: () => showWorkspace() },
            { label: "Quit EstateDesk", click: () => app.quit() },
          ]));
          tray.on("double-click", () => showWorkspace());
        } catch {
          tray?.destroy();
          tray = undefined;
          dialog.showErrorBox("Desktop alerts", "The Windows notification area is unavailable.");
          return false;
        }
      } else if (!enabled) {
        tray?.destroy();
        tray = undefined;
      }
      setAlerts(enabled);
      return enabled;
    }
    app.on("before-quit", () => setBackgroundAlerts(false));
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
      { role: "fileMenu" }, { role: "editMenu" },
      { label: "View", submenu: [{ role: "reload" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { role: "togglefullscreen" }] },
      { role: "windowMenu" },
      { label: "Help", submenu: [
        { label: "System status", click: () => { void openSystemStatus(); } },
        { label: "Check for updates", click: () => { void checkForUpdates(); } },
        ...(desktopAlerts ? [{ label: "Keep desktop alerts running", type: "checkbox", click: item => { item.checked = setBackgroundAlerts(item.checked); } }] : []),
      ] },
    ]));
    ready = true;
    createWindow();
    if (app.isPackaged && ["win32", "darwin"].includes(process.platform)) {
      const { autoUpdater } = require("electron-updater");
      const { installUpdates } = require("./updates.cjs");
      checkForUpdates = installUpdates({ app, updater: autoUpdater, dialog, getWindow: () => window });
    }
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on("window-all-closed", () => { if (process.platform !== "darwin" && !tray) app.quit(); });
}
