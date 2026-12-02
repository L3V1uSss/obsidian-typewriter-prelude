/**
 * HermesAudioEngine
 * Procedural mechanical typewriter sound engine for Obsidian / Web Audio API.
 * No external audio files or dependencies.
 *
 * Compatible call shape:
 *   const engine = new HermesAudioEngine();
 *   engine.play(audioContext, "key", { repeat: false, pan: 0, volume: 0.8 });
 *   engine.destroy();
 */

export class HermesAudioEngine {
  constructor(options = {}) {
    this.options = {
      outputGain: 1,
      variation: 1,
      stereoWidth: 0.18,
      ...options,
    };
    this.ctx = null;
    this.bus = null;
    this.limiter = null;
    this.noiseCache = new Map();
    this.activeSources = new Set();
    this.outputTimers = new Set();
    this.destroyed = false;
  }

  play(ctx, kind, options = {}) {
    if (!ctx || ctx.state === "closed") return;
    this._ensureGraph(ctx);
    if (!this.bus) return;

    const volume = this._clamp(Number(options.volume ?? 1), 0, 1);
    if (volume <= 0) return;
    const repeat = Boolean(options.repeat);
    const pan = this._clamp(Number(options.pan ?? 0), -1, 1);
    const velocity = (repeat ? 0.66 : 1) * this._rand(0.94, 1.06);
    const now = ctx.currentTime + 0.002;
    const lifetime = ({
      key: 0.18, space: 0.18, return: 1.35, bell: 1.05,
      backspace: 0.22, tab: 0.28, nudge: 0.14, history: 0.24,
      switch: 0.20, cord: 0.20, commit: 0.18, select: 0.18,
    })[kind] || 0.22;
    const out = this._makeOutput(pan, volume, lifetime);

    switch (kind) {
      case "key":
        this._key(out, now, velocity);
        break;
      case "space":
        this._space(out, now, velocity);
        break;
      case "return":
        this._return(out, now, velocity, pan);
        break;
      case "bell":
        this._bell(out, now, velocity);
        break;
      case "backspace":
        this._ratchet(out, now, velocity, 2, 0.72);
        break;
      case "tab":
        this._tab(out, now, velocity);
        break;
      case "nudge":
        this._nudge(out, now, velocity);
        break;
      case "history":
        this._ratchet(out, now, velocity, 3, 0.88);
        break;
      case "switch":
      case "cord":
        this._switch(out, now, velocity);
        break;
      case "commit":
      case "select":
        this._commit(out, now, velocity);
        break;
      default:
        // Unknown key-like events still receive a restrained typewriter strike.
        this._key(out, now, velocity * 0.82);
        break;
    }
  }

  _ensureGraph(ctx) {
    if (this.ctx === ctx && this.bus) return;
    this._disconnectGraph();
    this.ctx = ctx;
    this.destroyed = false;
    this.bus = ctx.createGain();
    this.bus.gain.value = this.options.outputGain;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -8;
    this.limiter.knee.value = 8;
    this.limiter.ratio.value = 8;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.12;
    this.bus.connect(this.limiter);
    this.limiter.connect(ctx.destination);
  }

  _makeOutput(pan, volume, lifetime = 0.25) {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();
    const spread = this.options.stereoWidth;
    panner.pan.value = this._clamp(pan * (1 + spread), -1, 1);
    gain.gain.value = volume;
    gain.connect(panner);
    panner.connect(this.bus);
    // Disconnect one-shot routing nodes after the longest scheduled layer ends.
    const timer = setTimeout(() => {
      this.outputTimers.delete(timer);
      try { gain.disconnect(); } catch (_) {}
      try { panner.disconnect(); } catch (_) {}
    }, Math.ceil((lifetime + 0.12) * 1000));
    this.outputTimers.add(timer);
    return gain;
  }

  _key(out, t, velocity) {
    const v = velocity * this.options.variation;
    const pitch = this._rand(0.94, 1.07);
    const bodyHz = this._rand(142, 188) * pitch;

    // Key lever / typebar release: a very short, bright mechanical contact.
    this._noise(out, t, 0.0045, this._rand(2600, 3900), 0.20 * v, "highpass", 1.1, 0.00025);
    // The typebar impact has a low wooden-metallic body and a short hard edge.
    this._thump(out, t + 0.004, bodyHz, 0.25 * v, 0.052, 0.024);
    this._noise(out, t + 0.005, 0.012, this._rand(1450, 2200), 0.105 * v, "bandpass", 2.4, 0.0003);
    this._metal(out, t + 0.006, [
      [this._rand(2250, 2850) * pitch, 0.026 * v, 0.035],
      [this._rand(3350, 4100) * pitch, 0.012 * v, 0.024],
      [this._rand(4800, 5600) * pitch, 0.005 * v, 0.016],
    ]);
    // Return spring / escapement settling, deliberately quieter than the strike.
    this._noise(out, t + this._rand(0.027, 0.036), 0.006, 1850, 0.035 * v, "bandpass", 3.2, 0.0002);
    this._osc(out, t + 0.031, 260 + this._rand(-25, 25), 205, 0.018 * v, 0.026, "sine");
  }

  _space(out, t, velocity) {
    const v = velocity;
    this._noise(out, t, 0.012, 1050, 0.12 * v, "lowpass", 0.7, 0.001);
    this._thump(out, t + 0.002, this._rand(105, 132), 0.43 * v, 0.095, 0.006);
    this._noise(out, t + 0.009, 0.026, 620, 0.075 * v, "lowpass", 0.8, 0.001);
    this._metal(out, t + 0.012, [
      [780, 0.012 * v, 0.052],
      [1280, 0.008 * v, 0.035],
    ]);
    this._noise(out, t + 0.045, 0.009, 1700, 0.025 * v, "bandpass", 2, 0.0003);
  }

  _return(out, t, velocity, pan) {
    const v = velocity;
    // Lever depression and carriage release.
    this._thump(out, t, 165, 0.24 * v, 0.055, 0.002);
    this._noise(out, t + 0.012, 0.018, 2100, 0.16 * v, "bandpass", 2.2, 0.0004);
    this._metal(out, t + 0.018, [
      [1780, 0.025 * v, 0.065],
      [2640, 0.012 * v, 0.043],
    ]);

    // Carriage travel: several irregular escapement / rack contacts.
    const clicks = 9;
    for (let i = 0; i < clicks; i++) {
      const dt = 0.075 + i * 0.021 + this._rand(-0.004, 0.004);
      const level = (0.105 - i * 0.006) * v;
      this._noise(out, t + dt, 0.008 + this._rand(0, 0.003), this._rand(1350, 2450), level, "bandpass", 2.8, 0.0002);
      this._thump(out, t + dt + 0.002, this._rand(190, 260), level * 0.72, 0.018, 0.0004);
    }

    // Return spring / carriage slide, broad and filtered rather than a single click.
    this._noise(out, t + 0.085, 0.235, 760, 0.075 * v, "bandpass", 0.65, 0.012);
    this._noise(out, t + 0.11, 0.18, 1280, 0.035 * v, "highpass", 0.7, 0.018);

    // End stop and line-feed ratchet.
    this._thump(out, t + 0.385, 118, 0.48 * v, 0.105, 0.001);
    this._noise(out, t + 0.39, 0.028, 1750, 0.18 * v, "bandpass", 2.1, 0.0003);
    this._metal(out, t + 0.402, [
      [960, 0.035 * v, 0.12],
      [1510, 0.018 * v, 0.085],
      [2380, 0.009 * v, 0.052],
    ]);

    // Bell is coupled to carriage travel, but softer than an explicit bell event.
    this._bell(out, t + 0.455, 0.48 * v);
  }

  _bell(out, t, velocity) {
    const v = velocity;
    // Inharmonic, damped modes approximate a small struck metal bell.
    this._metal(out, t, [
      [1960 * this._rand(0.997, 1.003), 0.19 * v, 0.78],
      [2790 * this._rand(0.997, 1.003), 0.082 * v, 0.49],
      [3970 * this._rand(0.996, 1.004), 0.043 * v, 0.30],
      [5260 * this._rand(0.995, 1.005), 0.018 * v, 0.19],
      [6380 * this._rand(0.994, 1.006), 0.009 * v, 0.12],
    ], 0.0015);
    // Tiny striker tick gives the bell a physical onset.
    this._noise(out, t, 0.0035, 4200, 0.055 * v, "highpass", 1.5, 0.00015);
  }

  _ratchet(out, t, velocity, count, weight) {
    const v = velocity * weight;
    for (let i = 0; i < count; i++) {
      const at = t + i * (i === 0 ? 0 : 0.024 + this._rand(-0.003, 0.004));
      this._noise(out, at, 0.007, this._rand(1750, 2900), 0.16 * v, "bandpass", 3.4, 0.0002);
      this._thump(out, at + 0.002, this._rand(175, 235), 0.22 * v, 0.027, 0.0003);
    }
    this._noise(out, t + count * 0.024, 0.012, 1150, 0.045 * v, "lowpass", 0.8, 0.001);
  }

  _tab(out, t, velocity) {
    const v = velocity;
    this._thump(out, t, 145, 0.28 * v, 0.05, 0.001);
    for (let i = 0; i < 6; i++) {
      const at = t + 0.025 + i * 0.014;
      this._noise(out, at, 0.006, 2200 + i * 115, 0.105 * v, "bandpass", 3, 0.0002);
    }
    this._noise(out, t + 0.105, 0.035, 930, 0.07 * v, "lowpass", 0.8, 0.002);
    this._thump(out, t + 0.13, 172, 0.31 * v, 0.055, 0.001);
    this._metal(out, t + 0.135, [[1180, 0.025 * v, 0.055], [2040, 0.009 * v, 0.03]]);
  }

  _nudge(out, t, velocity) {
    const v = velocity * 0.78;
    this._noise(out, t, 0.004, 3200, 0.13 * v, "bandpass", 4, 0.00015);
    this._thump(out, t + 0.003, 205, 0.16 * v, 0.024, 0.0002);
    this._metal(out, t + 0.004, [[2450, 0.025 * v, 0.025], [3650, 0.009 * v, 0.018]]);
  }

  _switch(out, t, velocity) {
    const v = velocity;
    this._noise(out, t, 0.008, 3500, 0.10 * v, "bandpass", 4.5, 0.0002);
    this._thump(out, t + 0.012, 190, 0.24 * v, 0.04, 0.0005);
    this._noise(out, t + 0.043, 0.018, 1420, 0.07 * v, "bandpass", 1.8, 0.001);
    this._osc(out, t + 0.055, 310, 245, 0.018 * v, 0.035, "sine");
  }

  _commit(out, t, velocity) {
    const v = velocity;
    this._noise(out, t, 0.006, 2400, 0.14 * v, "bandpass", 2.5, 0.0002);
    this._thump(out, t + 0.004, 175, 0.25 * v, 0.045, 0.0003);
    this._metal(out, t + 0.009, [[2050, 0.025 * v, 0.045], [3220, 0.009 * v, 0.028]]);
    this._noise(out, t + 0.035, 0.007, 3000, 0.045 * v, "highpass", 1.4, 0.0002);
  }

  _thump(out, t, frequency, peak, decay, attack = 0.0005) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency * 1.65, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(35, frequency), t + Math.min(0.028, decay * 0.42));
    this._envelope(gain.gain, t, peak, decay, attack);
    osc.connect(gain).connect(out);
    this._startSource(osc, t, t + decay + 0.025);
  }

  _osc(out, t, startHz, endHz, peak, decay, type = "sine") {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startHz), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), t + Math.min(0.025, decay * 0.45));
    this._envelope(gain.gain, t, peak, decay, 0.0004);
    osc.connect(gain).connect(out);
    this._startSource(osc, t, t + decay + 0.02);
  }

  _metal(out, t, modes, attack = 0.0007) {
    for (const [frequency, peak, decay] of modes) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(Math.max(30, frequency), t);
      this._envelope(gain.gain, t, Math.max(0.0001, peak), decay, attack);
      osc.connect(gain).connect(out);
      this._startSource(osc, t, t + decay + 0.035);
    }
  }

  _noise(out, t, duration, frequency, peak, filterType = "bandpass", q = 1, attack = 0.0004) {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this._getNoiseBuffer(duration + 0.025);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.min(frequency, ctx.sampleRate * 0.45), t);
    filter.Q.value = q;
    const gain = ctx.createGain();
    this._envelope(gain.gain, t, peak, duration, attack);
    source.connect(filter).connect(gain).connect(out);
    this._startSource(source, t, t + duration + 0.03);
  }

  _getNoiseBuffer(seconds) {
    const ctx = this.ctx;
    const bucket = Math.max(20, Math.ceil(seconds * 1000 / 20) * 20);
    if (this.noiseCache.has(bucket)) return this.noiseCache.get(bucket);
    const length = Math.ceil((bucket / 1000) * ctx.sampleRate);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly softened white noise avoids an overly harsh digital click.
    let previous = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.12 + white * 0.88;
      data[i] = previous;
    }
    this.noiseCache.set(bucket, buffer);
    return buffer;
  }

  _envelope(param, t, peak, decay, attack = 0.0005) {
    const safePeak = Math.max(0.0001, peak);
    param.cancelScheduledValues(t);
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(safePeak, t + Math.max(0.0001, attack));
    param.exponentialRampToValueAtTime(0.0001, t + Math.max(0.002, attack + decay));
  }

  _startSource(source, start, stop) {
    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      try { source.disconnect(); } catch (_) {}
    };
    source.start(Math.max(this.ctx.currentTime, start));
    source.stop(Math.max(this.ctx.currentTime + 0.005, stop));
  }

  _disconnectGraph() {
    for (const timer of this.outputTimers) clearTimeout(timer);
    this.outputTimers.clear();
    for (const source of this.activeSources) {
      try { source.stop(); } catch (_) {}
      try { source.disconnect(); } catch (_) {}
    }
    this.activeSources.clear();
    if (this.bus) {
      try { this.bus.disconnect(); } catch (_) {}
    }
    if (this.limiter) {
      try { this.limiter.disconnect(); } catch (_) {}
    }
    this.bus = null;
    this.limiter = null;
    this.noiseCache.clear();
  }

  destroy() {
    this._disconnectGraph();
    this.ctx = null;
    this.destroyed = true;
  }

  _rand(min, max) {
    return min + Math.random() * (max - min);
  }

  _clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  }
}

export default HermesAudioEngine;
