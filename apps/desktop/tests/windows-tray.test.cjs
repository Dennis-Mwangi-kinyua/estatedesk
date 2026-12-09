const { test } = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

test("Windows tray keeps alerts active after the window closes and opens a fresh window from an alert", async () => {
  const loaded = [];
  const enabled = [];
  const splashFiles = [];
  let quit = false;
  let activeWindow;
  let tray;
  let menu;
  let openFromAlert;
  const app = Object.assign(new EventEmitter(), {
    isPackaged: false,
    enableSandbox() {},
    requestSingleInstanceLock: () => true,
    whenReady: () => Promise.resolve(),
    setAppUserModelId() {},
    quit() { quit = true; this.emit("before-quit"); },
  });
  class BrowserWindow {
    constructor() {
      activeWindow = this;
      this.webContents = Object.assign(new EventEmitter(), {
        loadURL: async url => { loaded.push(url); },
        setWindowOpenHandler() {},
        session: { preconnect() {} },
      });
    }
    async loadFile(file) { splashFiles.push(file); }
    setProgressBar() {}
    isDestroyed() { return !!this.closed; }
    isMinimized() { return false; }
    focus() {}
  }
  class Tray extends EventEmitter {
    constructor() { super(); tray = this; }
    setToolTip() {}
    setContextMenu(value) { this.contextMenu = value; }
    destroy() { this.destroyed = true; }
  }
  const dependencies = {
    electron: {
      app, BrowserWindow, Tray, nativeTheme: { shouldUseDarkColors: false }, Notification: { isSupported: () => true },
      session: { fromPartition: () => ({}) },
      Menu: {
        buildFromTemplate: value => value,
        setApplicationMenu: value => { menu = value; },
      },
    },
    "./permissions.cjs": { installPermissions: () => () => {} },
    "./policy.cjs": require("../policy.cjs"),
    "./notifications.cjs": { installDesktopNotifications: ({ openWorkspace }) => {
      openFromAlert = openWorkspace;
      return value => enabled.push(value);
    } },
  };
  runInNewContext(readFileSync(require.resolve("../main.cjs"), "utf8"), {
    __dirname, process: { platform: "win32", env: {}, argv: [] }, URL,
    require: id => dependencies[id] ?? require(id),
  });
  await Promise.resolve();
  const item = menu.find(entry => entry.label === "Help").submenu.find(entry => entry.label === "Keep desktop alerts running");
  item.click({ checked: true });
  activeWindow.closed = true;
  app.emit("window-all-closed");
  assert.equal(quit, false);
  assert.deepEqual(enabled, [true]);
  const link = "https://estatedesk.co.ke/dashboard/org/issues/assigned";
  openFromAlert(link);
  await new Promise(setImmediate);
  assert.equal(splashFiles.length, 2);
  assert.match(splashFiles[1], /loading\.html$/);
  assert.equal(activeWindow.isDestroyed(), false);
  assert.equal(loaded.at(-1), link);
  tray.contextMenu.find(entry => entry.label === "Quit EstateDesk").click();
  assert.equal(quit, true);
  assert.equal(tray.destroyed, true);
  assert.deepEqual(enabled, [true, false]);
});
