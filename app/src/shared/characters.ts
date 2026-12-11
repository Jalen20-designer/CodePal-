import {
  CELEBRATE_MESSAGES,
  CLICK_MESSAGES,
  CONFUSED_MESSAGES,
} from './constants';
import { PetId, PetState } from './types';

export interface CharacterAnimationConfig {
  rowIndex: number;
  frames: readonly number[];
  fps: number;
  loop: boolean;
  nextState?: PetState;
}

export interface AutonomousBehaviorChoice {
  state: PetState;
  weight: number;
  minSec: number;
  maxSec: number;
}

export interface CharacterProfile {
  id: PetId;
  name: string;
  trayLabel: string;
  kind: 'human' | 'cat';
  spriteUrl: string;
  /** Multiplier relative to human display size (e.g. 0.78 for cats). */
  sizeRatio: number;
  /** Normalized initial X spawn position across the primary screen (0..1). */
  spawnXRatio: number;
  /** Whether stationary non-walk/run poses also flip horizontally with facing. */
  flipWhenFacingLeft: 'moving-only' | 'all-directional';
  animations: Partial<Record<PetState, CharacterAnimationConfig>> & {
    idle: CharacterAnimationConfig;
    walk: CharacterAnimationConfig;
    sleep: CharacterAnimationConfig;
    jump: CharacterAnimationConfig;
    drag: CharacterAnimationConfig;
    fall: CharacterAnimationConfig;
  };
  autonomousChoices: readonly AutonomousBehaviorChoice[];
  clickState: PetState;
  clickJumpVelocity: number;
  clickMessages: readonly string[];
  vscode: {
    typingState: PetState;
    confusedState: PetState;
    confusedMessages: readonly string[];
    celebrateState: PetState;
    celebrateJumpVelocity: number;
    celebrateMessages: readonly string[];
  };
}

export const PET_IDS: readonly PetId[] = [
  'human',
  'cat-charcoal',
  'cat-tuxedo',
  'cat-tabby',
];

export const CHARACTER_PROFILES: Record<PetId, CharacterProfile> = {
  human: {
    id: 'human',
    name: 'CodePal',
    trayLabel: 'You (CodePal)',
    kind: 'human',
    spriteUrl: '../../assets/sprites.svg',
    sizeRatio: 1.0,
    spawnXRatio: 0.68,
    flipWhenFacingLeft: 'moving-only',
    animations: {
      idle: { rowIndex: 0, frames: [0, 1, 2, 3, 4, 5], fps: 4, loop: true },
      walk: { rowIndex: 1, frames: [0, 1, 2, 3, 4, 5], fps: 8, loop: true },
      sit: { rowIndex: 2, frames: [0, 1, 0, 5], fps: 2, loop: true },
      typing: { rowIndex: 2, frames: [0, 1, 2, 3, 4, 5], fps: 10, loop: true },
      sleep: { rowIndex: 3, frames: [0, 1, 2, 3, 4, 5], fps: 3, loop: true },
      celebrate: {
        rowIndex: 4,
        frames: [0, 1, 2, 3, 4, 5, 1, 2, 3, 4],
        fps: 10,
        loop: false,
        nextState: 'idle',
      },
      confused: { rowIndex: 5, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: true },
      coffee: { rowIndex: 6, frames: [0, 1, 2, 3, 4, 5], fps: 4, loop: true },
      jump: { rowIndex: 7, frames: [0, 1, 2, 3, 4], fps: 10, loop: false, nextState: 'idle' },
      drag: { rowIndex: 4, frames: [1, 2], fps: 6, loop: true },
      fall: { rowIndex: 4, frames: [1, 2], fps: 8, loop: true },
    },
    autonomousChoices: [
      { state: 'walk', weight: 38, minSec: 3.5, maxSec: 8.5 },
      { state: 'idle', weight: 24, minSec: 2.5, maxSec: 5.5 },
      { state: 'coffee', weight: 18, minSec: 4.0, maxSec: 7.0 },
      { state: 'sit', weight: 20, minSec: 5.0, maxSec: 9.5 },
    ],
    clickState: 'jump',
    clickJumpVelocity: -520,
    clickMessages: CLICK_MESSAGES,
    vscode: {
      typingState: 'typing',
      confusedState: 'confused',
      confusedMessages: CONFUSED_MESSAGES,
      celebrateState: 'celebrate',
      celebrateJumpVelocity: -360,
      celebrateMessages: CELEBRATE_MESSAGES,
    },
  },

  // Cat 1: Uring (Dark Charcoal Tabby, green eyes) — 8 rows:
  // 0:idle(5), 1:walk(4), 2:run(4), 3:groom(6), 4:sleep(6), 5:jump(4), 6:play/yarn(6), 7:meow(6)
  'cat-charcoal': {
    id: 'cat-charcoal',
    name: 'Uring',
    trayLabel: 'Uring (Charcoal Tabby)',
    kind: 'cat',
    spriteUrl: '../../assets/cat-charcoal.svg',
    sizeRatio: 0.78,
    spawnXRatio: 0.2,
    flipWhenFacingLeft: 'all-directional',
    animations: {
      idle: { rowIndex: 0, frames: [0, 1, 2, 3, 4], fps: 5, loop: true },
      walk: { rowIndex: 1, frames: [0, 1, 2, 3], fps: 7, loop: true },
      run: { rowIndex: 2, frames: [0, 1, 2, 3], fps: 11, loop: true },
      groom: { rowIndex: 3, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: true },
      sleep: { rowIndex: 4, frames: [0, 1, 2, 3, 4, 5], fps: 3, loop: true },
      jump: { rowIndex: 5, frames: [0, 1, 2, 3], fps: 9, loop: false, nextState: 'idle' },
      play: { rowIndex: 6, frames: [0, 1, 2, 3, 4, 5], fps: 7, loop: true },
      meow: { rowIndex: 7, frames: [0, 1, 2, 3, 4, 5], fps: 7, loop: false, nextState: 'idle' },
      celebrate: { rowIndex: 7, frames: [0, 1, 2, 3, 4, 5, 4, 5], fps: 8, loop: false, nextState: 'idle' },
      confused: { rowIndex: 7, frames: [4, 5, 4, 5], fps: 5, loop: true },
      drag: { rowIndex: 5, frames: [2], fps: 4, loop: true },
      fall: { rowIndex: 5, frames: [2, 3], fps: 7, loop: true },
    },
    autonomousChoices: [
      { state: 'walk', weight: 30, minSec: 3.5, maxSec: 8.0 },
      { state: 'run', weight: 14, minSec: 2.0, maxSec: 4.5 },
      { state: 'play', weight: 20, minSec: 4.5, maxSec: 8.0 },
      { state: 'groom', weight: 16, minSec: 4.0, maxSec: 7.5 },
      { state: 'idle', weight: 14, minSec: 2.5, maxSec: 5.5 },
      { state: 'meow', weight: 6, minSec: 1.5, maxSec: 2.5 },
    ],
    clickState: 'jump',
    clickJumpVelocity: -490,
    clickMessages: [
      'Uring: Mrrp! 🐾',
      'Uring wants the red yarn!',
      'Uring: *purrrrr*',
      'Uring: Meow! ✨',
      'Uring has zoomies!',
      'Uring: Pet me pls',
    ],
    vscode: {
      typingState: 'play',
      confusedState: 'confused',
      confusedMessages: ['Uring: Mrow?!', 'Uring spotted a bug!'],
      celebrateState: 'celebrate',
      celebrateJumpVelocity: -340,
      celebrateMessages: ['Uring: Meow! 🎉', 'Uring approves! 🐾'],
    },
  },

  // Cat 2: Harith (Black & White Tuxedo) — 9 rows:
  // 0:idle(6), 1:walk(6), 2:run(6), 3:groom(6), 4:sleep(6), 5:stretch(6), 6:jump(5), 7:confused(6), 8:eat(6)
  'cat-tuxedo': {
    id: 'cat-tuxedo',
    name: 'Harith',
    trayLabel: 'Harith (Tuxedo)',
    kind: 'cat',
    spriteUrl: '../../assets/cat-tuxedo.svg',
    sizeRatio: 0.78,
    spawnXRatio: 0.44,
    flipWhenFacingLeft: 'all-directional',
    animations: {
      idle: { rowIndex: 0, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: true },
      walk: { rowIndex: 1, frames: [0, 1, 2, 3, 4, 5], fps: 8, loop: true },
      run: { rowIndex: 2, frames: [0, 1, 2, 3, 4, 5], fps: 12, loop: true },
      groom: { rowIndex: 3, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: true },
      sleep: { rowIndex: 4, frames: [0, 1, 2, 3, 4, 5], fps: 3, loop: true },
      stretch: { rowIndex: 5, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: false, nextState: 'idle' },
      jump: { rowIndex: 6, frames: [0, 1, 2, 3, 4], fps: 10, loop: false, nextState: 'idle' },
      confused: { rowIndex: 7, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: true },
      eat: { rowIndex: 8, frames: [0, 1, 2, 3, 4, 5], fps: 4, loop: true },
      celebrate: { rowIndex: 6, frames: [0, 1, 2, 3, 4], fps: 10, loop: false, nextState: 'idle' },
      drag: { rowIndex: 6, frames: [3], fps: 4, loop: true },
      fall: { rowIndex: 6, frames: [3, 4], fps: 8, loop: true },
    },
    autonomousChoices: [
      { state: 'walk', weight: 30, minSec: 3.5, maxSec: 8.0 },
      { state: 'run', weight: 14, minSec: 2.0, maxSec: 4.0 },
      { state: 'groom', weight: 16, minSec: 4.0, maxSec: 7.0 },
      { state: 'stretch', weight: 12, minSec: 2.0, maxSec: 3.0 },
      { state: 'eat', weight: 14, minSec: 4.5, maxSec: 8.0 },
      { state: 'idle', weight: 14, minSec: 2.5, maxSec: 5.5 },
    ],
    clickState: 'jump',
    clickJumpVelocity: -510,
    clickMessages: [
      'Harith: Meow~ 🎩',
      'Harith demands snacks!',
      'Harith: *dapper purr*',
      'Harith: Prrup! 🐾',
      'Harith: Big stretch time',
      'Harith is supervising!',
    ],
    vscode: {
      typingState: 'groom',
      confusedState: 'confused',
      confusedMessages: ['Harith: ??? 🐾', 'Harith is puzzled...'],
      celebrateState: 'celebrate',
      celebrateJumpVelocity: -380,
      celebrateMessages: ['Harith: Treat time! 🎉', 'Harith leaps for joy!'],
    },
  },

  // Cat 3: Tai Lung (Brown Tabby) — 9 rows:
  // 0:idle(6), 1:walk(6), 2:loaf(6), 3:sleep(6), 4:stretch/yawn(6), 5:belly_roll(6), 6:eat(6), 7:swat(6), 8:purr/hearts(6)
  'cat-tabby': {
    id: 'cat-tabby',
    name: 'Tai Lung',
    trayLabel: 'Tai Lung (Brown Tabby)',
    kind: 'cat',
    spriteUrl: '../../assets/cat-tabby.svg',
    sizeRatio: 0.78,
    spawnXRatio: 0.86,
    flipWhenFacingLeft: 'all-directional',
    animations: {
      idle: { rowIndex: 0, frames: [0, 1, 2, 3, 4, 5], fps: 4, loop: true },
      walk: { rowIndex: 1, frames: [0, 1, 2, 3, 4, 5], fps: 7, loop: true },
      loaf: { rowIndex: 2, frames: [0, 1, 2, 3, 4, 5], fps: 3, loop: true },
      sleep: { rowIndex: 3, frames: [0, 1, 2, 3, 4, 5], fps: 3, loop: true },
      stretch: { rowIndex: 4, frames: [0, 1, 2, 3, 4, 5], fps: 4, loop: false, nextState: 'idle' },
      belly_roll: { rowIndex: 5, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: true },
      eat: { rowIndex: 6, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: true },
      swat: { rowIndex: 7, frames: [0, 1, 2, 3, 4, 5], fps: 7, loop: true },
      purr: { rowIndex: 8, frames: [0, 1, 2, 3, 4, 5], fps: 5, loop: true },
      celebrate: { rowIndex: 8, frames: [0, 1, 2, 3, 4, 5, 0, 2, 5], fps: 6, loop: false, nextState: 'idle' },
      confused: { rowIndex: 7, frames: [0, 1, 2, 3, 4, 5], fps: 7, loop: true },
      jump: { rowIndex: 8, frames: [0, 1, 2, 3, 4, 5], fps: 7, loop: false, nextState: 'idle' },
      drag: { rowIndex: 5, frames: [2, 3], fps: 5, loop: true },
      fall: { rowIndex: 5, frames: [2, 3], fps: 7, loop: true },
    },
    autonomousChoices: [
      { state: 'walk', weight: 26, minSec: 3.5, maxSec: 7.5 },
      { state: 'loaf', weight: 20, minSec: 5.0, maxSec: 9.5 },
      { state: 'belly_roll', weight: 14, minSec: 4.0, maxSec: 7.0 },
      { state: 'eat', weight: 12, minSec: 4.5, maxSec: 7.5 },
      { state: 'stretch', weight: 10, minSec: 2.5, maxSec: 3.5 },
      { state: 'purr', weight: 10, minSec: 3.5, maxSec: 6.0 },
      { state: 'idle', weight: 8, minSec: 2.5, maxSec: 5.0 },
    ],
    clickState: 'jump',
    clickJumpVelocity: -460,
    clickMessages: [
      'Tai Lung: *purrs loudly* ❤️',
      'Tai Lung approves.',
      'Tai Lung: Belly rub trap! 🐾',
      'Tai Lung: Mrrrow!',
      'Tai Lung: Loaf mode activated',
      'Tai Lung: Feed me, human.',
    ],
    vscode: {
      typingState: 'loaf',
      confusedState: 'confused',
      confusedMessages: ['Tai Lung swats the bug! 🐾', 'Tai Lung glares at the error...'],
      celebrateState: 'celebrate',
      celebrateJumpVelocity: -320,
      celebrateMessages: ['Tai Lung: ❤️❤️❤️', 'Tai Lung is proud! 🐾'],
    },
  },
};
