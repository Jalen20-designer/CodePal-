import path from 'path';
import { app, Menu, MenuItemConstructorOptions, nativeImage, Tray } from 'electron';
import { CHARACTER_PROFILES, PET_IDS } from '../shared/characters';
import { SCALE_OPTIONS, WALK_SPEED_OPTIONS, WS_PORT } from '../shared/constants';
import { PetCommand, PetSettings, PetState } from '../shared/types';

export interface TrayCallbacks {
  getSettings: () => PetSettings;
  updateSettings: (patch: Partial<PetSettings>) => void;
  sendCommand: (cmd: PetCommand) => void;
  quit: () => void;
}

const SLEEP_TIMEOUT_OPTIONS: { label: string; minutes: number }[] = [
  { label: '2 minutes', minutes: 2 },
  { label: '5 minutes (Default)', minutes: 5 },
  { label: '10 minutes', minutes: 10 },
  { label: '15 minutes', minutes: 15 },
  { label: 'Never', minutes: 0 },
];

export class TrayManager {
  private tray: Tray | null = null;
  private vscodeClients = 0;
  private petState: PetState = 'idle';

  constructor(private readonly callbacks: TrayCallbacks) {}

  create(): void {
    const icon = this.loadTrayIcon();
    this.tray = new Tray(icon);
    this.tray.setToolTip('CodePal Desktop');

    // On Windows/Linux, clicking tray toggles visibility; on macOS it opens the menu
    if (process.platform !== 'darwin') {
      this.tray.on('click', () => {
        const current = this.callbacks.getSettings();
        this.callbacks.updateSettings({ visible: !current.visible });
      });
    }

    this.rebuildMenu();
  }

  setVSCodeClientCount(count: number): void {
    if (this.vscodeClients === count) return;
    this.vscodeClients = count;
    this.rebuildMenu();
  }

  setPetState(state: PetState): void {
    const wasSleeping = this.petState === 'sleep';
    const isSleeping = state === 'sleep';
    this.petState = state;
    if (wasSleeping !== isSleeping) {
      this.rebuildMenu();
    }
  }

  rebuildMenu(): void {
    if (!this.tray) return;

    const settings = this.callbacks.getSettings();
    const isSleeping = this.petState === 'sleep';
    const bridgeLabel =
      this.vscodeClients > 0
        ? `VS Code: Connected (${this.vscodeClients})`
        : `VS Code: Waiting on :${WS_PORT}`;

    const template: MenuItemConstructorOptions[] = [
      {
        label: 'CodePal Desktop',
        enabled: false,
      },
      {
        label: bridgeLabel,
        enabled: false,
      },
      { type: 'separator' },
      {
        label: settings.visible ? 'Hide All Pets' : 'Show All Pets',
        click: () => {
          this.callbacks.updateSettings({ visible: !settings.visible });
        },
      },
      {
        label: 'Pets',
        submenu: PET_IDS.map((petId) => ({
          label: CHARACTER_PROFILES[petId].trayLabel,
          type: 'checkbox',
          checked: settings.enabledPets[petId],
          click: (menuItem) => {
            this.callbacks.updateSettings({
              enabledPets: {
                ...settings.enabledPets,
                [petId]: menuItem.checked,
              },
            });
          },
        })),
      },
      {
        label: 'Change Size',
        submenu: SCALE_OPTIONS.map((opt) => ({
          label: opt.label,
          type: 'radio',
          checked: settings.scale === opt.value,
          click: () => {
            this.callbacks.updateSettings({ scale: opt.value });
          },
        })),
      },
      {
        label: 'Walk Speed',
        submenu: WALK_SPEED_OPTIONS.map((opt) => ({
          label: opt.label,
          type: 'radio',
          checked: settings.walkSpeed === opt.value,
          click: () => {
            this.callbacks.updateSettings({ walkSpeed: opt.value });
          },
        })),
      },
      {
        label: 'Auto-Sleep After',
        submenu: SLEEP_TIMEOUT_OPTIONS.map((opt) => ({
          label: opt.label,
          type: 'radio',
          checked: settings.sleepAfterMinutes === opt.minutes,
          click: () => {
            this.callbacks.updateSettings({ sleepAfterMinutes: opt.minutes });
          },
        })),
      },
      { type: 'separator' },
      {
        label: isSleeping ? 'Wake Up' : 'Sleep Now',
        click: () => {
          this.callbacks.sendCommand({ type: isSleeping ? 'wake-up' : 'sleep-now' });
        },
      },
      { type: 'separator' },
      {
        label: 'Launch at Login',
        type: 'checkbox',
        checked: settings.launchAtLogin,
        click: (menuItem) => {
          this.callbacks.updateSettings({ launchAtLogin: menuItem.checked });
        },
      },
      { type: 'separator' },
      {
        label: 'Quit CodePal Desktop',
        accelerator: process.platform === 'darwin' ? 'Command+Q' : 'Ctrl+Q',
        click: () => {
          this.callbacks.quit();
        },
      },
    ];

    this.tray.setContextMenu(Menu.buildFromTemplate(template));
  }

  destroy(): void {
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
    }
  }

  private loadTrayIcon(): Electron.NativeImage {
    const unpackedAssets = app.isPackaged
      ? path.join(process.resourcesPath, 'app.asar.unpacked', 'assets')
      : path.join(app.getAppPath(), 'assets');
    const fallbackAssets = path.join(app.getAppPath(), 'assets');

    const fileName = process.platform === 'darwin' ? 'trayTemplate.png' : 'icon.png';
    let img = nativeImage.createFromPath(path.join(unpackedAssets, fileName));
    if (img.isEmpty()) {
      img = nativeImage.createFromPath(path.join(fallbackAssets, fileName));
    }

    if (process.platform === 'darwin') {
      // Electron automatically loads trayTemplate@2x.png on Retina displays
      img.setTemplateImage(true);
      return img;
    }
    return img.resize({ width: 18, height: 18 });
  }
}
