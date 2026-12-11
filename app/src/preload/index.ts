import { contextBridge, ipcRenderer } from 'electron';
import {
  CodePalAPI,
  DisplayMetrics,
  InitialRendererState,
  IPC_CHANNELS,
  PetCommand,
  PetSettings,
  PetState,
  VSCodeBridgeMessage,
} from '../shared/types';

const api: CodePalAPI = {
  getInitialState(): Promise<InitialRendererState> {
    return ipcRenderer.invoke(IPC_CHANNELS.GET_INITIAL_STATE);
  },

  setIgnoreMouseEvents(ignore: boolean): void {
    ipcRenderer.send(IPC_CHANNELS.SET_IGNORE_MOUSE, ignore);
  },

  reportState(state: PetState): void {
    ipcRenderer.send(IPC_CHANNELS.REPORT_STATE, state);
  },

  onSettingsChanged(cb: (settings: PetSettings) => void): () => void {
    const listener = (_event: Electron.IpcRendererEvent, settings: PetSettings): void =>
      cb(settings);
    ipcRenderer.on(IPC_CHANNELS.SETTINGS_CHANGED, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SETTINGS_CHANGED, listener);
  },

  onDisplayChanged(cb: (display: DisplayMetrics) => void): () => void {
    const listener = (_event: Electron.IpcRendererEvent, display: DisplayMetrics): void =>
      cb(display);
    ipcRenderer.on(IPC_CHANNELS.DISPLAY_CHANGED, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.DISPLAY_CHANGED, listener);
  },

  onVSCodeEvent(cb: (msg: VSCodeBridgeMessage) => void): () => void {
    const listener = (
      _event: Electron.IpcRendererEvent,
      msg: VSCodeBridgeMessage
    ): void => cb(msg);
    ipcRenderer.on(IPC_CHANNELS.VSCODE_EVENT, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.VSCODE_EVENT, listener);
  },

  onVSCodeStatus(cb: (clientCount: number) => void): () => void {
    const listener = (_event: Electron.IpcRendererEvent, count: number): void =>
      cb(count);
    ipcRenderer.on(IPC_CHANNELS.VSCODE_STATUS, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.VSCODE_STATUS, listener);
  },

  onPetCommand(cb: (cmd: PetCommand) => void): () => void {
    const listener = (_event: Electron.IpcRendererEvent, cmd: PetCommand): void =>
      cb(cmd);
    ipcRenderer.on(IPC_CHANNELS.PET_COMMAND, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.PET_COMMAND, listener);
  },

  onGlobalCursorMoved(cb: (point: { x: number; y: number }) => void): () => void {
    const listener = (
      _event: Electron.IpcRendererEvent,
      point: { x: number; y: number }
    ): void => cb(point);
    ipcRenderer.on(IPC_CHANNELS.GLOBAL_CURSOR_MOVED, listener);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.GLOBAL_CURSOR_MOVED, listener);
  },
};

contextBridge.exposeInMainWorld('codepal', api);
