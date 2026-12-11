import { app } from 'electron';
import { IPC_CHANNELS, PetCommand, PetSettings, VSCodeBridgeMessage } from '../shared/types';
import { SettingsStore } from './store';
import { PetWindowManager } from './window';
import { VSCodeBridgeServer } from './ws-server';
import { TrayManager } from './tray';
import { registerIpcHandlers } from './ipc';

// Ensure only a single instance of CodePal Desktop runs at a time
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

// Required on some Linux desktops for transparent windows
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals');
}

const store = new SettingsStore();
const windowManager = new PetWindowManager();
const wsServer = new VSCodeBridgeServer();
let trayManager: TrayManager;

function syncLoginItem(launchAtLogin: boolean): void {
  if (process.platform === 'darwin' || process.platform === 'win32') {
    app.setLoginItemSettings({
      openAtLogin: launchAtLogin,
      openAsHidden: true,
    });
  }
}

function applySettingsPatch(patch: Partial<PetSettings>): void {
  const updated = store.update(patch);

  if (patch.visible !== undefined) {
    if (updated.visible) {
      windowManager.show();
    } else {
      windowManager.hide();
    }
  }

  if (patch.launchAtLogin !== undefined) {
    syncLoginItem(updated.launchAtLogin);
  }

  windowManager.send(IPC_CHANNELS.SETTINGS_CHANGED, updated);
  trayManager.rebuildMenu();
}

function sendPetCommand(cmd: PetCommand): void {
  // Make sure the pet is visible if the user triggers an action
  const current = store.getAll();
  if (!current.visible && cmd.type !== 'sleep-now') {
    applySettingsPatch({ visible: true });
  }
  windowManager.send(IPC_CHANNELS.PET_COMMAND, cmd);
}

app.whenReady().then(() => {
  // Hide Dock icon on macOS — CodePal lives exclusively in the menu bar tray
  if (process.platform === 'darwin' && app.dock) {
    app.dock.hide();
  }

  const settings = store.getAll();
  syncLoginItem(settings.launchAtLogin);

  trayManager = new TrayManager({
    getSettings: () => store.getAll(),
    updateSettings: applySettingsPatch,
    sendCommand: sendPetCommand,
    quit: () => app.quit(),
  });
  trayManager.create();

  registerIpcHandlers({
    store,
    windowManager,
    wsServer,
    trayManager,
  });

  windowManager.create(settings.visible);

  wsServer.on('clients-changed', (count: number) => {
    trayManager.setVSCodeClientCount(count);
    windowManager.send(IPC_CHANNELS.VSCODE_STATUS, count);
  });

  wsServer.on('vscode-event', (msg: VSCodeBridgeMessage) => {
    windowManager.send(IPC_CHANNELS.VSCODE_EVENT, msg);
  });

  wsServer.start();
});

app.on('second-instance', () => {
  applySettingsPatch({ visible: true });
});

// Keep running as a menu-bar app even if the overlay window is hidden
app.on('window-all-closed', () => {
  // Intentionally do nothing — exit only via Tray -> Quit
});

app.on('before-quit', () => {
  wsServer.stop();
  trayManager?.destroy();
  windowManager.destroy();
});
