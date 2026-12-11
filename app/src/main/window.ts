import path from 'path';
import { BrowserWindow, screen } from 'electron';
import { DisplayMetrics, IPC_CHANNELS } from '../shared/types';

export class PetWindowManager {
  private win: BrowserWindow | null = null;
  private ignoringMouse = true;
  private cursorPollTimer: NodeJS.Timeout | null = null;
  private lastCursorX = -1;
  private lastCursorY = -1;
  private readonly syncDisplay = (): void => {
    if (!this.win || this.win.isDestroyed()) return;
    const metrics = this.getPrimaryDisplayMetrics();
    this.win.setBounds(metrics.bounds);
    this.send(IPC_CHANNELS.DISPLAY_CHANGED, metrics);
  };

  create(initiallyVisible: boolean): BrowserWindow {
    const metrics = this.getPrimaryDisplayMetrics();

    const win = new BrowserWindow({
      x: metrics.bounds.x,
      y: metrics.bounds.y,
      width: metrics.bounds.width,
      height: metrics.bounds.height,
      transparent: true,
      frame: false,
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,
      enableLargerThanScreen: true,
      backgroundColor: '#00000000',
      show: false,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    });

    // Float above normal windows, Dock, and fullscreen apps
    win.setAlwaysOnTop(true, 'screen-saver', 1);

    if (process.platform === 'darwin') {
      win.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
        skipTransformProcessType: true,
      });
    } else {
      win.setVisibleOnAllWorkspaces(true);
    }

    // Default to click-through everywhere; renderer disables it only while hovering the pet
    this.setIgnoreMouseEvents(true, win);

    const htmlPath = path.join(__dirname, '../renderer/index.html');
    void win.loadFile(htmlPath);

    win.once('ready-to-show', () => {
      if (initiallyVisible) {
        win.showInactive();
      }
      if (process.env.CODEPAL_DEBUG === '1') {
        win.webContents.openDevTools({ mode: 'detach' });
      }
    });

    win.on('closed', () => {
      this.stopCursorPolling();
      this.unregisterDisplayListeners();
      this.win = null;
    });

    this.win = win;
    this.bindDisplayEvents();
    this.startCursorPolling();

    return win;
  }

  getPrimaryDisplayMetrics(): DisplayMetrics {
    const display = screen.getPrimaryDisplay();
    return {
      bounds: { ...display.bounds },
      workArea: { ...display.workArea },
      scaleFactor: display.scaleFactor,
    };
  }

  show(): void {
    if (!this.win || this.win.isDestroyed()) return;
    this.win.showInactive();
    this.win.setAlwaysOnTop(true, 'screen-saver', 1);
  }

  hide(): void {
    if (!this.win || this.win.isDestroyed()) return;
    this.setIgnoreMouseEvents(true);
    this.win.hide();
  }

  send(channel: string, ...args: unknown[]): void {
    if (!this.win || this.win.isDestroyed()) return;
    this.win.webContents.send(channel, ...args);
  }

  setIgnoreMouseEvents(ignore: boolean, targetWindow?: BrowserWindow): void {
    const win = targetWindow ?? this.win;
    if (!win || win.isDestroyed()) return;
    if (!targetWindow && this.ignoringMouse === ignore) return;

    this.ignoringMouse = ignore;
    if (ignore) {
      win.setIgnoreMouseEvents(true, { forward: true });
    } else {
      win.setIgnoreMouseEvents(false);
    }
  }

  destroy(): void {
    this.stopCursorPolling();
    if (this.win && !this.win.isDestroyed()) {
      this.win.close();
    }
    this.win = null;
  }

  private bindDisplayEvents(): void {
    screen.on('display-metrics-changed', this.syncDisplay);
    screen.on('display-added', this.syncDisplay);
    screen.on('display-removed', this.syncDisplay);
  }

  private unregisterDisplayListeners(): void {
    screen.removeListener('display-metrics-changed', this.syncDisplay);
    screen.removeListener('display-added', this.syncDisplay);
    screen.removeListener('display-removed', this.syncDisplay);
  }

  /**
   * Lightweight global cursor polling ensures wake-on-mouse-move works reliably
   * even when another app or fullscreen Space has focus (or on Linux where
   * `{ forward: true }` is unsupported).
   */
  private startCursorPolling(): void {
    this.stopCursorPolling();
    const initial = screen.getCursorScreenPoint();
    this.lastCursorX = initial.x;
    this.lastCursorY = initial.y;

    this.cursorPollTimer = setInterval(() => {
      if (!this.win || this.win.isDestroyed() || !this.win.isVisible()) return;
      const pt = screen.getCursorScreenPoint();
      const dx = pt.x - this.lastCursorX;
      const dy = pt.y - this.lastCursorY;
      if (dx * dx + dy * dy >= 36) {
        this.lastCursorX = pt.x;
        this.lastCursorY = pt.y;
        const bounds = this.win.getBounds();
        this.send(IPC_CHANNELS.GLOBAL_CURSOR_MOVED, {
          x: pt.x - bounds.x,
          y: pt.y - bounds.y,
        });
      }
    }, 350);
  }

  private stopCursorPolling(): void {
    if (this.cursorPollTimer) {
      clearInterval(this.cursorPollTimer);
      this.cursorPollTimer = null;
    }
  }
}
