# Windows (portable subset)

This fork runs the core of the harness on Windows (tested target: Live 12.4 on Windows 11).
The upstream harness is macOS-first; everything that needs Apple APIs (`osascript`,
Accessibility, ScreenCaptureKit, `swiftc`, CoreMIDI, Audio Units) stays macOS-only. The parts
needed to drive Live over OSC, load builds, set device parameters, play clips, record audio
and read Live's `Log.txt` work on Windows through `harness/win32.js` + `harness/platform.js`.

## What works on Windows

| Feature | Status |
|---|---|
| AbletonOSC Remote Script (`abletonosc/` + `pythonosc/`) | ✅ Pure Python; install with `harness/install-remote-win32.js` |
| `harness/live.js`, `osc.js`, `compare.js`, `wav.js`, `amxd.js`, `audio.js` | ✅ |
| `harness/device-checks.js` (MIDI devices) | ✅ |
| Audio recording (`recordArrangement`, `arrangementAudioFiles`, `readWav`) | ✅ |
| `harness/log.js` (`maxMessages`, `cli.js max-log`) | ✅ reads `%APPDATA%\Ableton\Live <version>\Preferences\Log.txt` |
| `harness/settings.js` (`recordBitDepth`, `sampleRate`) | ✅ `%APPDATA%\Ableton\Live <version>\Preferences` |
| `harness/add-place.js` (Places / `Library.cfg` editing, Live quit) | ✅ |
| `harness/install-remote-win32.js` | ✅ copies the fork's Remote Script into Live's user Remote Scripts |
| `harness/doctor.js` | ✅ (skips macOS-only checks) |
| `cli.js ping/query/send/reload/notes/song-notes/max-log` | ✅ |
| `cli.js windows/capture/plugin-window/video/video-frame/midi-port` | ❌ macOS-only (Swift/CoreMIDI) |
| `relaunch.js`, `quit.js`, `remote.sh`, AU plug-in checks | ❌ macOS-only (not needed if you keep Live open) |
| `saveSet*`, `openSetAndWait`, `typeInLive`, menu clicks (`macos.js`) | ❌ macOS-only; no save/reopen tests on Windows yet |
| `device-ui.js` (real mouse presses, screenshots), `video.js`, `midi.js` | ❌ macOS-only |

The Remote Script can live next to other control surfaces (e.g. a TCP MCP bridge such as
LivePilot in another slot): AbletonOSC uses UDP `11000`/`11001` on loopback only.

## Setup

1. Quit Live.
2. Install the Remote Script into the user Remote Scripts folder:

   ```powershell
   git clone https://github.com/gyerosaski/ableton-live-test-harness
   cd ableton-live-test-harness
   node harness/install-remote-win32.js
   ```

   This copies `__init__.py`, `manager.py`, `abletonosc/` and `pythonosc/` to
   `%USERPROFILE%\Documents\Ableton\User Library\Remote Scripts\AbletonOSC`.
3. Start Live, open **Settings → Link, Tempo & MIDI**, set one **Control Surface** slot to
   **AbletonOSC**, Input = None, Output = None. Live shows
   `AbletonOSC: Listening for OSC on port 11000`.
4. Check readiness:

   ```powershell
   node harness/doctor.js
   node harness/cli.js ping
   node harness/cli.js max-log
   ```

5. Add the project/device folder that holds the builds to Places (Live quit):

   ```powershell
   node harness/add-place.js D:\repozytoria\m4l-devices\devices\CueSampler
   ```

   (On Windows the folder is added to `Library.cfg` in the newest preferences folder.)

## Notes

- Verified with CueSampler in-Live checks (Live 12.4.17):
  - loading an instrument device auto-arms its MIDI track; disarm it before
    `recordArrangement` (which refuses armed tracks outside `tracks`);
  - Live keeps a recorded take's WAV locked (`EBUSY` on read, even after
    `deleteArrangementClips`) until the recording track is deleted; read takes after
    removing tracks, or expect `recordedSamples`/`readWav` to fail on Windows;
  - `device.parameters` names over OSC are the long names (`Cue Mode`, ...), not short names.
- `plugsync~`'s 6th outlet was measured to send BPM directly on Live 12.4.17 Windows (the Max
  reference says samples per beat); and `throttle` is unavailable in Live's Max runtime
  (`speedlim` works).
- `preferencesFolder()` on Windows is `%APPDATA%\Ableton\Live <version>\Preferences`; the
  active version is the one whose `Log.txt` was written most recently.
- `livePids()`/`liveApp()` use `powershell.exe` (`Get-Process`), so no extra tools are needed.
- `settings.js` parses `Preferences.cfg` unchanged (same binary format on Windows); sample rate
  comes from the `Audio In Out: Sample Rate:` lines in `Log.txt`.
- `run-log.js` normalises Windows separators so run logs still read
  `script: tests/live/<name>.js`.
- Some upstream unit tests in `harness/tests/` assert POSIX paths or call macOS tools
  (`/bin/echo`, `osascript`, `swiftc`, video capture); they are expected to fail/hang on
  Windows. The cross-platform subset passes:

  ```powershell
  node --test harness/tests/compare.test.js harness/tests/device-checks.test.js `
    harness/tests/doctor.test.js harness/tests/example-device.test.js harness/tests/hook.test.js `
    harness/tests/live.test.js harness/tests/log.test.js harness/tests/osc.test.js `
    harness/tests/run-log.test.js harness/tests/settings.test.js harness/tests/wav.test.js
  ```
