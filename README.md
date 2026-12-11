# CodePal Desktop

A 2D pixel-art desktop pet built with **Electron + TypeScript** that walks along the bottom of your desktop (just above the macOS Dock) and reacts live to your **VS Code** coding activity over a local WebSocket bridge.

---

## Project Structure

```text
codepal-desktop/
├── README.md
├── app/                              # Electron + TypeScript desktop pet app
│   ├── package.json
│   ├── tsconfig.json                 # Main + preload + shared TS config (CJS)
│   ├── tsconfig.renderer.json        # Renderer TS typecheck config
│   ├── assets/
│   │   ├── sprites.png               # 192x224 (32x32 frames, 6 cols x 7 rows)
│   │   ├── trayTemplate.png          # 18x18 macOS monochrome menu bar icon
│   │   ├── trayTemplate@2x.png       # 36x36 Retina macOS menu bar icon
│   │   └── icon.png                  # 512x512 app icon for electron-builder
│   └── src/
│       ├── shared/
│       │   ├── types.ts              # Shared types, settings, IPC channel names
│       │   └── constants.ts          # Sprite rows, animation FPS, speeds, messages
│       ├── main/
│       │   ├── index.ts              # App lifecycle, dock.hide(), single-instance lock
│       │   ├── window.ts             # Transparent overlay BrowserWindow + click-through
│       │   ├── tray.ts               # Menu bar tray menu & icons
│       │   ├── store.ts              # electron-store persisted settings
│       │   ├── ws-server.ts          # Local WebSocket server on 127.0.0.1:37421
│       │   └── ipc.ts                # IPC handlers between main & renderer
│       ├── preload/
│       │   └── index.ts              # Secure contextBridge API (window.codepal)
│       └── renderer/
│           ├── global.d.ts           # Window.codepal ambient declaration
│           ├── index.html            # Fullscreen transparent canvas + speech bubble
│           ├── styles.css            # Pixelated canvas + retro speech bubble styling
│           ├── main.ts               # rAF loop, hover click-through toggle, click/drag
│           ├── sprite-renderer.ts    # Pixel-art canvas drawer (4x default, flip, shadow)
│           ├── state-machine.ts      # Formal state machine with transition rules
│           ├── physics.ts            # Dock-aligned walking, gravity, drag & drop
│           ├── behavior.ts           # Random idle AI, auto-sleep, VS Code event handling
│           └── speech-bubble.ts      # Clamped speech bubble controller
└── vscode-extension/                 # Companion VS Code bridge extension
    ├── package.json
    ├── tsconfig.json
    ├── .vscodeignore
    ├── .vscode/
    │   ├── launch.json               # Press F5 to run Extension Development Host
    │   └── tasks.json
    └── src/
        ├── extension.ts              # Typing, diagnostics, save, tasks, 60s idle hooks
        └── ws-client.ts              # Auto-reconnecting WS client (127.0.0.1:37421)
```

### Sprite Sheet Layout (`app/assets/sprites.png`)
- **Frame size**: `32 × 32` px (`6` frames per row, `7` rows = `192 × 224` px)
- **Scale**: `4×` default (`128 × 128` px on screen), crisp `image-rendering: pixelated`
- **Row order**:
  0. `idle`
  1. `walk`
  2. `typing` (also used slowly for `sit`)
  3. `sleep`
  4. `celebrate` (also used for `jump`, `drag`, `fall`)
  5. `confused`
  6. `coffee`

---

## Running in Development

### 1. Start the Electron Desktop Pet

```bash
cd codepal-desktop/app
npm install
npm run dev
```

Useful dev scripts:
- `npm run dev` — compiles main/preload (`tsc`) + bundles renderer (`esbuild`) and launches Electron
- `npm run dev:debug` — launches Electron with detached DevTools open
- `npm run typecheck` — runs strict TypeScript checks across main, preload, shared, and renderer
- `npm run watch:main` / `npm run watch:renderer` — watch builds during active iteration

### 2. Run or Install the VS Code Extension

**Option A — Quick dev test (F5):**
```bash
cd codepal-desktop/vscode-extension
npm install
npm run build
```
Open `codepal-desktop/vscode-extension` in VS Code and press **F5** to launch an Extension Development Host window. The status bar will show `CodePal` when connected to `ws://127.0.0.1:37421`.

**Option B — Package & install permanently into VS Code (`.vsix`):**
```bash
cd codepal-desktop/vscode-extension
npm install
npm run build
npx @vscode/vsce package
code --install-extension codepal-vscode-bridge-1.0.0.vsix
```

### VS Code Events Mapped to Pet States
| VS Code Activity | Event Sent | Pet Reaction |
|---|---|---|
| Typing in an editor | `typing` | Switches to typing at laptop (`typing`) |
| Diagnostics errors appear | `confused` | Shows `?` confused animation + brief message |
| Clean file save (0 errors) or task/test exits `0` | `celebrate` | Jumps + sparkles (`celebrate`) + message |
| Editor idle for 60s (configurable) | `sleep` | Lies down and sleeps (`sleep`) |
| Cursor / editor resumes | `active` | Wakes up back to `idle` |

---

## Packaging for macOS (`.dmg`)

```bash
cd codepal-desktop/app
npm install
npm run dist:mac
```

This runs `electron-builder --mac dmg` and outputs universal/arch `.dmg` installers into `codepal-desktop/app/release/`:
- Sets `LSUIElement: true` in `Info.plist` so the Dock icon never flashes on launch.
- Unpacks `assets/trayTemplate*.png` outside `app.asar` so macOS `NSImage` reliably resolves both `@1x` and `@2x` Retina template tray icons.
- Cross-platform targets are also configured: `npm run dist:win` (NSIS) and `npm run dist:linux` (AppImage).

---

## macOS Permissions & Transparent Window Notes

### 1. Permissions Required
- **No Accessibility or Screen Recording permissions are needed.** Click-through (`setIgnoreMouseEvents(true, { forward: true })`) and cursor position polling (`screen.getCursorScreenPoint()`) use standard Cocoa windowing APIs that do not prompt for Screen Recording or Accessibility access.
- **Launch at Login**: On macOS Ventura (13) and newer, enabling **Launch at Login** registers the app under **System Settings → General → Login Items**. This only takes full effect on a packaged `.app` bundle (not `electron .` in dev mode).
- **Local Network / Firewall**: The WebSocket bridge binds strictly to loopback (`127.0.0.1:37421`), so it does not trigger macOS incoming firewall prompts or expose any network port externally.
- **Gatekeeper (unsigned local builds)**: If you build a `.dmg` locally without an Apple Developer ID certificate & notarization, macOS may flag the app on first launch. Right-click `CodePal Desktop.app` → **Open**, or run:
  ```bash
  xattr -cr "/Applications/CodePal Desktop.app"
  ```

### 2. Known Issues & Quirks with Transparent Fullscreen Overlay Windows
- **Fullscreen Spaces & Dock hiding order**: `app.dock.hide()` (and `LSUIElement: true` in `Info.plist`) **must** be active for `win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })` to float cleanly over macOS fullscreen apps without triggering a Space switch when clicked.
- **`focusable: false` trade-off**: Setting `focusable: false` prevents clicking/dragging the pet from stealing keyboard focus from VS Code or pulling you out of a fullscreen app. As a consequence, the pet window intentionally does not receive keyboard shortcuts directly (global actions live in the menu bar Tray).
- **Multi-monitor setups**: The overlay currently covers `screen.getPrimaryDisplay()`. Moving the pet across secondary displays would require creating a virtual bounding window or per-display windows; display resize/Dock auto-hide changes on the primary display are synced dynamically via `display-metrics-changed`.
- **Dock auto-hide**: `screen.getPrimaryDisplay().workArea` automatically accounts for a visible Dock. If macOS Dock auto-hide is enabled, `workArea.height` expands to the bottom edge so the pet walks along the very bottom of the screen.
- **Linux / Wayland caveat**: `setIgnoreMouseEvents(true, { forward: true })` is supported on macOS and Windows, but **not** on Linux (X11/Wayland). On Linux, global cursor polling (`screen.getCursorScreenPoint()`) is already wired in `window.ts` and `main.ts` to keep hover detection and wake-on-mouse-move functional, and `enable-transparent-visuals` is enabled automatically on Linux (requires a compositor).
- **Retina / HiDPI scaling**: Canvas internal dimensions are multiplied by `window.devicePixelRatio` while keeping `ctx.imageSmoothingEnabled = false` and CSS `image-rendering: pixelated` so `32×32` sprites stay razor-sharp on Retina displays.
# CodePal-
