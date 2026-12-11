import {
  EnabledPetsMap,
  PetScale,
  PetSettings,
  PetState,
  SpriteRowName,
  WalkSpeedPreset,
} from './types';

export const WS_HOST = '127.0.0.1';
export const WS_PORT = 37421;

export const SPRITE_FRAME_SIZE = 32;
export const SPRITE_SOURCE_FRAME_SIZE = 256;
export const SPRITE_FRAMES_PER_ROW = 6;
export const SPRITE_ROW_COUNT = 8;

export const SPRITE_ROWS: Record<SpriteRowName, number> = {
  idle: 0,
  walk: 1,
  typing: 2,
  sleep: 3,
  celebrate: 4,
  confused: 5,
  coffee: 6,
  wave: 7,
};

export const WALK_SPEED_PX_PER_SEC: Record<WalkSpeedPreset, number> = {
  slow: 48,
  normal: 88,
  fast: 145,
  zoomies: 240,
};

export const SCALE_OPTIONS: ReadonlyArray<{ label: string; value: PetScale }> = [
  { label: 'Small (2x — 64px)', value: 2 },
  { label: 'Medium (3x — 96px)', value: 3 },
  { label: 'Default (4x — 128px)', value: 4 },
  { label: 'Large (5x — 160px)', value: 5 },
  { label: 'Huge (6x — 192px)', value: 6 },
];

export const WALK_SPEED_OPTIONS: ReadonlyArray<{
  label: string;
  value: WalkSpeedPreset;
}> = [
  { label: 'Slow', value: 'slow' },
  { label: 'Normal (Default)', value: 'normal' },
  { label: 'Fast', value: 'fast' },
  { label: 'Zoomies', value: 'zoomies' },
];

export const DEFAULT_ENABLED_PETS: EnabledPetsMap = {
  human: true,
  'cat-charcoal': true,
  'cat-tuxedo': true,
  'cat-tabby': true,
};

export const DEFAULT_SETTINGS: PetSettings = {
  visible: true,
  scale: 4,
  walkSpeed: 'normal',
  sleepAfterMinutes: 5,
  launchAtLogin: false,
  enabledPets: { ...DEFAULT_ENABLED_PETS },
};

export const CLICK_MESSAGES: readonly string[] = [
  'Ship it! 🚀',
  'Need more coffee...',
  'Works on my machine!',
  'Did you remember to save?',
  'git commit -m "fix"',
  '0 errors... for now.',
  'Time to hydrate!',
  'Have you tried turning it off and on?',
  'One more refactor...',
  'Semis? Optional. Coffee? Mandatory.',
  'Stretch break!',
  'Clean code, happy pal!',
  'rubberDuck.listen()',
  'Deploying on Friday?!',
  'All tests green! (I hope)',
];

export const CONFUSED_MESSAGES: readonly string[] = [
  'Hmm... compiler says no.',
  'Wait, what is that error?',
  'Typo alert?',
  'Let’s read the stack trace...',
];

export const CELEBRATE_MESSAGES: readonly string[] = [
  'Saved & clean! ✨',
  'Build passed! Nice!',
  'Crushing it!',
  'Zero errors! 🎉',
];
