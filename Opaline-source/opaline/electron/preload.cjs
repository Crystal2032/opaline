const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("opalineHost", {
  minimize: () => ipcRenderer.invoke("win:minimize"),
  toggleMaximize: () => ipcRenderer.invoke("win:toggleMaximize"),
  close: () => ipcRenderer.invoke("win:close"),
  isMaximized: () => ipcRenderer.invoke("win:isMaximized"),
  setMaterial: (m) => ipcRenderer.invoke("win:setMaterial", m),
  onMaximized: (cb) => {
    const fn = (_e, v) => cb(v);
    ipcRenderer.on("maximized", fn);
    return () => ipcRenderer.removeListener("maximized", fn);
  },
});
