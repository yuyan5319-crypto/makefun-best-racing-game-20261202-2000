// Keyboard and mouse input. Keys are tracked as a live set so the game
// reads "held" state each frame; clicks are delivered as events with
// canvas coordinates for the title screen's buttons.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clicks = [];
    this.anyKey = false;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.anyKey = true;
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.clicks.push({
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      });
    });
  }

  held(...names) {
    return names.some((n) => this.keys.has(n));
  }

  /** Driving input for the player car, from arrows or WASD. */
  drive() {
    const up = this.held('arrowup', 'w');
    const down = this.held('arrowdown', 's');
    const left = this.held('arrowleft', 'a');
    const right = this.held('arrowright', 'd');
    return {
      throttle: up ? 1 : down ? -1 : 0,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
      drift: this.held(' '),
    };
  }

  /** Take and clear the click queue. */
  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  consumeKey(name) {
    const hit = this.keys.has(name);
    if (hit) this.keys.delete(name);
    return hit;
  }
}
