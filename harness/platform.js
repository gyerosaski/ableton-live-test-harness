"use strict";

// Platform surface for the cross-platform parts of the harness. On macOS this is macos.js;
// on Windows it is win32.js (paths, running Live detection, temp folder, installed Lives).
// macOS-only modules (device-ui.js, video.js, midi.js, plugin.js, relaunch.js, quit.js)
// keep requiring macos.js directly and are unavailable on Windows (see docs/windows.md).

const isWindows = process.platform === "win32";

const impl = isWindows ? require("./win32.js") : require("./macos.js");
const mac = isWindows ? null : impl;

// Functions the cross-platform client / checks / diagnostics need.
const surface = {
  isWindows,
  HARNESS_TEMP: impl.HARNESS_TEMP,
  livePids: (...args) => impl.livePids(...args),
  liveApp: (...args) => impl.liveApp(...args),
  liveStartTime: (...args) => impl.liveStartTime(...args),
  inHarnessTemp: (...args) => impl.inHarnessTemp(...args),
  tempFolder: (...args) => impl.tempFolder(...args),
  emptyHarnessTemp: (...args) => impl.emptyHarnessTemp(...args),
  saveSet: (...args) => impl.saveSet(...args),
  saveSetAs: (...args) => impl.saveSetAs(...args),
  openSetAndWait: (...args) => impl.openSetAndWait(...args),
};

// installedLives lives in relaunch.js on macOS (it scans /Applications).
surface.installedLives = (...args) => {
  if (isWindows) return impl.installedLives(...args);
  return require("./relaunch.js").installedLives(...args);
};

module.exports = surface;
// `mac` kept for debugging only
module.exports._mac = mac;
