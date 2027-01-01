# WAVE BENCH

A spatial web instrument for the PICO Space Program, built with WebXR and WebSpatial. Move brass emitters across a vibrating surface. Raise the glass baffles to see how reflected waves shift the pattern. Each of six experiments asks for a crest or a quiet node at every ring.

![Two tuned brass emitters over the wave surface](exports/01_desktop_1440x900.png)

## Start locally

From the repository root, run `python3 serve.py` and open `http://localhost:8080/` in Chrome. On Windows use `py -3 serve.py`. The app needs WebGL 2. All runtime assets ship here, including Three.js 0.188.0 and the WebSpatial SDK 2.0.0. There is no build or package install.

Any static server or GitHub Pages works too.

## PICO OS 6 Browser or PICO Emulator

1. Start the server on the computer. Boot the emulator or connect a headset with USB debugging enabled. Accept the debugging prompt.
2. With Android platform tools on PATH, run `adb devices`. For one authorized device run `adb reverse tcp:8080 tcp:8080`. For several use `adb -s SERIAL reverse tcp:8080 tcp:8080` with the listed serial.
3. In the device browser open `http://localhost:8080/`. Face the desk and press **Enter XR**. Or open the deployed HTTPS site. XR needs HTTPS or localhost.
4. The app tries immersive AR first, then VR if available. AR hides the lab for passthrough. The bench starts 79 cm ahead and 43 cm below the initial viewpoint. Placement is relative to the viewer, without surface detection. If the browser lacks immersive support, continue in the 3D view.

## WebSpatial panels

Install the HTTPS site as a web app on PICO OS 6. When the WebSpatial runtime is present, `src/xr/webSpatialBridge.js` opens a session with `@webspatial/core-sdk` and lifts the control deck and score plaque into translucent panels in front of the window. The deck leans back like a console. **Enter XR** hides both panels until the immersive session ends.

A browser tab has no such runtime, so it keeps the flat page and WebXR. If a panel fails to open, its controls return to the page.

## Play

Drag a cylinder. Tap it to change frequency. The **Emitter** control selects the next cylinder without retuning. Use **Phase** to turn its phase. Drag empty space to orbit and pinch or scroll to zoom. Raise both walls with **Baffles**.

In XR, point either controller and hold the trigger to drag. Tap the trigger to tune. Squeeze over a cylinder for phase or elsewhere for baffles. Aim at the rear panel for all controls. B or Y resets on controllers with the standard XR mapping.

Keys **1** to **6** load experiments. **R** resets the preset and desktop view. **Space** pauses motion. **M** enables sound, initially off. Reduced motion starts paused.

The outer arc shows progress. A full green ring holds its target. Sound adds a chord when all rings lock.

<details>
<summary>Solutions from reset</summary>

| Preset | Action |
|---|---|
| Dual Beat | Tap A once for 1.5×. |
| Standing Corridor | Drag B opposite A to (2, 0). |
| Phase Cancel | Select B and advance phase twice to 180°. |
| Triad Node | Tap C twice for 1×. |
| Baffle Mirror | Raise the baffles. |
| Quiet Center | Move D opposite A to (1.6, 0.94). |

Coordinates start at the tray center. Positive x points right and positive z points forward toward you.

</details>

## Internals and tests

`src/core/waveEngine.js` sums radial waves and first reflections from mirrored sources. Sensors compare cycle-averaged pressure against the direct-path reference. The model omits higher reflections and diffraction. The 48×48 mesh uses cached spatial coefficients. The scene and XR rig share the same ray controls.

Run `node --test` with Node 22.15 or newer. The panel tests use the real SDK and a simulated PICO OS shell, so check depth and tilt on a headset. In a browser, `window.__waveBench.snapshot()` returns a copy of the running state.
