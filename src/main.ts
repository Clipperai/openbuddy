import * as path from 'path';
import * as fs from 'fs';
import * as dotenv from 'dotenv';
import {
  app,
  BrowserWindow,
  Tray,
  Menu,
  globalShortcut,
  desktopCapturer,
  screen,
  ipcMain,
  nativeImage,
  net,
} from 'electron';
import { askGemini, type FetchFn } from './gemini';

const HOTKEY = 'CommandOrControl+Alt+Space';
let panel: BrowserWindow | null = null;
let overlay: BrowserWindow | null = null;
let tray: Tray | null = null;
let lastShotBase64 = '';
let lastShotDataUrl = '';

// The key lives in exactly two places, both local: the process env, or the
// .env file in the app's userData folder (written by the first-run prompt).
// It is never in the source code and never in the repo.
function keyFilePath(): string {
  return path.join(app.getPath('userData'), '.env');
}

function getApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function loadKeyFile(): void {
  dotenv.config({ path: keyFilePath() });
}

function saveApiKey(key: string): void {
  const clean = key.trim();
  if (!clean) throw new Error('Empty key.');
  fs.mkdirSync(path.dirname(keyFilePath()), { recursive: true });
  fs.writeFileSync(keyFilePath(), `GEMINI_API_KEY=${clean}\n`, 'utf8');
  process.env.GEMINI_API_KEY = clean;
}

function rendererPath(file: string): string {
  return path.join(app.getAppPath(), 'src', 'renderer', file);
}

function createOverlay(): BrowserWindow {
  const win = new BrowserWindow({
    width: 120,
    height: 120,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
  });
  win.setIgnoreMouseEvents(true);
  win.loadFile(rendererPath('overlay.html'));
  return win;
}

function createPanel(): BrowserWindow {
  const win = new BrowserWindow({
    width: 420,
    height: 600,
    frame: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    title: 'OpenBuddy',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  win.loadFile(rendererPath('panel.html'));
  win.setMenu(null); // Tray app: no File/Edit menu bar.
  win.on('close', (e) => {
    e.preventDefault(); // Closing the panel hides it; the tray app keeps running.
    hideBuddy();
  });
  return win;
}

// Screenshot only when you press the hotkey — nothing is ever recorded
// silently. Returns a downscaled PNG (1280px wide) as base64.
async function captureScreen(): Promise<{ base64: string; dataUrl: string }> {
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: 1280, height: 720 },
  });
  const source =
    sources.find((s) => s.display_id === String(display.id)) || sources[0];
  if (!source) throw new Error('No screen source found.');
  const png = source.thumbnail.toPNG();
  const base64 = png.toString('base64');
  return { base64, dataUrl: `data:image/png;base64,${base64}` };
}

function showBuddy(): void {
  if (!panel || !overlay) return;
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const area = display.workArea;
  // Buddy sits on the cursor; panel sits beside the buddy, never under it.
  const ox = Math.max(cursor.x - 10, area.x);
  const oy = Math.max(cursor.y - 10, area.y);
  let px = cursor.x + 130;
  if (px + 440 > area.x + area.width) px = cursor.x - 130 - 420; // No room right: go left.
  const py = Math.min(Math.max(cursor.y + 24, area.y), area.y + area.height - 620);
  panel.setPosition(Math.max(px, area.x), py);
  overlay.setPosition(ox, oy);
  overlay.showInactive();
  panel.show();
  panel.focus();
}

function hideBuddy(): void {
  panel?.hide();
  overlay?.hide();
}

async function onHotkey(): Promise<void> {
  try {
    const shot = await captureScreen();
    lastShotBase64 = shot.base64;
    lastShotDataUrl = shot.dataUrl;
    showBuddy();
    panel?.webContents.send('shot', lastShotDataUrl);
  } catch (err) {
    console.error('Screenshot failed:', err);
    showBuddy(); // Even without a screenshot, show the panel so the app is visible.
  }
}

app.whenReady().then(() => {
  loadKeyFile();
  dotenv.config(); // Project .env (dev runs). Never overrides the saved key.
  panel = createPanel();
  overlay = createOverlay();

  const icon = nativeImage.createFromPath(
    path.join(app.getAppPath(), 'assets', 'icon.png'),
  );
  tray = new Tray(icon);
  tray.setToolTip('OpenBuddy');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Show OpenBuddy', click: () => void onHotkey() },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]),
  );
  tray.on('click', () => void onHotkey());

  const ok = globalShortcut.register(HOTKEY, () => void onHotkey());
  console.log(`OpenBuddy ready. Hotkey ${HOTKEY} registered: ${ok}`);

  // First launch must be visible: a tray-only start looks like the app never opened.
  showBuddy();

  ipcMain.handle('key-status', () => ({ hasKey: getApiKey().length > 0 }));
  ipcMain.handle('save-key', (_e, key: string) => {
    saveApiKey(String(key));
    return { ok: true };
  });
  ipcMain.handle('get-shot', () => lastShotDataUrl);
  ipcMain.handle('ask', async (_e, question: string) => {
    const key = getApiKey();
    if (!key) return { ok: false, error: 'No API key saved yet. Paste your Gemini key first.' };
    if (!lastShotBase64) return { ok: false, error: 'No screenshot yet. Press the hotkey first.' };
    try {
      // net.fetch uses Chromium's network stack, so it honours the system
      // proxy where Node's fetch would not. Same askGemini code path.
      const answer = await askGemini(key, String(question), lastShotBase64, net.fetch as unknown as FetchFn);
      return { ok: true, answer };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  });
  ipcMain.on('close-panel', () => hideBuddy());
});

app.on('will-quit', () => globalShortcut.unregisterAll());
