/* tn-patch:apple-fluid-page-turn-v1 */
/* tn-patch:stage4-audio-and-glow-v1 */
/* tn-patch:typewriter-audio-offline-dep-v1 */
/* tn-patch:audio-voices-cleanup-v1 */
"use strict";

const { HermesAudioEngine } = require("./hermes-audio.js");
const { renderBraunOfflineSound, playBraunLive } = require("./braun-audio.js");
const {
  clamp,
  random,
  MORSE,
  SOUND_DURATIONS,
  SOUND_LOUDNESS,
  SOUND_VOICES,
  renderOfflineSound,
} = require("./sound-synth.js");

const DEFAULT_DEPS = {
  clamp,
  random,
  MORSE,
  SOUND_DURATIONS,
  SOUND_LOUDNESS,
  SOUND_VOICES,
  renderOfflineSound,
  renderBraunOfflineSound,
  playBraunLive,
};

class TypewriterAudio {
  constructor(getSettings, dependencies = {}) {
    this.deps = Object.assign({}, DEFAULT_DEPS, dependencies);
    this.getSettings = getSettings;
    this.ctx = null;
    this.master = null;
    this.rand = this.deps.random(Date.now());
    this.buffers = new Map();
    this.preparing = new Map();
    this.offlineWarningShown = false;
    this.telegraphNextAt = 0;
    this.telegraphBus = null;
    this.telegraphNodes = new Set();
    this.telegraphQueue = [];
    this.telegraphTimer = null;
    this.busCleanupTimers = new Set();
    this.hermesEngine = new HermesAudioEngine();
    this.activeSources = new Set();
    this.activeNodes = new Set();
    this.noiseBuffers = new Map();
    this._lastPageTurnAt = 0;
    this.destroyed = false;
  }
  unlock() {
    if (this.destroyed || !this.getSettings().sound) return;
    try {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) {
          console.warn(
            "Typewriter sounds unavailable: AudioContext is not supported.",
          );
          return;
        }
        this.ctx = new C({ latencyHint: "interactive" });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.getSettings().volume / 100;
        this.master.connect(this.ctx.destination);
        const con = this.ctx.createConvolver();
        con.buffer = this.makeRoom();
        const roomTone = this.ctx.createBiquadFilter();
        roomTone.type = "lowpass";
        roomTone.frequency.value = 3200;
        roomTone.Q.value = 0.55;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.11;
        this.master.connect(con).connect(roomTone).connect(wet).connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended")
        void this.ctx.resume().catch((error) =>
          console.warn("Typewriter audio context could not resume:", error.message),
        );
      void this.prepare(this.getSettings().voice);
    } catch (error) {
      console.warn(
        "Typewriter sounds could not be initialized:",
        error.message,
      );
    }
  }
  prepare(voiceName) {
    if (this.preparing.has(voiceName)) return this.preparing.get(voiceName);
    if (voiceName === "telegraph" || voiceName === "hermes") return Promise.resolve();
    const Offline =
      window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) {
      if (!this.offlineWarningShown) {
        console.warn(
          "Offline sound variations unavailable; using live synthesis.",
        );
        this.offlineWarningShown = true;
      }
      return Promise.resolve();
    }
    const work = Promise.all(
      Object.keys(this.deps.SOUND_DURATIONS).map(async (kind) => {
        const variants = [];
        for (let i = 0; i < 4; i++)
          variants.push(
            voiceName === "braun"
              ? await this.deps.renderBraunOfflineSound(
                  kind,
                  i * 7919 + kind.length,
                  this.deps.SOUND_DURATIONS[kind],
                )
                : await this.deps.renderOfflineSound(
                  kind,
                  this.deps.SOUND_VOICES[voiceName] || this.deps.SOUND_VOICES.standard,
                  i * 7919 + kind.length,
                ),
          );
        this.buffers.set(`${voiceName}:${kind}`, variants);
      }),
    )
      .then(() => undefined)
      .catch((error) => {
        console.warn(
          "Pre-rendered typewriter sounds unavailable; using live synthesis:",
          error.message,
        );
      });
    this.preparing.set(voiceName, work);
    return work;
  }
  makeRoom() {
    const len = Math.floor(0.34 * this.ctx.sampleRate),
      b = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++)
        d[i] = (this.rand() * 2 - 1) * Math.pow(1 - i / len, 3.8);
    }
    return b;
  }
  noiseBuffer(seconds) {
    const key = `${this.ctx.sampleRate}:${seconds.toFixed(5)}`;
    if (this.noiseBuffers.has(key)) return this.noiseBuffers.get(key);
    const b = this.ctx.createBuffer(
        1,
        Math.ceil(seconds * this.ctx.sampleRate),
        this.ctx.sampleRate,
      ),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = this.rand() * 2 - 1;
    // Keep the cache bounded; durations used by the built-in voices are short.
    if (this.noiseBuffers.size >= 32) this.noiseBuffers.delete(this.noiseBuffers.keys().next().value);
    this.noiseBuffers.set(key, b);
    return b;
  }
  trackSource(source, nodes = [], onDone = null) {
    this.activeSources.add(source);
    for (const node of [source, ...nodes]) this.activeNodes.add(node);
    const cleanup = () => {
      this.activeSources.delete(source);
      for (const node of [source, ...nodes]) {
        this.activeNodes.delete(node);
        try { node.disconnect(); } catch (_) {}
      }
      if (typeof onDone === "function") {
        try { onDone(); } catch (_) {}
      }
    };
    source.addEventListener("ended", cleanup, { once: true });
    return source;
  }
  envelope(gain, at, peak, decay, attack = 0.0006) {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, peak), at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }
  filteredNoise(
    freq,
    duration,
    gainValue,
    type = "bandpass",
    when = 0,
    q = 0.8,
    dest = this.master,
    track = null,
  ) {
    const c = this.ctx,
      src = c.createBufferSource();
    src.buffer = this.noiseBuffer(duration + 0.02);
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    this.envelope(g, when, gainValue, duration);
    const panner = this.output(dest);
    src.connect(f).connect(g).connect(panner);
    if (track) track.add(src);
    this.trackSource(src, [f, g, panner], track ? () => track.delete(src) : null);
    src.start(when);
    src.stop(when + duration + 0.025);
  }
  thump(freq, peak, decay, when = 0) {
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq * 1.75, when);
    o.frequency.exponentialRampToValueAtTime(freq, when + 0.025);
    this.envelope(g, when, peak, decay);
    const panner = this.output();
    o.connect(g).connect(panner);
    this.trackSource(o, [g, panner]);
    o.start(when);
    o.stop(when + decay + 0.05);
  }
  tone(freq, peak, decay, when = 0, type = "triangle") {
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    this.envelope(g, when, peak, decay, 0.0015);
    const panner = this.output();
    o.connect(g).connect(panner);
    this.trackSource(o, [g, panner]);
    o.start(when);
    o.stop(when + decay + 0.05);
  }
  output(dest = this.master) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = this.pan || 0;
    p.connect(dest);
    return p;
  }
  ensureTelegraphBus() {
    if (!this.telegraphBus) {
      this.telegraphBus = this.ctx.createGain();
      this.telegraphBus.gain.value = 1;
      this.telegraphBus.connect(this.master);
    }
    return this.telegraphBus;
  }
  stopTelegraph() {
    this.telegraphQueue.length = 0;
    if (this.telegraphTimer) {
      clearTimeout(this.telegraphTimer);
      this.telegraphTimer = null;
    }
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.telegraphBus) {
      const oldBus = this.telegraphBus;
      try {
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setValueAtTime(Math.max(0.0001, oldBus.gain.value), now);
        oldBus.gain.linearRampToValueAtTime(0.0001, now + 0.01);
      } catch (_) {}
      this.telegraphBus = null;
      const tid = setTimeout(() => {
        this.busCleanupTimers.delete(tid);
        try { oldBus.disconnect(); } catch (_) {}
      }, 30);
      this.busCleanupTimers.add(tid);
    }
    for (const node of this.telegraphNodes) {
      try {
        node.stop(now + 0.012);
      } catch (_) {}
    }
    this.telegraphNodes.clear();
    this.telegraphNextAt = 0;
  }
  // 电报信号音
  telegraphPulse(at, duration, pan, velocity = 1) {
    const c = this.ctx;
    const bus = this.ensureTelegraphBus();

    const osc = c.createOscillator();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();

    // 老式电报机的音调，加入轻微频率偏差
    const base = 650 + (this.rand() - 0.5) * 28;

    osc.type = "sine";
    osc.frequency.setValueAtTime(base, at);
    osc.frequency.linearRampToValueAtTime(
      base + (this.rand() - 0.5) * 8,
      at + duration,
    );

    filter.type = "lowpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.55;

    const level = 0.52 * velocity;

    // 音量包络：快速启动、稳定发声、迅速停止
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.005);
    gain.gain.setValueAtTime(
      level * 0.88,
      Math.max(at + 0.006, at + duration - 0.008),
    );
    gain.gain.linearRampToValueAtTime(0.0001, at + duration + 0.008);

    const panner = c.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    osc.connect(filter).connect(gain).connect(panner).connect(bus);

    this.telegraphNodes.add(osc);
    this.trackSource(osc, [filter, gain, panner], () =>
      this.telegraphNodes.delete(osc),
    );

    osc.start(at);
    osc.stop(at + duration + 0.02);

    // 电键闭合和释放时的金属接点声
    this.filteredNoise(
      2350,
      0.009,
      0.13 * velocity,
      "bandpass",
      at,
      2.2,
      bus,
      this.telegraphNodes,
    );

    this.filteredNoise(
      1850,
      0.007,
      0.075 * velocity,
      "highpass",
      at + duration,
      0.8,
      bus,
      this.telegraphNodes,
    );
  }
  scheduleTelegraphChar(item) {
    const s = this.getSettings();
    const { char, repeat, pan } = item;
    const pattern = this.deps.MORSE[String(char || "").toUpperCase()];
    const wpm = this.deps.clamp(Number(s.telegraphWpm) || 26, 12, 40);
    const unit = 1.2 / wpm;
    const now = this.ctx.currentTime;
    const start = Math.max(now + 0.01, this.telegraphNextAt || 0);

    this.pan = this.deps.clamp(pan, -1, 1);

    if (!pattern) {
      this.telegraphPulse(start, 0.045, this.pan, repeat ? 0.55 : 0.82);
      this.telegraphNextAt = start + 0.09;
      return this.telegraphNextAt;
    }

    let at = start;
    const velocity = repeat ? 0.62 : 1;

    for (let i = 0; i < pattern.length; i++) {
      const duration = unit * (pattern[i] === "-" ? 3 : 1);
      this.telegraphPulse(at, duration, this.pan, velocity);
      at += duration;
      if (i < pattern.length - 1) {
        at += unit;
      }
    }

    // 字符之间间隔三个时间单位
    this.telegraphNextAt = at + 3 * unit;
    return this.telegraphNextAt;
  }
  pumpTelegraphQueue() {
    if (this.telegraphTimer || !this.telegraphQueue.length) return;
    const s = this.getSettings();
    if (
      !this.ctx ||
      !s.enabled ||
      !s.sound ||
      s.volume <= 0 ||
      s.voice !== "telegraph"
    ) {
      this.stopTelegraph();
      return;
    }

    const item = this.telegraphQueue.shift();
    const endAt = this.scheduleTelegraphChar(item);

    // 在当前字符结束前 40ms 唤醒，无缝衔接队列中的下一个字符，且始终只为 1 个字符创建音频节点
    const delayMs = Math.max(10, (endAt - this.ctx.currentTime - 0.04) * 1000);
    this.telegraphTimer = setTimeout(() => {
      this.telegraphTimer = null;
      this.pumpTelegraphQueue();
    }, delayMs);
  }
  // 将输入字符转换成莫尔斯电码（支持打断模式与轻量顺序队列）
  telegraphCharacter(char, repeat = false, pan = 0) {
    const s = this.getSettings();

    if (s.telegraphInterrupt) {
      this.stopTelegraph();
      this.scheduleTelegraphChar({ char, repeat, pan });
      return;
    }

    this.telegraphQueue.push({ char, repeat, pan });
    this.pumpTelegraphQueue();
  }
  telegraphSpecial(kind, repeat = false, pan = 0) {
    const s = this.getSettings();
    if (
      s.telegraphInterrupt &&
      kind !== "bell" &&
      kind !== "cord" &&
      kind !== "switch"
    ) {
      this.stopTelegraph();
    }

    const now = this.ctx.currentTime;
    const scale = repeat ? 0.62 : 1;

    this.pan = pan;

    if (kind === "space") {
      // 空格：低沉的电键声
      this.filteredNoise(900, 0.055, 0.16 * scale, "lowpass", now, 0.7);

      this.thump(175, 0.22 * scale, 0.055, now);
    } else if (kind === "return") {
      // 回车：电报机械机构动作
      for (let i = 0; i < 4; i++) {
        this.filteredNoise(
          1850 + i * 130,
          0.013,
          0.22 * scale,
          "bandpass",
          now + i * 0.035,
          3,
        );
      }

      this.filteredNoise(720, 0.24, 0.23 * scale, "lowpass", now + 0.12, 0.7);

      this.thump(115, 0.72 * scale, 0.11, now + 0.38);

      this.telegraphPulse(now + 0.47, 0.06, pan, 0.45 * scale);

      this.telegraphNextAt = Math.max(this.telegraphNextAt || 0, now + 0.58);
    } else if (
      kind === "backspace" ||
      kind === "nudge" ||
      kind === "history" ||
      kind === "tab"
    ) {
      const frequency = {
        tab: 1450,
        history: 980,
        backspace: 1250,
        nudge: 2100,
      }[kind];

      this.filteredNoise(frequency, 0.018, 0.6 * scale, "bandpass", now, 2.6);

      this.thump(kind === "tab" ? 150 : 210, 0.72 * scale, 0.035, now + 0.008);
    } else if (kind === "bell") {
      // 电报提示铃
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.value = 880;

      this.envelope(gain, now, 0.2 * scale, 0.48, 0.003);

      const panner = this.output();
      osc.connect(gain).connect(panner);
      this.trackSource(osc, [gain, panner]);

      osc.start(now);
      osc.stop(now + 0.52);
    } else if (kind === "cord" || kind === "switch") {
      // 拉绳开关声
      [0, 0.025, 0.048].forEach((t) => {
        this.filteredNoise(3400, 0.012, 0.15 * scale, "bandpass", now + t, 5);
      });

      this.thump(165, 0.42 * scale, 0.045, now + 0.07);

      this.filteredNoise(850, 0.08, 0.12 * scale, "lowpass", now + 0.1, 0.8);
    } else if (kind === "select" || kind === "commit") {
      this.filteredNoise(2200, 0.012, 0.16 * scale, "bandpass", now, 2);

      this.telegraphPulse(now + 0.025, 0.075, pan, 0.72 * scale);
    }
  }
  playPageTurn(mode = "sheet", pan = 0) {
    const s = this.getSettings();
    if (
      this.destroyed ||
      !s ||
      !s.enabled ||
      !s.sound ||
      s.pageTurnSound === false ||
      s.volume <= 0
    ) {
      return;
    }
    const nowMs = performance.now();
    if (nowMs - this._lastPageTurnAt < 110) return;
    this._lastPageTurnAt = nowMs;
    this.unlock();
    if (!this.ctx || !this.master || this.ctx.state !== "running") return;
    const c = this.ctx;
    const now = c.currentTime;
    this.master.gain.setTargetAtTime(s.volume / 100, now, 0.035);
    this.pan = this.deps.clamp(pan, -0.45, 0.45);
    const isSheet = mode === "sheet";
    const dur = isSheet ? 0.21 : 0.145;
    const vary = 0.92 + this.rand() * 0.16;

    // 1. 柔和纸面摩挲主体（带通扫频噪声，温柔贴耳无刺耳毛刺）
    const bodySrc = c.createBufferSource();
    bodySrc.buffer = this.noiseBuffer(dur + 0.04);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = isSheet ? 1.05 : 1.25;
    const fStart = (isSheet ? 920 : 1280) * vary;
    const fPeak = (isSheet ? 1780 : 2150) * vary;
    const fEnd = (isSheet ? 1120 : 1420) * vary;
    bp.frequency.setValueAtTime(fStart, now);
    bp.frequency.exponentialRampToValueAtTime(fPeak, now + dur * 0.42);
    bp.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3400;
    const bodyGain = c.createGain();
    const peakGain = isSheet ? 0.13 : 0.105;
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(peakGain, now + (isSheet ? 0.036 : 0.024));
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    const panner = this.output();
    bodySrc.connect(bp).connect(lp).connect(bodyGain).connect(panner);
    this.trackSource(bodySrc, [bp, lp, bodyGain, panner]);
    bodySrc.start(now);
    bodySrc.stop(now + dur + 0.03);

    // 2. 极轻的纸纤维空气质感与落纸微触
    this.filteredNoise(
      2950 * vary,
      isSheet ? 0.095 : 0.068,
      isSheet ? 0.024 : 0.02,
      "highpass",
      now + 0.014,
      0.7,
    );
    if (isSheet) {
      this.thump(132 * vary, 0.032, 0.045, now + 0.125);
    }
  }
  play(kind, repeat = false, pan = 0, char = "") {
    const s = this.getSettings();
    if (!s.enabled || !s.sound || s.volume <= 0) return;
    this.unlock();
    if (!this.ctx || !this.master) return;
    this.pan = this.deps.clamp(pan, -1, 1);
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.volume / 100, now, 0.035);
    if (s.voice === "hermes") {
      this.hermesEngine.play(this.ctx, kind, {
        repeat,
        pan: this.pan,
        volume: s.volume / 100,
      });
      return;
    }
    if (s.voice === "telegraph") {
      if (kind === "key") {
        this.telegraphCharacter(char, repeat, this.pan);
      } else {
        this.telegraphSpecial(kind, repeat, this.pan);
      }
      return;
    }
    const voiceKey = s.voice === "braun" ? "braun" : "standard";
    void this.prepare(voiceKey);
    const variants = this.buffers.get(voiceKey + ":" + kind);
    if (variants && variants.length) {
      const source = this.ctx.createBufferSource();
      source.buffer = variants[Math.floor(this.rand() * variants.length)];
      source.playbackRate.value = 1 + (this.rand() - 0.5) * 0.09;
      const level = this.ctx.createGain();
      level.gain.value =
        this.deps.SOUND_LOUDNESS[kind] *
        (1 + (this.rand() - 0.5) * 0.35) *
        (repeat ? 0.55 : 1);
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = this.pan;
      source.connect(level).connect(panner).connect(this.master);
      this.trackSource(source, [level, panner]);
      source.start();
      return;
    }
    if (s.voice === "braun") {
      this.deps.playBraunLive(this.ctx, this.master, this.pan, kind, repeat, this.rand);
      return;
    }
    const v = {
      body: 155,
      bodyGain: 0.28,
      click: 2850,
      clickGain: 0.26,
      ring: 3600,
      ringGain: 0.03,
    };
    const weight = repeat ? 0.52 + 0.1 * this.rand() : 0.9 + 0.1 * this.rand(),
      variation = 0.88 + this.rand() * 0.24;
    if (
      kind === "key" ||
      kind === "space" ||
      kind === "backspace" ||
      kind === "commit"
    ) {
      const mul =
        kind === "space"
          ? 1.12
          : kind === "backspace"
            ? 0.72
            : kind === "commit"
              ? 1.22
              : 1;
      const click = v.click * variation,
        body = v.body * (0.92 + this.rand() * 0.18);
      this.filteredNoise(
        click,
        0.006 + this.rand() * 0.004,
        v.clickGain * (kind === "space" ? 0.42 : 1) * weight,
        "highpass",
        now,
        1.2,
      );
      this.thump(
        body * (2 - mul),
        v.bodyGain * mul * weight,
        0.042 + this.rand() * 0.024,
        now,
      );
      if (kind !== "space") {
        this.filteredNoise(
          v.ring * (0.91 + this.rand() * 0.18),
          0.045 + this.rand() * 0.045,
          v.ringGain * weight,
          "bandpass",
          now + 0.003,
          11 + this.rand() * 7,
        );
        this.tone(
          v.ring * (0.96 + this.rand() * 0.08),
          v.ringGain * 0.17 * weight,
          0.045 + this.rand() * 0.035,
          now + 0.004,
          "triangle",
        );
      }
      this.filteredNoise(
        click * 0.68,
        0.008,
        v.clickGain * 0.2 * weight,
        "bandpass",
        now + 0.018 + this.rand() * 0.008,
        2.4,
      );
      if (kind === "commit") {
        this.thump(body * 0.68, 0.2 * weight, 0.045, now + 0.045);
        this.filteredNoise(
          click * 0.82,
          0.006,
          0.2 * weight,
          "highpass",
          now + 0.051,
        );
      }
    } else if (kind === "return") {
      for (let i = 0; i < 5; i++) {
        const t = i * 0.024 + this.rand() * 0.004;
        this.filteredNoise(
          1850 + i * 95,
          0.007,
          0.28 - i * 0.035,
          "bandpass",
          now + t,
          2.5 + this.rand() * 1.5,
        );
      }
      this.filteredNoise(920, 0.24, 0.17, "bandpass", now + 0.105, 1.2);
      this.filteredNoise(1550, 0.09, 0.12, "lowpass", now + 0.16, 0.7);
      this.thump(v.body * 0.72, v.bodyGain * 0.72, 0.085, now + 0.39);
      this.filteredNoise(1800, 0.018, 0.28, "highpass", now + 0.395, 1.4);
    } else if (kind === "nudge") {
      this.filteredNoise(
        3050 + this.rand() * 700,
        0.005,
        0.6,
        "bandpass",
        now,
        4 + this.rand() * 2,
      );
      this.filteredNoise(
        v.click * 0.86,
        0.0035,
        v.clickGain * 0.36,
        "highpass",
        now + 0.004,
      );
      this.tone(v.ring, 0.105, 0.022, now + 0.006, "triangle");
    } else if (kind === "history") {
      this.filteredNoise(
        2450 + this.rand() * 300,
        0.008,
        0.69,
        "bandpass",
        now,
        3.5,
      );
      this.thump(v.body * 1.35, v.bodyGain * 0.6, 0.032, now + 0.006);
      this.filteredNoise(
        2800 + this.rand() * 400,
        0.009,
        0.6,
        "bandpass",
        now + 0.028,
        3,
      );
    } else if (kind === "tab") {
      this.thump(v.body * 0.92, v.bodyGain * 0.48, 0.045, now);
      for (let i = 0; i < 5; i++)
        this.filteredNoise(
          2650 + i * 95,
          0.005,
          0.14,
          "bandpass",
          now + 0.025 + i * 0.014,
          3.4,
        );
      this.thump(v.body * 0.78, v.bodyGain * 0.62, 0.055, now + 0.11);
      this.tone(v.ring * 0.72, 0.035, 0.045, now + 0.115, "triangle");
    } else if (kind === "switch") {
      this.filteredNoise(
        3400 + this.rand() * 500,
        0.007,
        0.1,
        "bandpass",
        now,
        5,
      );
      this.thump(205, 0.22, 0.035, now + 0.012);
      this.filteredNoise(1450, 0.018, 0.08, "bandpass", now + 0.045, 1.8);
    } else if (kind === "bell") {
      [
        [1960, 0.3, 0.92],
        [2790, 0.105, 0.48],
        [3970, 0.055, 0.26],
      ].forEach(([freq, gain, decay], i) => {
        this.tone(
          freq * (0.995 + this.rand() * 0.01),
          gain,
          decay,
          now + i * 0.0015,
          "sine",
        );
      });
    }
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopTelegraph();
    for (const source of this.activeSources) {
      try { source.stop(); } catch (_) {}
    }
    for (const node of this.activeNodes) {
      try { node.disconnect(); } catch (_) {}
    }
    for (const tid of this.busCleanupTimers) clearTimeout(tid);
    this.busCleanupTimers.clear();
    this.activeSources.clear();
    this.activeNodes.clear();
    if (this.hermesEngine) {
      try { this.hermesEngine.destroy(); } catch (_) {}
    }
    if (this.ctx) {
      this.ctx
        .close()
        .catch((error) =>
          console.warn("Typewriter audio could not be closed:", error.message),
        );
      this.ctx = null;
      this.master = null;
    }
    this.buffers.clear();
    this.preparing.clear();
    this.noiseBuffers.clear();
  }
}


module.exports = { TypewriterAudio };
