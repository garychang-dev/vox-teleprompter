# Vox Teleprompter

A fast, distraction-free, **voice-activated browser teleprompter** inspired by *Teleprompter Mirror* and *CuePrompter*. Built for **Desktop (Windows / macOS)** and **Mobile (iOS / Android)** — including physical beam-splitter mirror rigs — with zero backend required.

**Live App:** https://garychang-dev.github.io/vox-teleprompter/

---

## Features

- **Script Editor & Local Library**
  - Paste, write, or import `.txt` / `.md` scripts directly in the browser.
  - Live word count and estimated reading time (~140 WPM).
  - Save, switch, rename, and delete multiple scripts locally (`localStorage` — your scripts never leave your device).
  - Visual stage cues: wrap notes like `[PAUSE]` or `[SMILE]` in brackets to highlight them visually while voice tracking skips them automatically.

- **Voice-Activated Scrolling**
  - Follows your voice in real time using the browser's Web Speech API.
  - **Word-by-word progress highlighting**: unread words appear in **grey** and smoothly turn **bright white** as you speak them.
  - **Sliding-window fuzzy matching**: tolerates skipped words, filler words ("um", "uh"), and minor speech-recognition hiccups without losing your place.
  - **Click or tap any word** to jump the reading cursor straight to that word for instant retakes.
  - **Auto-detect spoken language** directly from your pasted script, or pick a specific language from the dropdown (supports Latin and CJK scripts via `Intl.Segmenter`).

- **Fixed-Speed Auto-Scroll**
  - Smooth 60fps scrolling with adjustable speed (`10–260 px/s`) and an optional 3-2-1 countdown timer.

- **Mirroring for Beam-Splitter Rigs**
  - Independent **Horizontal** and **Vertical** flip toggles — only the script flips, while the controls and Settings drawer stay right-side up.

- **Typography, Margins & Themes**
  - Font style (`Sans`, `Serif`, `Mono`, `Rounded`), font size (`20–120px`), and line height (`1.1x–2.2x`).
  - Percentage-based **Left & Right Margins** (`2%–40%` per side) to keep text narrow and minimize eye movement on camera.
  - Adjustable **Eyeline Guide** marker to align your gaze with the camera lens.
  - Color themes: **Dark**, **Pure Black (High Contrast)**, and **Light**.

- **Desktop & Mobile Friendly**
  - Compact, auto-hiding floating HUD (hover on desktop, tap on mobile) and slide-over Settings drawer.
  - Screen Wake Lock keeps your phone or tablet screen awake while prompting.
  - Includes a Web App Manifest so iPhone/Android users can **Add to Home Screen** for a fullscreen app experience.

---

## How to Use

1. **Add your script**: Paste your text into the editor (or click **Import** to load a `.txt` / `.md` file).
2. **Choose your mode**: Select **Voice** (voice-activated scrolling) or **Auto** (fixed-speed scrolling), and optionally toggle **Mirror H / Mirror V** or pick a **Language** (`Auto` detects the language from your script automatically).
3. **Click _Start Prompter_**:
   - In **Voice** mode, click **Start Voice** (or press `Space`), allow microphone access when prompted, and start reading naturally.
   - In **Auto** mode, click **Play** (or press `Space`) and use `↑` / `↓` to fine-tune scrolling speed on the fly.
4. **Retakes & adjustments**:
   - Click or tap **any word** on screen to jump back and re-read from that spot.
   - Click the **Settings (gear)** icon to adjust font size, margins, line height, eyeline position, mirroring, or theme.

### Keyboard Shortcuts (and Clicker / Foot Pedal Support)

| Key | Action |
| :--- | :--- |
| `Space` | Play / Pause (Auto) or Start / Stop Mic (Voice) |
| `↑` / `↓` | Increase / decrease auto-scroll speed |
| `←` / `→` | Jump backward / forward 5 words (Voice) or nudge scroll (Auto) |
| `V` | Switch between Voice and Auto-Scroll mode |
| `M` | Toggle Horizontal Mirror |
| `F` | Toggle Fullscreen |
| `R` | Reset script to top |
| `Esc` | Close Settings / exit Fullscreen / return to Editor |

---

## Browser Compatibility

- **Voice-Activated Scrolling**: Supported in **Chrome**, **Edge**, and **Safari** (desktop & mobile). Requires HTTPS (automatically provided on GitHub Pages) or `localhost`.
- **Auto-Scroll & Mirroring**: Works in all modern browsers, including **Firefox**.

---

## Tech Stack

- **Vite + React 19 + TypeScript + Tailwind CSS v4**
- **Web Speech API** + custom sliding-window fuzzy matcher
- **`franc-min`** (client-side script language detection) + **`Intl.Segmenter`**
- **Vitest** for unit testing & **GitHub Actions** for automated GitHub Pages deployment

---

## Local Development

```bash
npm install
npm run dev
```

### Tests & Production Build

```bash
npm test
npm run build
```
