const { app, BrowserWindow, dialog, Menu, Notification, Tray, session: electronSession, shell } = require("electron");
const path = require("node:path");
const { installPermissions } = require("./permissions.cjs");
const { appOrigin, trustedNavigation, externalUrl, desktopLink, workspaceUrl } = require("./policy.cjs");

app.enableSandbox();
const origin = appOrigin(app.isPackaged ? undefined : process.env.ESTATEDESK_DESKTOP_URL, app.isPackaged);
let window;
let tray;
let ready = false;
let checkForUpdates = () => {};
let loadWorkspace = () => {};
let retryWorkspace = () => {};
let resetAlertsSession = () => {};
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
    backgroundColor: "#f3f6f3",
    webPreferences: {
      nodeIntegration: false, contextIsolation: true, sandbox: true,
      webSecurity: true, webviewTag: false, partition: "persist:estatedesk",
    },
  });
  const contents = window.webContents;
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
  const offlinePage = path.join(__dirname, "offline.html");
  let retryTimer;
  let retryTarget;
  let probing = false;
  let linkedWorkspace = pendingUrl;
  function stopRetry() {
    clearInterval(retryTimer);
    retryTimer = undefined;
    retryTarget = undefined;
  }
  retryWorkspace = () => {
    if (retryTarget && !contents.isDestroyed()) loadWorkspace(retryTarget);
  };
  async function reconnect() {
    if (probing || !retryTarget || contents.isDestroyed()) return;
    probing = true;
    const target = retryTarget;
    try {
      const response = await session.fetch(`${origin}/offline-shell.html`, {
        cache: "no-store", redirect: "error", credentials: "omit",
        signal: AbortSignal.timeout(5000),
      });
      await response.body?.cancel();
      if (response.ok && retryTarget === target) retryWorkspace();
    } catch {
      // Keep the offline screen until the configured EstateDesk origin responds.
    } finally {
      probing = false;
    }
  }
  contents.once("destroyed", stopRetry);
  loadWorkspace = target => {
    stopRetry();
    linkedWorkspace = target;
    void contents.loadURL(target).catch(() => {});
  };
  contents.on("did-navigate", (_event, url) => {
    if (!trustedNavigation(url, origin)) return;
    const current = new URL(url);
    if (current.pathname === "/login") {
      revokePermissions();
      resetAlertsSession();
      const loginUrl = current.href;
      current.searchParams.set("source", "desktop");
      if (linkedWorkspace) {
        const target = new URL(linkedWorkspace);
        const returnTo = target.pathname + target.search + target.hash;
        if (workspaceUrl(returnTo, origin)) current.searchParams.set("returnTo", returnTo);
      }
      if (current.href !== loginUrl) void contents.loadURL(current.href).catch(() => {});
    }
    linkedWorkspace = undefined;
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (trustedNavigation(url, origin)) void contents.loadURL(url).catch(() => {});
    else void openExternal(url);
    return { action: "deny" };
  });
  for (const eventName of ["will-navigate", "will-redirect"]) {
    contents.on(eventName, (event, url) => {
      if (!trustedNavigation(url, origin)) { event.preventDefault(); void openExternal(url); }
    });
  }
  contents.on("will-attach-webview", event => event.preventDefault());
  contents.on("did-fail-load", (_event, code, _description, url, mainFrame) => {
    if (!mainFrame || code === -3 || contents.isDestroyed() || !trustedNavigation(url, origin)) return;
    retryTarget = linkedWorkspace ?? url;
    if (retryTimer) return;
    void contents.loadFile(offlinePage).catch(() => {});
    retryTimer = setInterval(() => { void reconnect(); }, 5000);
  });
  pendingUrl = undefined;
  void contents.loadURL(linkedWorkspace ?? `${origin}/register?source=desktop`).catch(() => {});
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", (_event, args) => {
    showWorkspace(args.map(arg => desktopLink(arg, origin)).find(Boolean));
  });
  app.whenReady().then(() => {
    if (app.isPackaged) app.setAsDefaultProtocolClient("estatedesk");
    const windows = process.platform === "win32";
    const desktopAlerts = Notification.isSupported();
    const { installDesktopNotifications } = require("./notifications.cjs");
    const setAlerts = installDesktopNotifications({ Notification, origin, session: electronSession.fromPartition("persist:estatedesk"), openWorkspace: showWorkspace });
    if (windows && desktopAlerts) app.setAppUserModelId("ke.co.estatedesk.desktop");
    let alertsEnabled = false;
    resetAlertsSession = () => { if (alertsEnabled) setAlerts(true); };
    function setDesktopAlerts(enabled) {
      if (enabled && windows && !tray) {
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
      alertsEnabled = enabled;
      setAlerts(enabled);
      return enabled;
    }
    app.on("before-quit", () => setDesktopAlerts(false));
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
      { role: "fileMenu" }, { role: "editMenu" },
      { label: "View", submenu: [{ role: "reload" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { role: "togglefullscreen" }] },
      { role: "windowMenu" },
      { label: "Help", submenu: [
        { label: "Reconnect to EstateDesk", click: () => retryWorkspace() },
        { label: "System status", click: () => { void openSystemStatus(); } },
        ...(process.platform === "linux"
          ? [{ label: "Download updates", click: () => showWorkspace(new URL("/downloads", origin).href) }]
          : [{ label: "Check for updates", click: () => { void checkForUpdates(); } }]),
        ...(desktopAlerts ? [{ label: windows ? "Keep desktop alerts running" : "Enable desktop alerts", type: "checkbox", click: item => { item.checked = setDesktopAlerts(item.checked); } }] : []),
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
