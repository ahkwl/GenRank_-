/**
 * Web Audio API 기반 경량 프로시저럴 사운드 엔진 (외부 오디오 파일 불필요)
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, duration = 0.12, type = 'triangle', gainPeak = 0.12, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSelect() {
    this.tone(520, 0.07, 'sine', 0.08);
    this.tone(680, 0.06, 'sine', 0.05, 0.03);
  }

  playPlace() {
    this.tone(240, 0.09, 'triangle', 0.14);
    this.tone(420, 0.11, 'sine', 0.1, 0.04);
  }

  playSpell() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.14, 'sine', 0.08, i * 0.045);
    });
  }

  playFlip() {
    this.tone(330, 0.08, 'triangle', 0.11);
    this.tone(495, 0.1, 'triangle', 0.09, 0.05);
  }

  playCombo() {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this.tone(f, 0.18, 'triangle', 0.11, i * 0.055);
    });
  }

  playWin() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone(f, 0.25, 'triangle', 0.12, i * 0.08);
    });
  }

  playLose() {
    [392.0, 349.23, 311.13, 261.63].forEach((f, i) => {
      this.tone(f, 0.22, 'sawtooth', 0.07, i * 0.1);
    });
  }

  playError() {
    this.tone(170, 0.11, 'sawtooth', 0.08);
  }
}

export const sound = new SoundEngine();
