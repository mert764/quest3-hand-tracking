# ScaleWalk — WebXR hand navigation

Static WebXR architectural walkthrough for Meta Quest 3 and desktop browsers. The project uses Three.js, Quest's native WebXR hand joints, and MediaPipe Hand Landmarker on desktop. It has no backend and no build step.

## Run it

The page must be served from HTTPS for WebXR and camera access. GitHub Pages provides HTTPS automatically.

1. Push this folder to a GitHub repository.
2. In **Settings → Pages**, publish the `main` branch (repository root), or publish the folder containing `index.html`.
3. Open the published URL in a current Quest 3 Browser or desktop browser.
4. On Quest, allow immersive VR and hand tracking, then select **Enter VR**. In Quest settings, enable hand tracking. No controllers are needed for locomotion.
5. On desktop, select **Start Camera** and grant camera permission. Webcam permission is only requested after that explicit click. Drag in the scene to look around; stop the camera with **Stop camera**.

GitHub Pages project paths are supported: local styles and modules use `./` relative URLs, and all third-party libraries are pinned to fixed CDN versions. The MediaPipe model is fetched from Google's public model storage at first camera start. An internet connection is needed for the CDN libraries and model.

## Gestures

The same `gestures.js` engine receives normalized fingertip distances from both tracking adapters. Distances are divided by a palm-size estimate, so the thresholds adapt to hand size. A pinch engages below `0.34` palm widths and releases above `0.48` (hysteresis).

| Gesture | Action |
| --- | --- |
| Thumb + index pinch | Walk forward in the horizontal head/view direction |
| Thumb + pinky pinch | Turn right |
| Thumb + ring pinch | Turn left |
| No pinch / no tracked hand | Stop |

Turning takes priority over walking. Conflicting left and right turns cancel to idle, and losing the hands clears the intent immediately. Motion is applied using elapsed frame time. Quest reads `wrist`, metacarpal, and fingertip `XRHand` joint poses on each XR frame; desktop reads up to two MediaPipe landmark sets and draws them over the webcam preview.

## Scale and tracking transform

Scene coordinates are virtual metres (`1 scene unit = 1 m`). The reference architectural model is authored at `1:70`, so geometry is converted to a full-size walkthrough with `70` world units per source model unit:

```text
model scale ratio             = 1 / 70
source model → walkthrough    = 1 / (1 / 70) = 70
reference person height       = 1.70 m
reference eye height          = 1.60 m
eye height at miniature scale = 1.60 / 70 ≈ 0.02286 m
```

The `0.02286 m` figure describes an eye point inside a miniature display model. This experience instead converts that model to full-scale walkthrough dimensions, so a person-sized user can move through its rooms. The XR camera and joint poses stay in the WebXR reference space in real metres: head translation is never multiplied by `1/70`, and the tracked eye height is not forced to an artificial value. The desktop preview starts at the 1.60 m reference eye height. This keeps physical head translation/rotation and metre-based locomotion consistent with the full-size converted geometry.

For a model exported with real-world dimensions, load it with `sourceScale: 1` instead. `js/model-loader.js` provides a modular GLB/GLTF loader and defaults to the `1:70` to `1:1` conversion. Paths can be made repository-subpath safe from a module with `new URL('../assets/models/your-model.glb', import.meta.url).href`.

## Files

```text
index.html
css/style.css
js/main.js
js/xr-manager.js
js/hand-tracking.js
js/gestures.js
js/locomotion.js
js/desktop-hands.js
js/model-loader.js
js/scene.js
assets/models/
```

The native WebXR joint adapter is in `hand-tracking.js`; desktop tracking is in `desktop-hands.js`. Both feed the shared `normalizeHand` / gesture engine in `gestures.js`, so there is a single copy of the gesture rules.

## Browser and device notes

- Use the Quest Browser on Quest 3 and a WebXR-capable desktop browser for immersive VR. Immersive VR requires HTTPS.
- `hand-tracking` and `local-floor` are requested as optional session features. The app falls back from `local-floor` to `local` if needed and reports when hand tracking is unavailable.
- If the browser does not grant native hand tracking, confirm hand tracking is enabled in Quest settings and retry the session.
- The desktop webcam path requires permission and a secure context (`https://` or `localhost`). If GPU inference cannot initialize, it retries using the CPU delegate.
- Browser/device testing must be done on the target Quest 3; desktop preview alone cannot verify Quest runtime support.

## Gesture unit tests

The optional unit tests use Node's built-in test runner; they are not part of the deployed page and require no install/build step. Run `node --test` from this folder.
