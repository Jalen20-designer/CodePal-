import { CharacterAnimationConfig, CharacterProfile } from '../shared/characters';
import { PetState } from '../shared/types';

export type StateChangeListener = (next: PetState, prev: PetState) => void;

export interface TransitionOptions {
  force?: boolean;
  restartIfSame?: boolean;
}

export class PetStateMachine {
  private currentState: PetState = 'idle';
  private previousState: PetState = 'idle';
  private frameCursor = 0;
  private frameAccumulatorSec = 0;
  private stateElapsedSec = 0;
  private readonly listeners = new Set<StateChangeListener>();

  constructor(private readonly profile: CharacterProfile) {}

  get state(): PetState {
    return this.currentState;
  }

  get prevState(): PetState {
    return this.previousState;
  }

  get elapsedSec(): number {
    return this.stateElapsedSec;
  }

  get animationConfig(): CharacterAnimationConfig {
    return this.profile.animations[this.currentState] ?? this.profile.animations.idle;
  }

  get currentFrameCol(): number {
    const { frames } = this.animationConfig;
    return frames[this.frameCursor % frames.length];
  }

  onChange(listener: StateChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  canTransition(next: PetState): boolean {
    if (next === this.currentState) return true;
    // Physics interrupts (`drag`, `fall`) restrict arbitrary non-forced AI overrides until landing
    if (this.currentState === 'drag') return next === 'fall' || next === 'idle';
    if (this.currentState === 'fall') return next === 'idle' || next === 'drag';
    if (this.currentState === 'jump') {
      return next === 'idle' || next === 'celebrate' || next === 'drag' || next === 'fall';
    }
    return true;
  }

  transition(requested: PetState, options: TransitionOptions = {}): boolean {
    const { force = false, restartIfSame = false } = options;
    const next: PetState = this.profile.animations[requested] ? requested : 'idle';

    if (next === this.currentState) {
      if (restartIfSame) {
        this.frameCursor = 0;
        this.frameAccumulatorSec = 0;
        this.stateElapsedSec = 0;
      }
      return true;
    }

    if (!force && !this.canTransition(next)) {
      return false;
    }

    const prev = this.currentState;
    this.previousState = prev;
    this.currentState = next;
    this.frameCursor = 0;
    this.frameAccumulatorSec = 0;
    this.stateElapsedSec = 0;

    for (const listener of this.listeners) {
      listener(next, prev);
    }
    return true;
  }

  update(dtSec: number): void {
    this.stateElapsedSec += dtSec;

    const anim = this.animationConfig;
    const frameDuration = 1 / Math.max(1, anim.fps);
    this.frameAccumulatorSec += dtSec;

    while (this.frameAccumulatorSec >= frameDuration) {
      this.frameAccumulatorSec -= frameDuration;
      if (this.frameCursor + 1 < anim.frames.length) {
        this.frameCursor += 1;
      } else if (anim.loop) {
        this.frameCursor = 0;
      } else {
        const next = anim.nextState ?? 'idle';
        this.transition(next, { force: true });
        break;
      }
    }
  }
}
