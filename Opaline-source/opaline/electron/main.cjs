// Opaline desktop shell: a frameless, transparent window around the built web UI.
const { app, BrowserWindow, ipcMain, protocol, net, screen } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const DIST = path.join(__dirname, "..", "dist");
const INSET = 14; // transparent margin that holds the window's soft shadow

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win;
let restore = null; // bounds before a manual maximize

function createWindow() {
  const work = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1440 + INSET * 2, work.width);
  const height = Math.min(900 + INSET * 2, work.height);
  win = new BrowserWindow({
    width,
    height,
    x: work.x + Math.round((work.width - width) / 2),
    y: work.y + Math.round((work.height - height) / 2),
    minWidth: 1040,
    minHeight: 640,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false, // transparent windows have no resize handles on Windows
    backgroundColor: "#00000000",
    title: "Opaline",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true },
  });
  win.setMenuBarVisibility(false);
  win.loadURL(process.env.OPALINE_DEV_URL || "app://opaline/index.html");
}

const notify = () => win && win.webContents.send("maximized", !!restore);

ipcMain.handle("win:minimize", () => win.minimize());
ipcMain.handle("win:close", () => win.close());
ipcMain.handle("win:isMaximized", () => !!restore);
ipcMain.handle("win:toggleMaximize", () => {
  if (restore) {
    win.setBounds(restore);
    restore = null;
  } else {
    restore = win.getBounds();
    win.setBounds(screen.getDisplayMatching(restore).workArea);
  }
  notify();
});
ipcMain.handle("win:setMaterial", (_e, material) => {
  if (typeof win.setBackgroundMaterial === "function") {
    try { win.setBackgroundMaterial(material === "ambient" ? "none" : material); } catch {}
  }
});

app.whenReady().then(() => {
  protocol.handle("app", (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(DIST, decodeURIComponent(pathname === "/" ? "/index.html" : pathname)));
    if (!file.startsWith(DIST)) return new Response("Forbidden", { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
});

app.on("window-all-closed", () => app.quit());
