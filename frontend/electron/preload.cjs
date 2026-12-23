
const {
  contextBridge
} = require("electron");

contextBridge.exposeInMainWorld(
  "nexusDesktop",
  {
    isDesktop: true,

    platform: process.platform,

    version: "1.0.0"
  }
);
