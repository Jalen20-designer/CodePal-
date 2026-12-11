import { SPRITE_SOURCE_FRAME_SIZE } from '../shared/constants';

export interface RenderPetParams {
  spriteUrl: string;
  x: number;
  y: number;
  floorY: number;
  drawSize: number;
  rowIndex: number;
  frameCol: number;
  flipX: boolean;
  rotationRad: number;
  squashX: number;
  squashY: number;
}

interface CachedSheet {
  image: HTMLImageElement;
  loaded: boolean;
}

export class SpriteRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sheets = new Map<string, CachedSheet>();
  private viewportWidth = window.innerWidth;
  private viewportHeight = window.innerHeight;
  private dpr = window.devicePixelRatio || 1;

  constructor(private readonly canvas: HTMLCanvasElement, initialUrls: readonly string[]) {
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);

    for (const url of initialUrls) {
      this.loadSheet(url);
    }
  }

  loadSheet(url: string): void {
    if (this.sheets.has(url)) return;
    const entry: CachedSheet = { image: new Image(), loaded: false };
    entry.image.onload = () => {
      entry.loaded = true;
    };
    entry.image.onerror = () => {
      console.error(`[CodePal] Failed to load sprite sheet at ${url}`);
    };
    entry.image.src = url;
    this.sheets.set(url, entry);
  }

  resize(width: number, height: number, dpr: number): void {
    this.viewportWidth = Math.max(1, Math.round(width));
    this.viewportHeight = Math.max(1, Math.round(height));
    this.dpr = Math.max(1, dpr);

    this.canvas.width = Math.round(this.viewportWidth * this.dpr);
    this.canvas.height = Math.round(this.viewportHeight * this.dpr);
    this.canvas.style.width = `${this.viewportWidth}px`;
    this.canvas.style.height = `${this.viewportHeight}px`;

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  clearFrame(): void {
    this.ctx.clearRect(0, 0, this.viewportWidth, this.viewportHeight);
  }

  drawPet(params: RenderPetParams): void {
    const sheet = this.sheets.get(params.spriteUrl);
    if (!sheet || !sheet.loaded) return;

    const ctx = this.ctx;
    const drawSize = params.drawSize;
    const sx = params.frameCol * SPRITE_SOURCE_FRAME_SIZE;
    const sy = params.rowIndex * SPRITE_SOURCE_FRAME_SIZE;

    // Subtle contact shadow anchored to the Dock floor below this pet
    const altitude = Math.max(0, params.floorY - params.y);
    const shadowFactor = Math.max(0.25, 1 - altitude / 420);
    const shadowRadiusX = drawSize * 0.28 * shadowFactor;
    const shadowRadiusY = Math.max(2, drawSize * 0.055 * shadowFactor);
    const shadowCenterX = params.x + drawSize / 2;
    const shadowCenterY = params.floorY + drawSize - 2;

    ctx.save();
    ctx.fillStyle = `rgba(12, 16, 28, ${(0.22 * shadowFactor).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(shadowCenterX, shadowCenterY, shadowRadiusX, shadowRadiusY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp vector sprite draw pivoted at bottom-center so paws/feet stay grounded
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const pivotX = Math.round(params.x + drawSize / 2);
    const pivotY = Math.round(params.y + drawSize);
    ctx.translate(pivotX, pivotY);

    if (params.rotationRad !== 0) {
      ctx.rotate(params.rotationRad);
    }

    const scaleX = (params.flipX ? -1 : 1) * params.squashX;
    const scaleY = params.squashY;
    if (scaleX !== 1 || scaleY !== 1) {
      ctx.scale(scaleX, scaleY);
    }

    ctx.drawImage(
      sheet.image,
      sx,
      sy,
      SPRITE_SOURCE_FRAME_SIZE,
      SPRITE_SOURCE_FRAME_SIZE,
      -drawSize / 2,
      -drawSize,
      drawSize,
      drawSize
    );

    ctx.restore();
  }
}
