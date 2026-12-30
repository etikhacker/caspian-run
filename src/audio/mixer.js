// Audio is initialized only after a user gesture. No remote requests or keys.
export class Mixer {
  enabled = true;
  nitro = new Audio(new URL('../../assets/nitro.mp3', import.meta.url));
  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.motor = ctx.createOscillator();
      this.motor.type = 'triangle';
      this.level = ctx.createGain();
      this.level.gain.value = 0;
      this.motor.connect(this.level).connect(ctx.destination);
      this.motor.start();
      this.nitro.volume = 0.53;
    }
    this.ctx.resume().catch(() => {});
  }
  update(speed) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.level.gain.setTargetAtTime(this.enabled && speed > 0 ? 0.048 : 0, now, 0.05);
    this.motor.frequency.setTargetAtTime(36 + speed * 0.42, now, 0.08);
  }
  stop() {
    this.update(0);
    this.nitro.pause();
  }
  event(type) {
    if (!this.enabled || !this.ctx) return;
    if (type === 'boost') {
      this.nitro.currentTime = 0;
      this.nitro.play().catch(() => this.event('start'));
      return;
    }
    const [a, b, d] = {
      hit: [138, 27, 0.3],
      drop: [500, 1360, 0.2],
      learn: [510, 204, 0.14],
      start: [154, 680, 0.22],
    }[type];
    const ctx = this.ctx,
      t = ctx.currentTime,
      osc = ctx.createOscillator(),
      vol = ctx.createGain();
    osc.type = type === 'hit' ? 'sawtooth' : 'sine';
    osc.frequency.value = a;
    osc.frequency.exponentialRampToValueAtTime(b, t + d);
    vol.gain.value = 0.09;
    vol.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(vol).connect(ctx.destination);
    osc.start();
    osc.stop(t + d);
  }
}
