# Vox Teleprompter

A fast, distraction-free, voice-activated browser teleprompter inspired by **Teleprompter Mirror** and **CuePrompter** — built for **Desktop (Windows / macOS)** and **Mobile (iOS / Android)**, including beam-splitter mirror rigs.

## Features

- **Copy & Paste Script Editor**: Paste, edit, or import (`.txt` / `.md`) scripts with live word count, estimated reading time, and automatic local saving (`localStorage`).
- **Voice-Activated Scrolling**:
  - Follows your voice in real time using the browser's Web Speech API.
  - Smoothly turns unread **grey** words into bright **white** as you speak.
  - Sliding-window fuzzy word matching tolerates skipped words, filler words, and minor mishearings.
  - Click or tap any word to jump the cursor there for instant retakes.
  - Language dropdown with **Auto (detect from script)** plus manual language overrides.
- **Auto-Scroll Mode**: Smooth 60fps scrolling with adjustable speed and optional 3-2-1 countdown.
- **Mirroring**: Independent **Horizontal** and **Vertical** flip toggles for beam-splitter glass teleprompters.
- **Typography & Layout**: Adjustable font style, font size, line height, percentage-based left/right margins, eyeline guide, and color themes.
- **Desktop & Mobile Ready**: Compact auto-hiding HUD, slide-over settings drawer, Screen Wake Lock, keyboard/clicker shortcuts (`Space`, arrows, `V`, `M`, `F`, `R`), and Add to Home Screen manifest.

## Local Development

```bash
npm install
npm run dev
```

## Tests & Build

```bash
npm test
npm run build
```
