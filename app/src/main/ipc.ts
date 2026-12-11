import { ipcMain } from 'electron';
import { InitialRendererState, IPC_CHANNELS, PetState } from '../shared/types';
import { SettingsStore } from './store';
import { PetWindowManager } from './window';
import { VSCodeBridgeServer } from './ws-server';
import { TrayManager } from './tray';

export interface IpcDependencies {
  store: SettingsStore;
  windowManager: PetWindowManager;
  wsServer: VSCodeBridgeServer;
  trayManager: TrayManager;
}

export function registerIpcHandlers(deps: IpcDependencies): void {
  ipcMain.handle(IPC_CHANNELS.GET_INITIAL_STATE, (): InitialRendererState => ({
    settings: deps.store.getAll(),
    display: deps.windowManager.getPrimaryDisplayMetrics(),
    vscodeClients: deps.wsServer.getClientCount(),
  }));

  ipcMain.on(IPC_CHANNELS.SET_IGNORE_MOUSE, (_event, ignore: unknown) => {
    if (typeof ignore === 'boolean') {
      deps.windowManager.setIgnoreMouseEvents(ignore);
    }
  });

  ipcMain.on(IPC_CHANNELS.REPORT_STATE, (_event, state: unknown) => {
    if (typeof state === 'string') {
      deps.trayManager.setPetState(state as PetState);
    }
  });
}
