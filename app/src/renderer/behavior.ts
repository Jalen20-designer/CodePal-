import { CharacterProfile } from '../shared/characters';
import { PetCommand, PetSettings, PetState, VSCodeBridgeMessage } from '../shared/types';
import { PetPhysics } from './physics';
import { SpeechBubble } from './speech-bubble';
import { PetStateMachine } from './state-machine';

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function randomRange(minSec: number, maxSec: number): number {
  return minSec + Math.random() * (maxSec - minSec);
}

export class PetBehaviorController {
  // Stagger initial decision timer so multiple pets move organically instead of in lockstep
  private nextDecisionInSec = randomRange(1.5, 6.5);
  private lastActivityMs = Date.now();
  private vscodeHoldUntilMs = 0;
  private lastConfusedBubbleMs = 0;
  private lastCelebrateBubbleMs = 0;
  private sleepAfterMinutes: number;
  private readonly autonomousStateSet: ReadonlySet<PetState>;

  constructor(
    private readonly profile: CharacterProfile,
    private readonly fsm: PetStateMachine,
    private readonly physics: PetPhysics,
    private readonly bubble: SpeechBubble,
    settings: PetSettings
  ) {
    this.sleepAfterMinutes = settings.sleepAfterMinutes;
    this.autonomousStateSet = new Set(profile.autonomousChoices.map((c) => c.state));
  }

  updateSettings(settings: PetSettings): void {
    this.sleepAfterMinutes = settings.sleepAfterMinutes;
    this.physics.setScale(settings.scale);
    this.physics.setWalkSpeed(settings.walkSpeed);
  }

  onMouseActivity(): void {
    this.lastActivityMs = Date.now();
    if (this.fsm.state === 'sleep') {
      this.wakeUp();
    }
  }

  onClick(): void {
    this.lastActivityMs = Date.now();
    if (this.fsm.state === 'drag' || this.fsm.state === 'fall') return;

    this.physics.startJump(this.profile.clickJumpVelocity);
    this.fsm.transition(this.profile.clickState, { force: true, restartIfSame: true });
    this.bubble.show(pickRandom(this.profile.clickMessages), 3200);
    this.nextDecisionInSec = randomRange(2.5, 5.5);
  }

  onDragStart(): void {
    this.lastActivityMs = Date.now();
    this.vscodeHoldUntilMs = 0;
    this.bubble.hide();
    this.fsm.transition('drag', { force: true });
  }

  onDragRelease(throwVx: number, throwVy: number): void {
    this.lastActivityMs = Date.now();
    this.physics.releaseFromDrag(throwVx, throwVy);
    if (this.physics.isGrounded && throwVy >= 0) {
      this.fsm.transition('idle', { force: true });
    } else {
      this.fsm.transition('fall', { force: true });
    }
    this.nextDecisionInSec = randomRange(2.5, 5.5);
  }

  onLanded(): void {
    if (this.fsm.state === 'fall' || this.fsm.state === 'jump') {
      this.fsm.transition('idle', { force: true });
      this.nextDecisionInSec = randomRange(2.5, 5.5);
    }
  }

  handleCommand(cmd: PetCommand, allowSpeechBubble = true): void {
    switch (cmd.type) {
      case 'sleep-now':
        this.vscodeHoldUntilMs = 0;
        this.bubble.hide();
        this.fsm.transition('sleep', { force: true });
        break;
      case 'wake-up':
        this.lastActivityMs = Date.now();
        this.wakeUp();
        break;
      case 'toggle-sleep':
        if (this.fsm.state === 'sleep') {
          this.lastActivityMs = Date.now();
          this.wakeUp();
        } else {
          this.vscodeHoldUntilMs = 0;
          this.bubble.hide();
          this.fsm.transition('sleep', { force: true });
        }
        break;
      case 'celebrate':
        this.lastActivityMs = Date.now();
        this.triggerCelebrate(
          cmd.message ?? pickRandom(this.profile.vscode.celebrateMessages),
          allowSpeechBubble
        );
        break;
    }
  }

  handleVSCodeEvent(msg: VSCodeBridgeMessage, allowSpeechBubble: boolean): void {
    if (this.fsm.state === 'drag' || this.fsm.state === 'fall') return;

    const now = Date.now();
    const reactions = this.profile.vscode;

    switch (msg.event) {
      case 'typing': {
        this.lastActivityMs = now;
        this.vscodeHoldUntilMs = now + 3500;
        if (this.fsm.state !== 'celebrate') {
          this.fsm.transition(reactions.typingState, { force: this.fsm.state === 'sleep' });
        }
        break;
      }
      case 'confused': {
        this.lastActivityMs = now;
        this.vscodeHoldUntilMs = now + 4200;
        this.fsm.transition(reactions.confusedState, { force: this.fsm.state === 'sleep' });
        if (allowSpeechBubble && now - this.lastConfusedBubbleMs > 12_000) {
          this.lastConfusedBubbleMs = now;
          const errCount = msg.meta?.errorCount;
          const text =
            this.profile.kind === 'human' && typeof errCount === 'number' && errCount > 0
              ? `${errCount} error${errCount === 1 ? '' : 's'} detected...`
              : pickRandom(reactions.confusedMessages);
          this.bubble.show(text, 2800);
        }
        break;
      }
      case 'celebrate': {
        this.lastActivityMs = now;
        const text =
          this.profile.kind === 'human' && msg.meta?.detail
            ? msg.meta.detail
            : pickRandom(reactions.celebrateMessages);
        this.triggerCelebrate(text, allowSpeechBubble);
        break;
      }
      case 'sleep': {
        this.vscodeHoldUntilMs = 0;
        this.bubble.hide();
        if (this.fsm.state !== 'sleep') {
          this.fsm.transition('sleep', { force: true });
        }
        break;
      }
      case 'active': {
        this.lastActivityMs = now;
        if (this.fsm.state === 'sleep') {
          this.wakeUp();
        }
        break;
      }
    }
  }

  update(dt: number): void {
    const now = Date.now();
    const state = this.fsm.state;

    // 1. Local inactivity auto-sleep timer
    if (
      this.sleepAfterMinutes > 0 &&
      state !== 'sleep' &&
      state !== 'drag' &&
      state !== 'fall' &&
      now >= this.vscodeHoldUntilMs
    ) {
      const idleMs = now - this.lastActivityMs;
      if (idleMs >= this.sleepAfterMinutes * 60_000) {
        this.fsm.transition('sleep', { force: true });
        return;
      }
    }

    // 2. Return from timed VS Code states once hold expires
    if (
      (state === 'typing' || state === 'confused') &&
      now >= this.vscodeHoldUntilMs
    ) {
      this.fsm.transition('idle', { force: true });
      this.nextDecisionInSec = randomRange(2.5, 5.5);
      return;
    }

    // 3. Autonomous idle behavior scheduler tailored to this character
    if (this.autonomousStateSet.has(state) && now >= this.vscodeHoldUntilMs) {
      this.nextDecisionInSec -= dt;
      if (this.nextDecisionInSec <= 0) {
        this.pickNextAutonomousBehavior();
      }
    }
  }

  private wakeUp(): void {
    if (this.fsm.state === 'sleep') {
      this.fsm.transition('idle', { force: true });
      this.nextDecisionInSec = randomRange(2.0, 5.0);
    }
  }

  private triggerCelebrate(message: string, allowSpeechBubble: boolean): void {
    const now = Date.now();
    this.vscodeHoldUntilMs = now + 2200;
    if (this.physics.isGrounded) {
      this.physics.startJump(this.profile.vscode.celebrateJumpVelocity);
    }
    this.fsm.transition(this.profile.vscode.celebrateState, {
      force: true,
      restartIfSame: true,
    });
    if (allowSpeechBubble && now - this.lastCelebrateBubbleMs > 4000) {
      this.lastCelebrateBubbleMs = now;
      this.bubble.show(message, 2800);
    }
    this.nextDecisionInSec = randomRange(3.0, 6.0);
  }

  private pickNextAutonomousBehavior(): void {
    const current = this.fsm.state;
    const choices = this.profile.autonomousChoices;

    const weighted = choices.map((c) => ({
      ...c,
      effectiveWeight: c.state === current ? Math.max(3, Math.round(c.weight * 0.35)) : c.weight,
    }));

    const totalWeight = weighted.reduce((sum, w) => sum + w.effectiveWeight, 0);
    let roll = Math.random() * totalWeight;
    let chosen = weighted[0];
    for (const item of weighted) {
      roll -= item.effectiveWeight;
      if (roll <= 0) {
        chosen = item;
        break;
      }
    }

    if (chosen.state === 'walk' || chosen.state === 'run') {
      this.physics.pickRandomFacing();
    }

    this.fsm.transition(chosen.state, { restartIfSame: false });
    this.nextDecisionInSec = randomRange(chosen.minSec, chosen.maxSec);
  }
}
