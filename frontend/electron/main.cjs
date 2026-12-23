
const {
  app,
  BrowserWindow,
  session,
  shell
} = require("electron");

const path = require("path");

const fs = require("fs");
const { spawn } = require("child_process");
const http = require("http");

const isDev = !app.isPackaged;

const DEV_URL = "http://localhost:3000";

let mainWindow = null;
let backendProcess = null;
let frontendProcess = null;

const isDevelopment = !app.isPackaged;

function waitForServer(url, timeout = 60000) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();

    function check() {
      const request = http.get(url, (response) => {
        response.resume();
        resolve();
      });

      request.on("error", () => {
        if (Date.now() - startedAt > timeout) {
          reject(
            new Error(`Server did not start: ${url}`)
          );
          return;
        }

        setTimeout(check, 1000);
      });

      request.setTimeout(2000, () => {
        request.destroy();
      });
    }

    check();
  });
}

function startBackend() {
  if (isDevelopment) {
    return;
  }

  const backendPath = path.join(
    process.resourcesPath,
    "backend",
    "NexusBackend.exe"
  );

  if (!fs.existsSync(backendPath)) {
    throw new Error("NEXUS backend executable not found.");
  }

  backendProcess = spawn(
    backendPath,
    [],
    {
      cwd: path.dirname(backendPath),
      windowsHide: true,
      stdio: "ignore",
    }
  );

  backendProcess.on("error", (error) => {
    console.error("Backend startup error:", error);
  });

  backendProcess.on("exit", (code) => {
    console.log("Backend exited:", code);
  });
}

function startFrontend() {
  if (isDevelopment) {
    return;
  }

  const serverPath = path.join(
    process.resourcesPath,
    "frontend",
    "server.js"
  );

  if (!fs.existsSync(serverPath)) {
    throw new Error("Next.js production server not found.");
  }

  frontendProcess = spawn(
    process.execPath,
    [serverPath],
    {
      cwd: path.dirname(serverPath),
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
        PORT: "3000",
        HOSTNAME: "127.0.0.1",
      },
      windowsHide: true,
      stdio: "ignore",
    }
  );

  frontendProcess.on("error", (error) => {
    console.error("Frontend startup error:", error);
  });
}

function configurePermissions() {
  const defaultSession = session.defaultSession;

  // Grant only microphone access to the application.
  defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback) => {
      const allowedPermissions = ["media"];

      const isOwnWindow =
        mainWindow &&
        !mainWindow.isDestroyed() &&
        webContents === mainWindow.webContents;

      if (
        isOwnWindow &&
        allowedPermissions.includes(permission)
      ) {
        callback(true);
        return;
      }

      callback(false);
    }
  );

  // Permission checks: audio capture only.
  defaultSession.setPermissionCheckHandler(
    (webContents, permission) => {
      const isOwnWindow =
        mainWindow &&
        !mainWindow.isDestroyed() &&
        webContents === mainWindow.webContents;

      return (
        isOwnWindow &&
        permission === "media"
      );
    }
  );
}

function isAllowedAppUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);

    if (isDev) {
      return (
        parsed.protocol === "http:" &&
        parsed.hostname === "localhost" &&
        parsed.port === "3000"
      );
    }

    // Production app will use a local packaged UI.
    return parsed.protocol === "file:";
  } catch {
    return false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: "NEXUS AI",

    backgroundColor: "#070B14",

    show: false,

    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),

      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(
    ({ url }) => {
      try {
        const parsed = new URL(url);

        if (
          parsed.protocol === "https:" ||
          parsed.protocol === "http:"
        ) {
          shell.openExternal(url);
        }
      } catch {
        // Invalid external URLs are ignored.
      }

      return { action: "deny" };
    }
  );

  mainWindow.webContents.on(
    "will-navigate",
    (event, navigationUrl) => {
      if (!isAllowedAppUrl(navigationUrl)) {
        event.preventDefault();
      }
    }
  );

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  if (isDev) {
    mainWindow.loadURL(DEV_URL);

    mainWindow.webContents.openDevTools({
      mode: "detach"
    });
  } else {
    // Production loading will be configured when packaging.
    mainWindow.loadFile(
      path.join(__dirname, "../out/index.html")
    );
  }
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    backgroundColor: "#080b12",
    show: false,

    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const frontendUrl = isDevelopment
    ? "http://localhost:3000"
    : "http://127.0.0.1:3000";

  await waitForServer(frontendUrl);

  await mainWindow.loadURL(frontendUrl);

  mainWindow.show();

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    configurePermissions();

    if (!isDevelopment) {
      startBackend();
      startFrontend();

      await waitForServer("http://127.0.0.1:8000");
    }

    await createMainWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });

  } catch (error) {
    console.error("NEXUS startup failed:", error);
    app.quit();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  if (backendProcess && !backendProcess.killed) {
    backendProcess.kill();
  }

  if (frontendProcess && !frontendProcess.killed) {
    frontendProcess.kill();
  }
});
