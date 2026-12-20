#!/usr/bin/env node
"use strict";

// Windows: install this fork's AbletonOSC Remote Script into Live's user Remote Scripts
// folder (C:\Users\<you>\Documents\Ableton\User Library\Remote Scripts\AbletonOSC).
// Live must be quit. After running, start Live and choose AbletonOSC as a Control Surface in
// Settings > Link, Tempo & MIDI (Input and Output: None). See docs/windows.md.
//
//   node harness/install-remote-win32.js [--user-dir <Documents\Ableton>] [--remove]

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { livePids } = require("./win32.js");

const REPO = path.join(__dirname, "..");
const ITEMS = ["__init__.py", "manager.py", "abletonosc", "pythonosc"];

function parseArgs(argv) {
  const options = { userDir: path.join(os.homedir(), "Documents", "Ableton"), remove: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--remove") options.remove = true;
    else if (argv[i] === "--user-dir" && argv[i + 1]) options.userDir = argv[++i];
    else throw new Error(`Unknown argument ${argv[i]} (usage: install-remote-win32.js [--user-dir <dir>] [--remove])`);
  }
  return options;
}

function copyFiltered(src, dst) {
  fs.cpSync(src, dst, {
    recursive: true,
    filter: (from) => !/(^|[\\/])(__pycache__|logs)([\\/]|$)/.test(from) && !from.endsWith(".pyc"),
  });
}

async function main(argv) {
  if (process.platform !== "win32") throw new Error("install-remote-win32.js is for Windows");
  const { userDir, remove } = parseArgs(argv);
  const target = path.join(userDir, "User Library", "Remote Scripts", "AbletonOSC");
  if ((await livePids()).length) throw new Error("Live is running: quit Live before installing the Remote Script");
  if (remove) {
    fs.rmSync(target, { recursive: true, force: true });
    console.log(`ok   removed ${target}`);
    return;
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  for (const item of ITEMS) copyFiltered(path.join(REPO, item), path.join(target, item));
  console.log(`ok   installed ${target}`);
  console.log("Next: start Live, open Settings > Link, Tempo & MIDI, choose AbertonOSC in a Control Surface slot (Input/Output None).".replace("AbertonOSC", "AbletonOSC"));
}

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (result) => { if (result) console.log(result); },
    (error) => { console.error(`FAIL ${error.message}`); process.exitCode = 1; },
  );
}

module.exports = { parseArgs, copyFiltered };
