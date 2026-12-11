import { SPRITE_FRAME_SIZE, WALK_SPEED_PX_PER_SEC } from '../shared/constants';
import { DisplayMetrics, PetScale, PetState, WalkSpeedPreset } from '../shared/types';

export type FacingDirection = 'left' | 'right';

const GRAVITY = 1900; // px/s^2
const MAX_FALL_SPEED = 1450; // px/s
const JUMP_VELOCITY = -520; // px/s
const RUN_SPEED_MULTIPLIER = 1.85;
const AIR_DRAG = 0.985;
const FLOOR_MARGIN_X = 12;

export class PetPhysics {
  x = 200;
  y = 0;
  vx = 0;
  vy = 0;
  facing: FacingDirection = 'right';
  rotationRad = 0;
  squashX = 1;
  squashY = 1;

  private scale: PetScale = 4;
  private walkSpeedPreset: WalkSpeedPreset = 'normal';
  private display: DisplayMetrics;
  private floorY = 0;
  private minX = 0;
  private maxX = 800;
  private dragTiltTarget = 0;

  constructor(
    display: DisplayMetrics,
    scale: PetScale,
    walkSpeed: WalkSpeedPreset,
    private readonly sizeRatio = 1.0,
    spawnXRatio = 0.72
  ) {
    this.display = display;
    this.scale = scale;
    this.walkSpeedPreset = walkSpeed;
    this.recomputeBounds();
    this.x = Math.round(this.minX + (this.maxX - this.minX) * spawnXRatio);
    this.y = this.floorY;
    this.facing = spawnXRatio > 0.5 ? 'left' : 'right';
  }

  get spriteSize(): number {
    return Math.round(SPRITE_FRAME_SIZE * this.scale * this.sizeRatio);
  }

  get currentFloorY(): number {
    return this.floorY;
  }

  get isGrounded(): boolean {
    return this.y >= this.floorY - 0.5 && this.vy >= 0;
  }

  get walkSpeedPxPerSec(): number {
    return WALK_SPEED_PX_PER_SEC[this.walkSpeedPreset];
  }

  setDisplay(display: DisplayMetrics): void {
    const wasGrounded = this.isGrounded;
    this.display = display;
    this.recomputeBounds();
    this.x = this.clampX(this.x);
    if (wasGrounded) {
      this.y = this.floorY;
    } else if (this.y > this.floorY) {
      this.y = this.floorY;
      this.vy = 0;
    }
  }

  setScale(scale: PetScale): void {
    if (this.scale === scale) return;
    const oldSize = this.spriteSize;
    const centerX = this.x + oldSize / 2;
    const bottomY = this.y + oldSize;
    const wasGrounded = this.isGrounded;

    this.scale = scale;
    this.recomputeBounds();

    const newSize = this.spriteSize;
    this.x = this.clampX(centerX - newSize / 2);
    this.y = wasGrounded ? this.floorY : Math.min(this.floorY, bottomY - newSize);
  }

  setWalkSpeed(preset: WalkSpeedPreset): void {
    this.walkSpeedPreset = preset;
  }

  startJump(velocity = JUMP_VELOCITY): void {
    this.vy = velocity;
    this.squashX = 0.86;
    this.squashY = 1.16;
  }

  setDragPosition(x: number, y: number, deltaX: number): void {
    const size = this.spriteSize;
    const maxScreenX = this.display.bounds.width - size;
    const maxScreenY = this.floorY;
    this.x = Math.max(0, Math.min(maxScreenX, x));
    this.y = Math.max(0, Math.min(maxScreenY, y));
    this.vx = 0;
    this.vy = 0;
    this.dragTiltTarget = Math.max(-0.28, Math.min(0.28, -deltaX * 0.015));
  }

  releaseFromDrag(throwVx: number, throwVy: number): void {
    this.vx = Math.max(-520, Math.min(520, throwVx));
    this.vy = Math.max(-420, Math.min(420, throwVy));
    this.dragTiltTarget = 0;
    if (Math.abs(this.vx) > 25) {
      this.facing = this.vx >= 0 ? 'right' : 'left';
    }
  }

  pickRandomFacing(): void {
    const span = Math.max(1, this.maxX - this.minX);
    const normalizedX = (this.x - this.minX) / span;
    if (normalizedX < 0.15) {
      this.facing = 'right';
    } else if (normalizedX > 0.85) {
      this.facing = 'left';
    } else {
      this.facing = Math.random() < 0.5 ? 'left' : 'right';
    }
  }

  isPointOverCharacter(px: number, py: number, state: PetState): boolean {
    const size = this.spriteSize;
    const padX = size * 0.08;
    const padTop = state === 'sleep' || state === 'loaf' ? size * 0.28 : size * 0.06;
    return (
      px >= this.x + padX &&
      px <= this.x + size - padX &&
      py >= this.y + padTop &&
      py <= this.y + size
    );
  }

  update(dt: number, state: PetState): 'landed' | null {
    const relax = Math.min(1, dt * 14);
    this.squashX += (1 - this.squashX) * relax;
    this.squashY += (1 - this.squashY) * relax;

    const rotTarget = state === 'drag' ? this.dragTiltTarget : 0;
    this.rotationRad += (rotTarget - this.rotationRad) * Math.min(1, dt * 12);
    if (state === 'drag') {
      this.dragTiltTarget *= Math.pow(0.05, dt);
      return null;
    }

    if ((state === 'walk' || state === 'run') && this.isGrounded) {
      const dir = this.facing === 'right' ? 1 : -1;
      const speed =
        state === 'run'
          ? this.walkSpeedPxPerSec * RUN_SPEED_MULTIPLIER
          : this.walkSpeedPxPerSec;
      this.x += dir * speed * dt;

      if (this.x <= this.minX) {
        this.x = this.minX;
        this.facing = 'right';
      } else if (this.x >= this.maxX) {
        this.x = this.maxX;
        this.facing = 'left';
      }
      this.y = this.floorY;
      this.vx = 0;
      this.vy = 0;
      return null;
    }

    if (!this.isGrounded || this.vy < 0 || state === 'fall' || state === 'jump') {
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.pow(AIR_DRAG, dt * 60);

      if (this.x < this.minX) {
        this.x = this.minX;
        this.vx = Math.abs(this.vx) * 0.45;
      } else if (this.x > this.maxX) {
        this.x = this.maxX;
        this.vx = -Math.abs(this.vx) * 0.45;
      }

      if (this.y >= this.floorY) {
        const impactSpeed = this.vy;
        this.y = this.floorY;
        this.vy = 0;
        this.vx = 0;

        const squashAmt = Math.min(0.2, impactSpeed / 4000);
        this.squashX = 1 + squashAmt;
        this.squashY = 1 - squashAmt;
        return 'landed';
      }
    } else {
      this.y = this.floorY;
      this.vx = 0;
      this.vy = 0;
    }

    return null;
  }

  private recomputeBounds(): void {
    const { bounds, workArea } = this.display;
    const size = this.spriteSize;

    const workLeft = workArea.x - bounds.x;
    const workTop = workArea.y - bounds.y;
    const workRight = workLeft + workArea.width;
    const workBottom = workTop + workArea.height;

    this.minX = Math.max(0, workLeft + FLOOR_MARGIN_X);
    this.maxX = Math.max(this.minX, workRight - size - FLOOR_MARGIN_X);
    this.floorY = Math.max(0, workBottom - size);
  }

  private clampX(val: number): number {
    return Math.max(this.minX, Math.min(this.maxX, val));
  }
}
