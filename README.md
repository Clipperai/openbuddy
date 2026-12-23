# Hi, this is OpenBuddy.

OpenBuddy is an open-source AI teacher that lives as a buddy next to your cursor. It can see your screen, answer your questions about it, and point at things — like having a real teacher sitting next to you.

Press a hotkey anywhere, ask about what's on your screen, and get an answer. Free, open-source, and your screenshots are only ever taken when you ask.

## Download

Get the latest release here: [OpenBuddy v1.0.1](https://github.com/Clipperai/openbuddy/releases/tag/v1.0.1)

1. Download `OpenBuddy-1.0.1-portable.zip` and extract it anywhere.
2. Run `win-unpacked/OpenBuddy.exe` from inside the extracted folder — the exe needs the files next to it, so don't move it out on its own.
3. Windows may show a "Windows protected your PC" (SmartScreen) popup because the app is unsigned: click **More info → Run anyway**.
4. The first time the panel opens, paste your free Gemini API key. It is saved only on your PC, never uploaded or shared.

No installer in v1.0.1 — it's a portable zip. Unzip and run.

### What's new in v1.0.1

- **The panel now opens on launch.** v1.0.0 stayed hidden in the system tray on start, so it looked like the app never opened. v1.0.1 opens the buddy panel right away, and the panel also shows if a screenshot fails.

## What it does

- **Sees your screen** — press `Ctrl+Alt+Space` and OpenBuddy grabs a screenshot of your current screen. Nothing is ever recorded silently.
- **Answers questions** — type a question about what's on screen and get a text answer from Google Gemini 2.5 Flash (vision).
- **Lives next to your cursor** — a small buddy overlay appears beside your cursor, with a panel for your question and the answer.
- **Tray app** — it sits in the system tray, out of the way until you call it.
- **Free, forever** — every layer is free or open-source. No subscriptions, no message limits, no account needed.

## How it works

1. You press `Ctrl+Alt+Space`. OpenBuddy captures your screen.
2. The panel opens next to your cursor. You type a question.
3. Your question + the screenshot go to Gemini 2.5 Flash, which can see the image and answer about it.
4. The answer appears in the panel.

Your API key is never in the code. It lives in a local `.env` file on your PC (or in the app's own storage after the first-run prompt), and it is never committed to the repo.

## Architecture

Electron tray app. The main process owns the tray icon, the global hotkey, the screenshot and the windows; the preload script is the only bridge the panel gets. `gemini.ts` sends your screenshot + question straight to Gemini 2.5 Flash and returns the text answer — no proxy server, no account, nothing leaves your PC except that one API call.

## Requirements

- Windows 10 or 11 (also runs on macOS and Linux)
- Node.js 18 or later (for building from source)
- A free Google Gemini API key from [Google AI Studio](https://aistudio.google.com)

## Build from source

```bash
git clone https://github.com/Clipperai/openbuddy.git
cd openbuddy
npm install
cp .env.example .env
```

Open `.env` and paste your key:

```bash
GEMINI_API_KEY=your_key_here
```

Then build and run:

```bash
npm run build
npm start
```

No key yet? No problem — the first time the panel opens, it asks you to paste your key, and saves it on your PC.

## Usage

| Action | How |
|---|---|
| Open the buddy | Press `Ctrl+Alt+Space` anywhere, or click the tray icon |
| Ask a question | Type in the panel and press `Enter` (or click Ask) |
| Close the panel | Click the ✕, or press `Esc` |
| Quit | Right-click the tray icon → Quit |

Tips:

- Ask about what you can actually see: *"What does this error mean?"*, *"Where is the save button?"*, *"Summarize this page."*
- The screenshot is taken when you press the hotkey, not when you ask — so switch to the window you want help with first.

## Configuration

| Setting | Where | Notes |
|---|---|---|
| `GEMINI_API_KEY` | `.env` file, or the first-run prompt | Free key from Google AI Studio. Never share it. |
| Hotkey | `src/main.ts` (`HOTKEY`) | Default is `Ctrl+Alt+Space`. |
| Model | `src/gemini.ts` (`GEMINI_MODEL`) | Default is `gemini-2.5-flash`. |

## Project structure

```text
openbuddy/
  src/
    main.ts            # App shell: tray, hotkey, screenshot, windows, IPC
    preload.ts         # The only bridge the panel gets (ask, key setup, close)
    gemini.ts          # Gemini vision chat: request, answer parsing, errors
    renderer/
      panel.html       # Question box + answer panel
      panel.js         # Panel logic
      overlay.html     # The buddy that sits next to your cursor
    test/
      gemini.test.ts   # Gemini call tested against a local stub server
  assets/
    icon.png           # Tray + app icon
  .env.example         # Placeholder only — never put a real key here
```

## Roadmap

- **v1.0.1 (current release)** — talk + see: hotkey, screenshot, Gemini vision chat, text answers. Panel opens on launch.
- **v1.1** — voice in: push-to-talk with faster-whisper (local, free).
- **v1.2** — voice out: Kokoro TTS speaks the answer.
- **v1.3** — pointing: the buddy moves your cursor to the element it names, only with your approval.

## Contributing

PRs welcome. Keep it small and free: the smallest change that fully solves the problem, no paid APIs, no closed-source dependencies. Run `npm run build` and `npm test` before you push.

## Licence

MIT — see [LICENSE](LICENSE). Use it, fork it, build a business on it.
