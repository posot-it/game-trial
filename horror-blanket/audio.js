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

  // 헤드폰 방향감: 듣는 사람(카메라) 위치·방향
  setListener(pos, fwd) {
    if (!this.ctx) return;
    const L = this.ctx.listener;
    const t = this.ctx.currentTime;
    if (L.positionX) {
      L.positionX.setTargetAtTime(pos.x, t, 0.05); L.positionY.setTargetAtTime(pos.y, t, 0.05); L.positionZ.setTargetAtTime(pos.z, t, 0.05);
      L.forwardX.setTargetAtTime(fwd.x, t, 0.05); L.forwardY.setTargetAtTime(fwd.y, t, 0.05); L.forwardZ.setTargetAtTime(fwd.z, t, 0.05);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else {
      L.setPosition(pos.x, pos.y, pos.z);
      L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }
  }

  makePanner(pos) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 1.2;
    p.rolloffFactor = 0.8;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(this.muffle);
    return p;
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

  tone(type, f0, f1, t0, dur, vol, dest = this.cueDest || this.muffle, ramp = 'exp') {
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

  playCue(type, pos) {
    if (!this.ctx || !this.enabled) return;
    this.cueDest = pos ? this.makePanner(pos) : this.muffle;
    try { this.cueBody(type); } finally { this.cueDest = null; }
  }

  cueBody(type) {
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
      this.tone('sawtooth', 145, 108, now, 0.4, 0.045, this.cueDest, 'lin');
    } else if (type === 'vibe') {
      // 휴대폰 진동 (부-웅 x3)
      [0, 0.55, 1.1].forEach(o => {
        const osc = this.ctx.createOscillator();
        const am = this.ctx.createOscillator();
        const amGain = this.ctx.createGain();
        const g = this.ctx.createGain();
        osc.type = 'square'; osc.frequency.value = 150;
        am.frequency.value = 32; amGain.gain.value = 0.03;
        am.connect(amGain); amGain.connect(g.gain);
        g.gain.setValueAtTime(0.04, now + o);
        g.gain.setValueAtTime(0.0001, now + o + 0.38);
        const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
        osc.connect(lp); lp.connect(g); g.connect(this.cueDest);
        osc.start(now + o); am.start(now + o); osc.stop(now + o + 0.4); am.stop(now + o + 0.4);
      });
    } else if (type === 'doorlock') {
      // 삐- 삐- 삐- 삐- ... 삐비빅(틀림)
      [0, 0.32, 0.6, 0.9].forEach(o => this.tone('square', 1480, 1480, now + o, 0.09, 0.035));
      [1.5, 1.62, 1.74].forEach(o => this.tone('square', 620, 600, now + o, 0.1, 0.05));
    } else if (type === 'wet') {
      // 젖은 맨발 소리
      [0, 0.7, 1.35].forEach(o => {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer(0.18);
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass'; flt.Q.value = 3;
        flt.frequency.setValueAtTime(900, now + o);
        flt.frequency.exponentialRampToValueAtTime(260, now + o + 0.15);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.2, now + o);
        g.gain.exponentialRampToValueAtTime(0.001, now + o + 0.17);
        src.connect(flt); flt.connect(g); g.connect(this.cueDest);
        src.start(now + o);
        this.tone('sine', 70, 40, now + o, 0.12, 0.12);
      });
    } else if (type === 'draft') {
      // 세게 부는 찬바람
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(3);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass'; flt.Q.value = 1.2;
      flt.frequency.setValueAtTime(300, now);
      flt.frequency.linearRampToValueAtTime(900, now + 1.4);
      flt.frequency.linearRampToValueAtTime(250, now + 2.9);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 1.2);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.95);
      src.connect(flt); flt.connect(g); g.connect(this.cueDest);
      src.start(now);
    } else if (type === 'birds') {
      // 너무 이른 새소리 + 알람
      for (let i = 0; i < 7; i++) {
        const o = i * 0.42 + Math.random() * 0.1;
        const f = 2600 + Math.random() * 900;
        this.tone('sine', f, f * 1.35, now + o, 0.09, 0.05, this.cueDest, 'lin');
        this.tone('sine', f * 1.2, f * 0.9, now + o + 0.1, 0.08, 0.04, this.cueDest, 'lin');
      }
      [0, 0.25, 0.5, 1.2, 1.45, 1.7].forEach(o => this.tone('triangle', 880, 880, now + o, 0.14, 0.06));
    } else if (type === 'gasp') {
      // 참았던 숨을 터뜨림
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(0.6);
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass'; flt.frequency.value = 800; flt.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      src.connect(flt); flt.connect(g); g.connect(this.master);
      src.start(now);
    } else if (type === 'notify') {
      this.tone('sine', 1320, 1320, now, 0.08, 0.05, this.master);
      this.tone('sine', 1760, 1760, now + 0.1, 0.12, 0.05, this.master);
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
      src.connect(flt); flt.connect(g); g.connect(this.cueDest);
      src.start(now);
    }
  }

  playScare() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [88, 95, 190].forEach(f => this.tone('sawtooth', f, f * 0.4, now, 0.9, 0.16, this.master));
  }
}
