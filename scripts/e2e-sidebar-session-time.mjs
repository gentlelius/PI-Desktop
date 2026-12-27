#!/usr/bin/env node
/** Real Electron renderer regression for relative session age (#3230). */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveElectronBinary } from "./e2e/boot.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "packages/agent-runtime/package.json"));
const { build } = require("esbuild");
const { electronBinary } = resolveElectronBinary(root);
const temp = await mkdtemp(join(tmpdir(), "pi-sidebar-session-time-"));
try {
  await build({
    entryPoints: [join(root, "scripts/e2e/sidebar-session-time.tsx")],
    outfile: join(temp, "renderer.js"), bundle: true, platform: "browser", format: "iife",
    jsx: "automatic", loader: { ".css": "empty", ".png": "dataurl", ".woff2": "file" },
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": '{"DEV":false,"MODE":"production"}' },
    alias: {
      "@pi-desktop/i18n": join(root, "packages/i18n/src/index.ts"),
      react: join(root, "apps/desktop/node_modules/react"),
      "react-dom": join(root, "apps/desktop/node_modules/react-dom"),
    },
    nodePaths: [join(root, "apps/desktop/node_modules")],
  });
  await writeFile(join(temp, "tokens.css"),
    (await readFile(join(root, "apps/desktop/src/styles/tokens.css"), "utf8")).replace(/@theme(?: inline)?/g, ":root"));
  await writeFile(join(temp, "sidebar.css"), await readFile(join(root, "apps/desktop/src/styles/sidebar-threads.css")));
  await writeFile(join(temp, "index.html"), `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="sidebar.css"><style>*{box-sizing:border-box}body{margin:0;background:#151719;color:#ddd;font:14px system-ui}button{background:none;border:0;font:inherit}#root{width:320px;padding:12px}</style><div id="root"></div><script src="renderer.js"></script>`);
  const capture = process.env.PI_SIDEBAR_TIME_CAPTURE ? resolve(process.env.PI_SIDEBAR_TIME_CAPTURE) : null;
  await writeFile(join(temp, "main.cjs"), `
const { app, BrowserWindow } = require("electron");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");
app.setPath("userData", join(__dirname, "profile"));
app.whenReady().then(async () => {
  const window = new BrowserWindow({
    show: false, width: 360, height: 220,
    webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  try {
    await window.loadFile(join(__dirname, "index.html"));
    const zh = await window.webContents.executeJavaScript("sidebarTimeProbe('zh-CN')");
    const capture = ${JSON.stringify(capture)};
    if (capture) {
      window.webContents.invalidate();
      await new Promise(resolve => setTimeout(resolve, 300));
      writeFileSync(capture, (await window.webContents.capturePage()).toPNG());
    }
    const en = await window.webContents.executeJavaScript("sidebarTimeProbe('en')");
    const tick = await window.webContents.executeJavaScript("sidebarTimeProbe('zh-CN', sidebarFixtureNow + 60_000)");
    console.log("SIDEBAR_TIME " + JSON.stringify({ zh, en, tick }));
    app.exit(0);
  } catch (error) { console.error(error); app.exit(1); }
});
`);
  const child = spawn(electronBinary, [join(temp, "main.cjs")], { stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  child.stdout.on("data", data => { output += data; });
  child.stderr.on("data", data => { output += data; });
  const timer = setTimeout(() => child.kill("SIGKILL"), 60_000);
  const code = await new Promise((resolve, reject) => { child.once("error", reject); child.once("close", resolve); }).finally(() => clearTimeout(timer));
  console.log(output);
  assert.equal(code, 0);
  const line = output.split("\n").find(line => line.startsWith("SIDEBAR_TIME "));
  assert.ok(line, "missing sidebar render results");
  const { zh, en, tick } = JSON.parse(line.slice("SIDEBAR_TIME ".length));
  assert.deepEqual(zh.map(row => row.label), ["刚刚", "3分钟前", "4小时前", "2天前"]);
  assert.deepEqual(en.map(row => row.label), ["Just now", "3 minutes ago", "4 hours ago", "2 days ago"]);
  assert.deepEqual(tick.map(row => row.label), ["1分钟前", "4分钟前", "4小时前", "2天前"]);
  for (const row of [...zh, ...en, ...tick]) assert.ok(row.visible && row.withinRow && row.titleVisible, JSON.stringify(row));
  console.log("PASS E2E-UI-sidebar-session-relative-time: Chinese and English labels, clock update, visible rows");
} finally {
  await rm(temp, { recursive: true, force: true });
}
