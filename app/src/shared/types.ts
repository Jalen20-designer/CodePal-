export type PetId = 'human' | 'cat-charcoal' | 'cat-tuxedo' | 'cat-tabby';

export type SpriteRowName =
  | 'idle'
  | 'walk'
  | 'typing'
  | 'sleep'
  | 'celebrate'
  | 'confused'
  | 'coffee'
  | 'wave';

export type PetState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'typing'
  | 'sleep'
  | 'celebrate'
  | 'confused'
  | 'coffee'
  | 'jump'
  | 'drag'
  | 'fall'
  | 'groom'
  | 'stretch'
  | 'play'
  | 'eat'
  | 'meow'
  | 'loaf'
  | 'belly_roll'
  | 'swat'
  | 'purr';

export type PetScale = 2 | 3 | 4 | 5 | 6;
export type WalkSpeedPreset = 'slow' | 'normal' | 'fast' | 'zoomies';

export type EnabledPetsMap = Record<PetId, boolean>;

export interface PetSettings {
  visible: boolean;
  scale: PetScale;
  walkSpeed: WalkSpeedPreset;
  sleepAfterMinutes: number;
  launchAtLogin: boolean;
  enabledPets: EnabledPetsMap;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DisplayMetrics {
  bounds: Rect;
  workArea: Rect;
  scaleFactor: number;
}

export type VSCodeEventType =
  | 'typing'
  | 'confused'
  | 'celebrate'
  | 'sleep'
  | 'active';

export interface VSCodeBridgeMessage {
  type: 'event';
  event: VSCodeEventType;
  meta?: {
    source?: 'typing' | 'diagnostics' | 'save' | 'task' | 'test' | 'idle' | 'activity';
    errorCount?: number;
    fileName?: string;
    detail?: string;
  };
  timestamp: number;
}

export interface PetCommand {
  type: 'sleep-now' | 'wake-up' | 'toggle-sleep' | 'celebrate';
  message?: string;
}

export interface InitialRendererState {
  settings: PetSettings;
  display: DisplayMetrics;
  vscodeClients: number;
}

export const IPC_CHANNELS = {
  GET_INITIAL_STATE: 'codepal:get-initial-state',
  SET_IGNORE_MOUSE: 'codepal:set-ignore-mouse',
  REPORT_STATE: 'codepal:report-state',
  SETTINGS_CHANGED: 'codepal:settings-changed',
  DISPLAY_CHANGED: 'codepal:display-changed',
  VSCODE_EVENT: 'codepal:vscode-event',
  VSCODE_STATUS: 'codepal:vscode-status',
  PET_COMMAND: 'codepal:pet-command',
  GLOBAL_CURSOR_MOVED: 'codepal:global-cursor-moved',
} as const;

export interface CodePalAPI {
  getInitialState: () => Promise<InitialRendererState>;
  setIgnoreMouseEvents: (ignore: boolean) => void;
  reportState: (state: PetState) => void;
  onSettingsChanged: (cb: (settings: PetSettings) => void) => () => void;
  onDisplayChanged: (cb: (display: DisplayMetrics) => void) => () => void;
  onVSCodeEvent: (cb: (msg: VSCodeBridgeMessage) => void) => () => void;
  onVSCodeStatus: (cb: (clientCount: number) => void) => () => void;
  onPetCommand: (cb: (cmd: PetCommand) => void) => () => void;
  onGlobalCursorMoved: (cb: (point: { x: number; y: number }) => void) => () => void;
}
