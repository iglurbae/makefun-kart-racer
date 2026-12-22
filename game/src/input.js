// Keyboard + touch input. Held keys are polled each fixed step; one-shot
// actions (item, pause, help, mute, confirm, track pick) are queued as
// pressed-events so a tap between frames is never lost.

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.touch = false;
    this.touchState = { left: false, right: false, up: false, down: false, drift: false, item: false };
    this.tap = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());

    const zones = [
      // [x0,y0,x1,y1, key] in 1280x720 logical space, matching render buttons
      [30, 418, 142, 530, 'left'], [140, 418, 252, 530, 'right'],
      [1028, 418, 1140, 530, 'down'], [1138, 418, 1250, 530, 'up'],
      [452, 602, 548, 698, 'drift'], [732, 602, 828, 698, 'item'],
    ];
    const toLogical = (t) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((t.clientX - rect.left) / rect.width) * 1280,
        y: ((t.clientY - rect.top) / rect.height) * 720,
      };
    };
    const updateTouch = (e) => {
      this.touch = true;
      for (const key of Object.keys(this.touchState)) this.touchState[key] = false;
      for (const t of e.touches) {
        const p = toLogical(t);
        for (const [x0, y0, x1, y1, key] of zones) {
          if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) this.touchState[key] = true;
        }
      }
    };
    canvas.addEventListener('touchstart', (e) => { e.preventDefault(); this.tap = true; updateTouch(e); }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { e.preventDefault(); updateTouch(e); }, { passive: false });
    canvas.addEventListener('touchend', (e) => { e.preventDefault(); updateTouch(e); }, { passive: false });
    canvas.addEventListener('mousedown', () => { this.tap = true; });
  }

  /** Current driving input for one simulation step. */
  drive() {
    const h = this.held, t = this.touchState;
    return {
      left: h.has('ArrowLeft') || h.has('KeyA') || t.left,
      right: h.has('ArrowRight') || h.has('KeyD') || t.right,
      up: h.has('ArrowUp') || h.has('KeyW') || t.up,
      down: h.has('ArrowDown') || h.has('KeyS') || t.down,
      drift: h.has('ShiftLeft') || h.has('ShiftRight') || t.drift,
      item: this.pressed.has('Space') || this.pressed.has('KeyE') || (t.item && !this.itemWasDown),
    };
  }

  /** Call once per rendered frame after consuming pressed/tap. */
  endFrame() {
    this.itemWasDown = this.touchState.item;
    this.pressed.clear();
    this.tap = false;
  }

  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }
}
