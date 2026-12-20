"use strict";

// Windows implementations of the small platform surface the cross-platform harness needs:
// where Live keeps its preferences and Log.txt, whether Live is running, where it is
// installed, and the harness temp folder. GUI automation, Swift helpers, CoreMIDI, save /
// reopen and relaunch helpers remain macOS-only (macos.js); see docs/windows.md.

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const tools = require("./tools.js");

class WinError extends Error {}

const POWERSHELL_PREFIX = "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ";

async function powershell(script) {
  try {
    return await tools.run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", POWERSHELL_PREFIX + script]);
  } catch (error) {
    throw new WinError(error.message);
  }
}

const HARNESS_TEMP = path.join(os.tmpdir(), "ableton-harness");

// Whether `file` is inside `root` (HARNESS_TEMP); case-insensitive on Windows.
function inHarnessTemp(file, root = HARNESS_TEMP) {
  try {
    const inner = fs.realpathSync(file).toLowerCase();
    const outer = fs.realpathSync(root).toLowerCase();
    return inner.startsWith(outer + path.sep);
  } catch {
    return false;
  }
}

function tempFolder(prefix) {
  fs.mkdirSync(HARNESS_TEMP, { recursive: true });
  return fs.mkdtempSync(path.join(HARNESS_TEMP, prefix));
}

function emptyHarnessTemp(say, root = HARNESS_TEMP) {
  const old = fs.existsSync(root) ? fs.readdirSync(root) : [];
  for (const name of old) fs.rmSync(path.join(root, name), { recursive: true, force: true });
  if (old.length) say(`info deleted ${old.length} items in ${root}`);
}

function abletonRoot() {
  return path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Ableton");
}

// Live's per-version preferences folders: %APPDATA%\Ableton\Live <version>\Preferences
function preferenceFolders() {
  const root = abletonRoot();
  let names;
  try {
    names = fs.readdirSync(root);
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    const m = /^Live (.+)$/.exec(name);
    if (!m) continue;
    const prefs = path.join(root, name, "Preferences");
    if (!fs.existsSync(prefs)) continue;
    const log = path.join(prefs, "Log.txt");
    let mtime = 0;
    try {
      mtime = fs.statSync(log).mtimeMs;
    } catch {
      try { mtime = fs.statSync(prefs).mtimeMs; } catch {}
    }
    out.push({ app: name, version: m[1], folder: prefs, log, mtime });
  }
  return out.sort((a, b) => b.mtime - a.mtime);
}

// The preferences folder of the Live in use: the one whose Log.txt was written last
// (i.e. the running Live, or the last one run). `app` is ignored on Windows because Live's
// preferences folder is named by version, not by the installed app.
async function preferencesFolder(app) {
  const folders = preferenceFolders();
  if (!folders.length) {
    throw new WinError(`No Live preferences folder found under ${abletonRoot()}: start Live once first`);
  }
  return folders[0].folder;
}

async function liveVersion(app) {
  const folders = preferenceFolders();
  if (!folders.length) throw new WinError(`No Live preferences folder found under ${abletonRoot()}`);
  return folders[0].version;
}

// Live installations under %ProgramData%\Ableton\Live <edition>\Program.
function installedLives(folder = path.join(process.env.ProgramData || "C:\\ProgramData", "Ableton")) {
  let names;
  try {
    names = fs.readdirSync(folder);
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (!/^Live\b/i.test(name)) continue;
    const program = path.join(folder, name, "Program");
    let files;
    try { files = fs.readdirSync(program); } catch { continue; }
    for (const file of files) {
      if (/^Ableton Live .*\.exe$/i.test(file)) out.push(path.join(program, file));
    }
  }
  return out.sort();
}

async function livePids() {
  const out = await powershell(
    "Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -like 'Ableton Live*' } | ForEach-Object { $_.Id }"
  );
  return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map(Number).filter(Number.isFinite);
}

async function liveApp() {
  try {
    const out = await powershell(
    "$p = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -like 'Ableton Live*' } | Select-Object -First 1; if ($p) { try { $p.Path } catch {} }"
    );
    const found = out.trim();
    if (found) return found;
  } catch {
    // fall through to installed lives
  }
  return installedLives()[0] || "Ableton Live";
}

// Start time of a process in ms since the epoch, or null if it can't be read.
async function liveStartTime(pid) {
  try {
    const out = await powershell(
      `$p = Get-Process -Id ${Number(pid)} -ErrorAction Stop; [DateTimeOffset]::new($p.StartTime).ToUnixTimeMilliseconds()`
    );
    const n = Number(out.trim());
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

// macOS-only features: fail clearly rather than trying to run osascript / swiftc.
function unsupported(name) {
  return async () => {
    throw new WinError(`${name} is not supported on Windows in this harness port (it uses macOS-only APIs; see docs/windows.md)`);
  };
}

module.exports = {
  WinError,
  HARNESS_TEMP,
  abletonRoot,
  preferenceFolders,
  preferencesFolder,
  liveVersion,
  installedLives,
  livePids,
  liveApp,
  liveStartTime,
  inHarnessTemp,
  tempFolder,
  emptyHarnessTemp,
  // macOS-only names from macos.js, stubbed so accidental calls say why:
  saveSet: unsupported("saveSet"),
  saveSetAs: unsupported("saveSetAs"),
  openSetAndWait: unsupported("openSetAndWait"),
  openSet: unsupported("openSet"),
  openInBackground: unsupported("openInBackground"),
  typeInLive: unsupported("typeInLive"),
  clickMenu: unsupported("clickMenu"),
  undoName: unsupported("undoName"),
  setKeyMapMode: unsupported("setKeyMapMode"),
  setMidiMapMode: unsupported("setMidiMapMode"),
  activate: unsupported("activate"),
  wakeDisplay: unsupported("wakeDisplay"),
};
