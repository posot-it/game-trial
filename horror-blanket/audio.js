// Web Audio 절차적 사운드 엔진 (외부 파일 없음) — 2.5D 버전에서 그대로 옮김
export class CinematicAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.muffle = null;
    this.ambientGain = null;
    this.started = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    this.muffle = this.ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 18000;

    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.92 : 0;

    this.muffle.connect(this.master);
    this.master.connect(this.ctx.destination);
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(flag ? 0.92 : 0, this.ctx.currentTime, 0.08);
    }
  }

  // 이불 속에서는 소리가 먹먹하게
  setMuffled(flag) {
    if (!this.muffle || !this.ctx) return;
    this.muffle.frequency.setTargetAtTime(flag ? 380 : 18000, this.ctx.currentTime, 0.24);
  }

  startAmbience() {
    if (!this.ctx || this.started) return;
    this.started = true;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.048;

    // 냉장고 / 보일러 험
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 110;
    osc.connect(flt);
    flt.connect(this.ambientGain);

    // 도시의 밤 바람 노이즈
    const bufLen = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const wind = this.ctx.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    const wFlt = this.ctx.createBiquadFilter();
    wFlt.type = 'bandpass';
    wFlt.frequency.value = 260;
    wFlt.Q.value = 0.9;
    const wGain = this.ctx.createGain();
    wGain.gain.value = 0.028;
    wind.connect(wFlt);
    wFlt.connect(wGain);
    wGain.connect(this.ambientGain);

    this.ambientGain.connect(this.muffle);
    osc.start();
    wind.start();
  }

  triggerSilence(sec = 4) {
    if (!this.ambientGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.setTargetAtTime(0.001, now, 0.08);
    this.ambientGain.gain.setTargetAtTime(0.048, now + sec, 0.45);
  }

  noiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  playRustle() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.28);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(620, now);
    flt.frequency.exponentialRampToValueAtTime(220, now + 0.26);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(now);
  }

  playHeartbeat(intensity, underBlanket) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [0, 0.18].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 64 : 54, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.12);
      const boost = underBlanket ? 1.25 : 1.0;
      const vol = (0.08 + intensity * 0.22) * (i === 0 ? 1 : 0.68) * boost;
      g.gain.setValueAtTime(vol, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(g); g.connect(this.master);
      osc.start(now + offset); osc.stop(now + offset + 0.18);
    });
  }

  tone(type, f0, f1, t0, dur, vol, dest = this.muffle, ramp = 'exp') {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (ramp === 'exp') osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur * 0.8);
    else osc.frequency.linearRampToValueAtTime(f1, t0 + dur * 0.9);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(dest);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  playCue(type) {
    if (!this.ctx || !this.enabled) return;
    if (type === 'silence') { this.triggerSilence(4); return; }
    const now = this.ctx.currentTime;

    if (type === 'handle') {
      [0, 0.17].forEach(o => this.tone('square', 240, 92, now + o, 0.1, 0.08));
    } else if (type === 'knock') {
      [0, 0.36, 0.72].forEach(o => this.tone('triangle', 340, 108, now + o, 0.11, 0.24));
    } else if (type === 'thud' || type === 'step') {
      const n = type === 'thud' ? 2 : 3;
      for (let i = 0; i < n; i++) this.tone('sine', 84, 28, now + i * 0.56, 0.26, 0.32);
    } else if (type === 'click') {
      this.tone('square', 980, 980, now, 0.03, 0.06);
    } else if (type === 'creak') {
      this.tone('sawtooth', 145, 108, now, 0.4, 0.045, this.muffle, 'lin');
    } else if (type === 'breath' || type === 'static') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(0.9);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = type === 'breath' ? 540 : 1900;
      flt.Q.value = type === 'breath' ? 1.8 : 0.7;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(type === 'breath' ? 0.24 : 0.08, now + 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      src.connect(flt); flt.connect(g); g.connect(this.master);
      src.start(now);
    }
  }

  playScare() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [88, 95, 190].forEach(f => this.tone('sawtooth', f, f * 0.4, now, 0.9, 0.16, this.master));
  }
}
