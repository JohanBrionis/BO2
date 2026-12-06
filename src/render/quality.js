export const QUALITY = Object.freeze({
  low: { label: 'Rendimiento', pixels: 195_000, dpr: 1, particles: 5, details: false },
  medium: { label: 'Equilibrada', pixels: 560_000, dpr: 1.12, particles: 8, details: true },
  high: { label: 'Alta', pixels: 1_330_000, dpr: 1.4, particles: 12, details: true, surfaces: true }
});

const LEVELS = ['low', 'medium', 'high'];

export class FrameBudget {
  constructor(lowPower) {
    this.intervals = new Float32Array(128);
    this.lowPower = lowPower;
    this.configure('auto');
  }

  configure(mode) {
    this.mode = mode;
    this.level = mode === 'auto' ? Number(!this.lowPower) : Math.max(0, LEVELS.indexOf(mode));
    this.factor = this.lowPower && mode === 'auto' ? .9 : 1;
    this.weakSeconds = 0;
    this.strongSeconds = 0;
    this.reset();
  }

  get profile() { return QUALITY[LEVELS[this.level]]; }

  reset() { this.frames = 0; this.start = this.previous = null; }

  frame(now) {
    if (this.start === null) {
      this.start = this.previous = now;
      return null;
    }
    this.intervals[this.frames % this.intervals.length] = now - this.previous;
    this.previous = now;
    this.frames++;
    const elapsed = now - this.start;
    if (elapsed < 1000) return null;
    const fps = Math.round(this.frames * 1000 / elapsed);
    const samples = this.intervals.subarray(0, Math.min(this.frames, this.intervals.length));
    const p95 = Math.round(samples.sort()[Math.ceil(samples.length * .95) - 1]);
    this.frames = 0;
    this.start = now;
    let changed = false;
    if (this.mode === 'auto') {
      this.weakSeconds = (fps < 28 || p95 > 55) ? this.weakSeconds + 1 : 0;
      this.strongSeconds = fps > 53 && p95 < 28 ? this.strongSeconds + 1 : 0;
      if (this.weakSeconds >= 2) {
        if (this.factor > .69) {
          this.factor = Math.max(.68, this.factor - .12);
          changed = true;
        } else if (this.level > 0) {
          this.level--;
          this.factor = .92;
          changed = true;
        }
        this.weakSeconds = 0;
      } else if (this.strongSeconds >= 9) {
        if (this.factor < 1) {
          this.factor = Math.min(1, this.factor + .07);
          changed = true;
        } else if (this.level < (this.lowPower ? 0 : 2)) {
          this.level++;
          this.factor = .88;
          changed = true;
        }
        this.strongSeconds = 0;
      }
    }
    return { fps, p95, changed };
  }

  scale(width, height, deviceRatio) {
    return Math.min(deviceRatio, this.profile.dpr, Math.sqrt(this.profile.pixels / (width * height))) * this.factor;
  }
}
