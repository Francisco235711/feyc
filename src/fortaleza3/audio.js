/**
 * Audio procedural ligero (Web Audio API) para atmósfera de caverna,
 * chisporroteo de luz sobre sombras, disipación, derribo y salida.
 */

export class AbyssAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.burnGain = null;
    this.ambGain = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      this.ctx = ctx;

      // Zumbido subterráneo muy sutil
      const ambOsc = ctx.createOscillator();
      const ambFilter = ctx.createBiquadFilter();
      const ambGain = ctx.createGain();
      ambOsc.type = "triangle";
      ambOsc.frequency.value = 52;
      ambFilter.type = "lowpass";
      ambFilter.frequency.value = 110;
      ambGain.gain.value = this.muted ? 0 : 0.04;
      ambOsc.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(ctx.destination);
      ambOsc.start();
      this.ambGain = ambGain;

      // Ruido blanco filtrado para el chisporroteo al iluminar una sombra
      const bufSize = ctx.sampleRate;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 1400;
      band.Q.value = 2.2;

      const burnGain = ctx.createGain();
      burnGain.gain.value = 0;
      noise.connect(band);
      band.connect(burnGain);
      burnGain.connect(ctx.destination);
      noise.start();
      this.burnGain = burnGain;

      this.initialized = true;
    } catch {
      // Navegador sin soporte Web Audio
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.ambGain) this.ambGain.gain.setTargetAtTime(muted ? 0 : 0.04, now, 0.08);
    if (this.burnGain && muted) this.burnGain.gain.setTargetAtTime(0, now, 0.04);
  }

  /** Modula el chisporroteo continuo según cuánta luz está quemando sombras en este frame. */
  setBurnIntensity(intensity) {
    if (!this.ctx || !this.burnGain) return;
    const target = this.muted ? 0 : Math.min(0.11, intensity * 0.11);
    this.burnGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  /** Sonido al disipar por completo una sombra con la luz. */
  playDissipate() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** Golpe grave cuando una sombra en la oscuridad derriba al jugador. */
  playKnockdown() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.35);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** Acorde luminoso al alcanzar la salida del laberinto. */
  playVictory() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.11, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.44);
    });
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.initialized = false;
    }
  }
}
