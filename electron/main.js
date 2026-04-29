const { app, BrowserWindow } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");

const ROOT = app.getAppPath();
const HOST = "127.0.0.1";
const START_TIMEOUT_MS = 60000;
const NEXT_CLI = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const NODE_COMMAND = process.env.npm_node_execpath || (process.platform === "win32" ? "node.exe" : "node");

let mainWindow = null;
let nextServerProcess = null;
let appUrl = "";
const gotSingleInstanceLock = app.requestSingleInstanceLock();

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, HOST, () => {
      const address = server.address();
      server.close(() => {
        if (typeof address === "object" && address && typeof address.port === "number") {
          resolve(address.port);
          return;
        }
        reject(new Error("Could not resolve a free port."));
      });
    });
  });
}

function canReachApp(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode >= 200 && response.statusCode < 500);
    });

    request.on("error", () => resolve(false));
    request.setTimeout(1500, () => {
      request.destroy();
      resolve(false);
    });
  });
}

function hasProductionBuild() {
  return fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"));
}

function nextArgs(port) {
  return hasProductionBuild()
    ? [NEXT_CLI, "start", "-H", HOST, "-p", String(port)]
    : [NEXT_CLI, "dev", "--hostname", HOST, "--port", String(port)];
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureNextServer() {
  const port = await findFreePort();
  appUrl = `http://${HOST}:${port}`;

  nextServerProcess = spawn(NODE_COMMAND, nextArgs(port), {
    cwd: ROOT,
    env: process.env,
    shell: false,
    stdio: "ignore",
    windowsHide: true
  });

  nextServerProcess.on("error", (error) => {
    console.error("Failed to start Next server:", error);
  });

  const startedAt = Date.now();
  while (Date.now() - startedAt < START_TIMEOUT_MS) {
    if (await canReachApp(appUrl)) {
      return;
    }
    await wait(600);
  }

  throw new Error("Next app did not start in time.");
}

async function createWindow() {
  await ensureNextServer();

  mainWindow = new BrowserWindow({
    width: 1500,
    height: 920,
    minWidth: 1180,
    minHeight: 760,
    title: "网文提示词装配器",
    backgroundColor: "#f3ede3",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  await mainWindow.loadURL(appUrl);
}

function stopNextServer() {
  if (nextServerProcess && !nextServerProcess.killed) {
    nextServerProcess.kill();
  }
}

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) {
      return;
    }
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.focus();
  });

  app.whenReady().then(createWindow).catch((error) => {
    console.error(error);
    app.quit();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow().catch((error) => {
        console.error(error);
        app.quit();
      });
    }
  });

  app.on("before-quit", stopNextServer);
  app.on("window-all-closed", () => {
    stopNextServer();
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
