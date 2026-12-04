const STEP = 1 / 60;
const MAX_STEPS = 8;
const FRAME_MS = 1000 / 60;

// Rendering may skip frames. Physics, cooldowns and attacks run at a fixed rate.
export class GameLoop {
  constructor(step, draw) {
    this.step = step;
    this.draw = draw;
    this.running = false;
    this.frame = this.frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = null;
    this.nextPaint = null;
    this.bank = 0;
    this.request = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.request);
  }

  frame(now) {
    if (!this.running) return;
    if (this.last === null) this.last = now;
    this.bank = Math.min(this.bank + (now - this.last) / 1000, STEP * MAX_STEPS);
    this.last = now;
    while (this.bank >= STEP && this.running) {
      this.bank -= STEP;
      this.step(STEP);
    }
    if (!this.running) return;
    // On high refresh rate screens keep the power budget at roughly 60 FPS.
    if (this.nextPaint === null || now + .7 >= this.nextPaint) {
      const next = (this.nextPaint ?? now) + FRAME_MS;
      this.nextPaint = next < now ? now + FRAME_MS : next;
      this.draw(now, this.bank / STEP);
    }
    if (this.running) this.request = requestAnimationFrame(this.frame);
  }
}
