export class SpeechBubble {
  private readonly container: HTMLDivElement;
  private readonly textEl: HTMLSpanElement;
  private hideTimer: number | null = null;
  private visible = false;

  constructor(layer: HTMLElement) {
    this.container = document.createElement('div');
    this.container.className = 'speech-bubble hidden';
    this.container.setAttribute('aria-hidden', 'true');

    this.textEl = document.createElement('span');
    this.container.appendChild(this.textEl);
    layer.appendChild(this.container);
  }

  show(message: string, durationMs = 3200): void {
    this.textEl.textContent = message;
    this.container.classList.remove('hidden');
    this.container.setAttribute('aria-hidden', 'false');
    this.visible = true;

    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
    }
    this.hideTimer = window.setTimeout(() => {
      this.hide();
    }, durationMs);
  }

  hide(): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    this.visible = false;
    this.container.classList.add('hidden');
    this.container.setAttribute('aria-hidden', 'true');
  }

  updatePosition(petX: number, petY: number, petSize: number, viewportWidth: number): void {
    if (!this.visible) return;

    const bubbleWidth = this.container.offsetWidth || 140;
    const bubbleHeight = this.container.offsetHeight || 34;

    const centerX = petX + petSize / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(viewportWidth - bubbleWidth - 12, centerX - bubbleWidth / 2)
    );
    const clampedTop = Math.max(12, petY - bubbleHeight - 10);

    this.container.style.left = `${Math.round(clampedLeft)}px`;
    this.container.style.top = `${Math.round(clampedTop)}px`;
  }
}
