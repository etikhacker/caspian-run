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
      const rubber = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = rubber.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const tires = ctx.createBufferSource();
      tires.buffer = rubber;
      tires.loop = true;
      this.band = ctx.createBiquadFilter();
      this.band.type = 'bandpass';
      this.band.Q.value = 5;
      this.squeal = ctx.createGain();
      this.squeal.gain.value = 0;
      tires.connect(this.band).connect(this.squeal).connect(ctx.destination);
      tires.start();
      this.nitro.volume = 0.53;
    }
    this.ctx.resume().catch(() => {});
  }
  update(speed, skid = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.band.frequency.setTargetAtTime(650 + 2.6 * speed + 240 * skid, now, 0.07);
    this.squeal.gain.setTargetAtTime(this.enabled ? skid * 0.52 : 0, now, 0.035);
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
