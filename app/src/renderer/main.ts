import { CHARACTER_PROFILES, CharacterProfile, PET_IDS } from '../shared/characters';
import { PetSettings } from '../shared/types';
import { PetBehaviorController } from './behavior';
import { PetPhysics } from './physics';
import { SpeechBubble } from './speech-bubble';
import { SpriteRenderer } from './sprite-renderer';
import { PetStateMachine } from './state-machine';

const DRAG_THRESHOLD_PX = 6;

interface PetEntity {
  profile: CharacterProfile;
  fsm: PetStateMachine;
  physics: PetPhysics;
  bubble: SpeechBubble;
  behavior: PetBehaviorController;
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement | null;
  const bubbleLayer = document.getElementById('bubble-layer');

  if (!canvas || !bubbleLayer) {
    throw new Error('Missing required renderer DOM elements');
  }

  const initial = await window.codepal.getInitialState();
  let settings: PetSettings = initial.settings;

  const spriteUrls = PET_IDS.map((id) => CHARACTER_PROFILES[id].spriteUrl);
  const renderer = new SpriteRenderer(canvas, spriteUrls);

  // Draw order array (last element renders in front and wins hit-testing first)
  const entities: PetEntity[] = PET_IDS.map((id) => {
    const profile = CHARACTER_PROFILES[id];
    const fsm = new PetStateMachine(profile);
    const physics = new PetPhysics(
      initial.display,
      settings.scale,
      settings.walkSpeed,
      profile.sizeRatio,
      profile.spawnXRatio
    );
    const bubble = new SpeechBubble(bubbleLayer);
    const behavior = new PetBehaviorController(profile, fsm, physics, bubble, settings);
    return { profile, fsm, physics, bubble, behavior };
  });

  function getActiveEntities(): PetEntity[] {
    return entities.filter((e) => settings.enabledPets[e.profile.id]);
  }

  function getPrimaryBubbleSpeaker(active: PetEntity[]): PetEntity | null {
    const human = active.find((e) => e.profile.id === 'human');
    return human ?? active[0] ?? null;
  }

  function bringToFront(entity: PetEntity): void {
    const idx = entities.indexOf(entity);
    if (idx >= 0 && idx < entities.length - 1) {
      entities.splice(idx, 1);
      entities.push(entity);
    }
  }

  function hitTestTopPet(px: number, py: number): PetEntity | null {
    const active = getActiveEntities();
    for (let i = active.length - 1; i >= 0; i -= 1) {
      const entity = active[i];
      if (entity.physics.isPointOverCharacter(px, py, entity.fsm.state)) {
        return entity;
      }
    }
    return null;
  }

  // Sync Tray "Sleep Now / Wake Up" label whenever all active pets sleep/wake
  let lastReportedSleeping = false;
  function syncSleepStatusToMain(): void {
    const active = getActiveEntities();
    const allSleeping = active.length > 0 && active.every((e) => e.fsm.state === 'sleep');
    if (allSleeping !== lastReportedSleeping) {
      lastReportedSleeping = allSleeping;
      window.codepal.reportState(allSleeping ? 'sleep' : 'idle');
    }
  }

  for (const entity of entities) {
    entity.fsm.onChange(() => {
      syncSleepStatusToMain();
    });
  }

  // Pointer & click-through state
  let isHovering = false;
  let activePointerEntity: PetEntity | null = null;
  let isDragging = false;
  let cursorX = -1;
  let cursorY = -1;
  let pressStartX = 0;
  let pressStartY = 0;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let lastPointerTime = 0;
  let smoothedVx = 0;
  let smoothedVy = 0;

  function updateClickThrough(hoverNow: boolean): void {
    const shouldCapture = hoverNow || isDragging;
    if (shouldCapture !== isHovering) {
      isHovering = shouldCapture;
      window.codepal.setIgnoreMouseEvents(!shouldCapture);
    }
    if (isDragging) {
      document.body.style.cursor = 'grabbing';
    } else if (hoverNow) {
      document.body.style.cursor = 'grab';
    } else {
      document.body.style.cursor = 'default';
    }
  }

  window.addEventListener('mousemove', (e: MouseEvent) => {
    const px = e.clientX;
    const py = e.clientY;
    cursorX = px;
    cursorY = py;
    const now = performance.now();

    for (const entity of getActiveEntities()) {
      entity.behavior.onMouseActivity();
    }

    if (activePointerEntity) {
      const distFromStart = Math.hypot(px - pressStartX, py - pressStartY);
      if (!isDragging && distFromStart >= DRAG_THRESHOLD_PX) {
        isDragging = true;
        bringToFront(activePointerEntity);
        activePointerEntity.behavior.onDragStart();
        updateClickThrough(true);
      }

      if (isDragging) {
        const dtSec = Math.max(0.004, (now - lastPointerTime) / 1000);
        const dx = px - lastPointerX;
        const dy = py - lastPointerY;
        const instVx = dx / dtSec;
        const instVy = dy / dtSec;
        smoothedVx = smoothedVx * 0.55 + instVx * 0.45;
        smoothedVy = smoothedVy * 0.55 + instVy * 0.45;

        activePointerEntity.physics.setDragPosition(px - dragOffsetX, py - dragOffsetY, dx);
        lastPointerX = px;
        lastPointerY = py;
        lastPointerTime = now;
        return;
      }
    }

    updateClickThrough(hitTestTopPet(px, py) !== null);
  });

  window.addEventListener('mousedown', (e: MouseEvent) => {
    if (e.button !== 0) return;
    const px = e.clientX;
    const py = e.clientY;
    const target = hitTestTopPet(px, py);
    if (!target) return;

    activePointerEntity = target;
    isDragging = false;
    pressStartX = px;
    pressStartY = py;
    dragOffsetX = px - target.physics.x;
    dragOffsetY = py - target.physics.y;
    lastPointerX = px;
    lastPointerY = py;
    lastPointerTime = performance.now();
    smoothedVx = 0;
    smoothedVy = 0;
    updateClickThrough(true);
  });

  const endPointerInteraction = (e?: MouseEvent) => {
    if (!activePointerEntity) return;
    const entity = activePointerEntity;
    const wasDragging = isDragging;
    activePointerEntity = null;
    isDragging = false;

    if (wasDragging) {
      entity.behavior.onDragRelease(smoothedVx * 0.45, smoothedVy * 0.35);
    } else {
      bringToFront(entity);
      entity.behavior.onClick();
    }

    if (e) {
      updateClickThrough(hitTestTopPet(e.clientX, e.clientY) !== null);
    } else {
      updateClickThrough(false);
    }
  };

  window.addEventListener('mouseup', endPointerInteraction);

  window.addEventListener('blur', () => {
    if (isDragging) {
      endPointerInteraction();
    } else {
      activePointerEntity = null;
      updateClickThrough(false);
    }
  });

  document.addEventListener('mouseleave', () => {
    if (!isDragging) {
      updateClickThrough(false);
    }
  });

  window.addEventListener('resize', () => {
    renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  });

  // Main-process IPC subscriptions
  window.codepal.onSettingsChanged((nextSettings) => {
    settings = nextSettings;
    for (const entity of entities) {
      entity.behavior.updateSettings(nextSettings);
      if (!nextSettings.enabledPets[entity.profile.id]) {
        entity.bubble.hide();
        if (activePointerEntity === entity) {
          activePointerEntity = null;
          isDragging = false;
        }
      }
    }
    syncSleepStatusToMain();
  });

  window.codepal.onDisplayChanged((display) => {
    for (const entity of entities) {
      entity.physics.setDisplay(display);
    }
    renderer.resize(display.bounds.width, display.bounds.height, display.scaleFactor);
  });

  window.codepal.onVSCodeEvent((msg) => {
    const active = getActiveEntities();
    const speaker = getPrimaryBubbleSpeaker(active);
    for (const entity of active) {
      entity.behavior.handleVSCodeEvent(msg, entity === speaker);
    }
  });

  window.codepal.onPetCommand((cmd) => {
    const active = getActiveEntities();
    const speaker = getPrimaryBubbleSpeaker(active);
    for (const entity of active) {
      entity.behavior.handleCommand(cmd, entity === speaker);
    }
  });

  window.codepal.onGlobalCursorMoved((pos) => {
    cursorX = pos.x;
    cursorY = pos.y;
    for (const entity of getActiveEntities()) {
      entity.behavior.onMouseActivity();
    }
  });

  // Main requestAnimationFrame loop
  let lastFrameMs = performance.now();

  function tick(nowMs: number): void {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    const active = getActiveEntities();

    for (const entity of active) {
      entity.behavior.update(dt);
      const physicsEvent = entity.physics.update(dt, entity.fsm.state);
      if (physicsEvent === 'landed') {
        entity.behavior.onLanded();
      }
      entity.fsm.update(dt);
    }

    // Keep click-through accurate even if a pet walks under/away from a stationary cursor
    if (!isDragging && cursorX >= 0 && cursorY >= 0) {
      updateClickThrough(hitTestTopPet(cursorX, cursorY) !== null);
    }

    renderer.clearFrame();
    for (const entity of active) {
      const anim = entity.fsm.animationConfig;
      const shouldFlip =
        entity.physics.facing === 'left' &&
        (entity.profile.flipWhenFacingLeft === 'all-directional' ||
          entity.fsm.state === 'walk' ||
          entity.fsm.state === 'run');

      renderer.drawPet({
        spriteUrl: entity.profile.spriteUrl,
        x: entity.physics.x,
        y: entity.physics.y,
        floorY: entity.physics.currentFloorY,
        drawSize: entity.physics.spriteSize,
        rowIndex: anim.rowIndex,
        frameCol: entity.fsm.currentFrameCol,
        flipX: shouldFlip,
        rotationRad: entity.physics.rotationRad,
        squashX: entity.physics.squashX,
        squashY: entity.physics.squashY,
      });

      entity.bubble.updatePosition(
        entity.physics.x,
        entity.physics.y,
        entity.physics.spriteSize,
        window.innerWidth
      );
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
}

void bootstrap();
