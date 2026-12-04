<div align="center">
  <img src="./public/favicon.svg" alt="Xevilo Logo" width="72" height="72" />
  <h1>Xevilo</h1>
  <p><strong>Studio-Grade Screen Recorder &amp; Multi-Device Mockup Studio for Chrome (Manifest V3)</strong></p>
  <p>
    Capture any screen, window, tab, or custom cropped region, frame your footage inside realistic device mockups, style the background, mix audio &amp; background music, and export directly to MP4 — 100% locally in your browser.
  </p>
</div>

---

## Features

### Precision Capture Modes
- **Custom Area:** Drag-to-crop overlay on any webpage with live `W × H` dimensions and silent 30fps offscreen capture (no share dialog).
- **Chrome Tab:** One-click silent capture of the active browser tab.
- **App Window:** Capture a specific application window (includes browser chrome/tabs/address bar).
- **Full Screen:** Capture your entire monitor display.
- **Audio Capture:** Optional Microphone and Tab/System Audio toggles (off by default), mixed cleanly via `AudioContext`.

### Multi-Device Mockup Studio
- **Realistic Hardware Frames:**
  - **Mac Studio Display** (anodized stand &amp; thin glass bezel)
  - **MacBook Pro** (space-black chassis, camera notch, aluminum base)
  - **Windows Laptop** (brushed silver-graphite deck &amp; webcam bezel)
  - **iPad Pro** (uniform bezel &amp; Face ID camera)
  - **iPhone 17 Pro Max** (titanium frame, side buttons, Dynamic Island)
  - **Android Flagship** (matte frame, side buttons, centered punch-hole camera)
  - **Frameless** (clean rounded video)
- **Side-by-Side Playback:** Combine up to 3 devices in one frame (e.g., `Mac + iPhone` or `Laptop + iPad` quick presets).
- **Record Mobile / Tablet View:** Launch a true `390×844` mobile or tablet popup window directly from a phone/tablet slot and record responsive mobile layouts edge-to-edge.

### Backgrounds, Styling &amp; Audio
- **Backgrounds:** Curated studio gradients, solid color picker, transparent/minimalist mode, or custom uploaded background image.
- **Canvas Polish:** Adjustable padding, device gap, shadow intensity, and corner radius.
- **Aspect Ratios:** `16:9` (YouTube / Landing Pages), `1:1` (LinkedIn / X), and `9:16` (TikTok / Reels / Shorts).
- **Background Music:** Upload any audio track (`.mp3`, `.wav`, `.m4a`) with an adjustable **Music Volume** slider (`0%–100%`) mixed into the exported video.

### Direct MP4 Export
- **Resolutions:** `720p`, `1080p`, `2K`, and `4K`.
- **Trimming &amp; Mini Player:** Play/Pause, Mute/Unmute, live timecode, scrub bar, and **In / Out** trim controls.
- **100% Local:** Recordings are stored locally in IndexedDB with zero cloud uploads or accounts required.

---

## Tech Stack

- **Framework:** [WXT](https://wxt.dev/) (Manifest V3)
- **UI:** React + TypeScript + Tailwind CSS
- **State:** Zustand
- **Video / Audio:** `chrome.tabCapture`, `chrome.offscreen`, `getDisplayMedia`, `AudioContext`, `WebCodecs` + `mp4-muxer`
- **Testing:** Vitest

---

## Project Structure

```text
Xevilo/
├── public/
│   ├── favicon.svg              # Standalone SVG brand mark
│   └── icon/{16,32,48,128}.png  # Chrome toolbar & store icons
├── src/
│   ├── components/
│   │   ├── DeviceFrame.tsx      # Realistic hardware mockup frames
│   │   ├── ErrorBoundary.tsx    # Studio canvas error boundary
│   │   └── XeviloLogo.tsx       # Inline SVG logo (tone="auto")
│   ├── entrypoints/
│   │   ├── background.ts        # MV3 service worker & capture orchestration
│   │   ├── offscreen/           # Silent tab/region offscreen recorder
│   │   ├── popup/               # Toolbar capture popup
│   │   ├── studio/              # Multi-device mockup studio & exporter
│   │   └── region-selector.content.ts # In-page drag-to-crop overlay
│   ├── lib/
│   │   ├── exporter.ts          # Canvas compositing & MP4 export
│   │   ├── recorder.ts          # Window/Screen capture & audio mixing
│   │   └── storage.ts           # IndexedDB local recording storage
│   ├── store/
│   │   └── studioStore.ts       # Zustand studio state
│   └── styles/
│       └── tokens.css           # Design tokens (Pro Graphite Studio)
└── wxt.config.ts                # WXT & Manifest V3 configuration
```

---

## Development &amp; Build

```bash
# Install dependencies
npm install

# Start WXT dev server
npx wxt

# Run unit tests
npx vitest run src/lib/__tests__/studio.test.ts

# Build production extension (.output/chrome-mv3)
npx wxt build

# Package ZIP for Chrome Web Store (.output/*.zip)
npx wxt zip
```

### Load Unpacked in Chrome
1. Run `npx wxt build`.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select `.output/chrome-mv3`.
