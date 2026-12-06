/* tn-patch:stage4-audio-and-glow-v1 */
"use strict";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const MORSE = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",

  0: "-----",
  1: ".----",
  2: "..---",
  3: "...--",
  4: "....-",
  5: ".....",
  6: "-....",
  7: "--...",
  8: "---..",
  9: "----.",

  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "'": ".----.",
  "!": "-.-.--",
  "/": "-..-.",
  "(": "-.--.",
  ")": "-.--.-",
  "&": ".-...",
  ":": "---...",
  ";": "-.-.-.",
  "=": "-...-",
  "+": ".-.-.",
  "-": "-....-",
  _: "..--.-",
  '"': ".-..-.",
  $: "...-..-",
  "@": ".--.-.",
};

const FULLWIDTH_TO_ASCII = {
  "。": ".",
  "，": ",",
  "？": "?",
  "！": "!",
  "：": ":",
  "；": ";",
  "（": "(",
  "）": ")",
  "“": '"',
  "”": '"',
  "‘": "'",
  "’": "'",
  "—": "-",
  "－": "-",
  "＿": "_",
  "＋": "+",
  "＝": "=",
  "／": "/",
  "、": "/",
  "＆": "&",
  "＠": "@",
  "￥": "$",
  "＄": "$",
};

const SHIFTED_DIGIT_TO_SYMBOL = {
  1: "!",
  2: "@",
  4: "$",
  7: "&",
  9: "(",
  0: ")",
};

function resolveTelegraphChar(event) {
  if (event.key && event.key.length === 1) {
    const mapped = FULLWIDTH_TO_ASCII[event.key] || event.key;
    return mapped.toUpperCase();
  }
  const code = event.code || "";
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) {
    const digit = code.slice(5);
    return (event.shiftKey && SHIFTED_DIGIT_TO_SYMBOL[digit]) || digit;
  }
  if (/^Numpad[0-9]$/.test(code)) return code.slice(6);
  const punctuation = {
    Minus: event.shiftKey ? "_" : "-",
    Equal: event.shiftKey ? "+" : "=",
    Semicolon: event.shiftKey ? ":" : ";",
    Quote: event.shiftKey ? '"' : "'",
    Comma: ",",
    Period: ".",
    Slash: event.shiftKey ? "?" : "/",
    NumpadAdd: "+",
    NumpadSubtract: "-",
    NumpadDivide: "/",
    NumpadDecimal: ".",
  };
  return punctuation[code] || "";
}

const random = (seed) => {
  let x = seed >>> 0;
  return () => {
    x += 0x6d2b79f5;
    let t = x;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const SOUND_DURATIONS = {
  key: 0.18,
  space: 0.22,
  backspace: 0.16,
  return: 0.62,
  bell: 1.6,
  tab: 0.3,
  history: 0.18,
  nudge: 0.08,
  select: 0.12,
  commit: 0.26,
  switch: 0.24,
};
const SOUND_LOUDNESS = {
  key: 1,
  space: 1,
  backspace: 0.9,
  return: 0.8,
  bell: 0.8,
  tab: 0.8,
  history: 2.25,
  nudge: 1.8,
  select: 0.6,
  commit: 1,
  switch: 0.9,
};
const SOUND_VOICES = {
  standard: {
    body: 160,
    bodyGain: 0.3,
    click: 3000,
    clickGain: 0.3,
    ring: 3700,
    ringGain: 0.04,
    level: 0.6,
    bellLevel: 1,
  },
  telegraph: {
    body: 140,
    bodyGain: 0.7,
    click: 2350,
    clickGain: 0.5,
    ring: 2800,
    ringGain: 0.05,
    level: 0.95,
  },
};

function renderOfflineSound(kind, voice, seed) {
  const AudioContextConstructor =
    window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AudioContextConstructor)
    return Promise.reject(new Error("OfflineAudioContext is unavailable."));
  const sampleRate = 44100;
  const context = new AudioContextConstructor(
    1,
    Math.ceil(SOUND_DURATIONS[kind] * sampleRate),
    sampleRate,
  );
  const rand = random(seed);
  const output = context.createGain();
  output.gain.value =
    kind === "bell" && voice.bellLevel != null ? voice.bellLevel : voice.level;
  output.connect(context.destination);
  const noise = (seconds) => {
    const buffer = context.createBuffer(
      1,
      Math.max(1, Math.ceil(seconds * sampleRate)),
      sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1;
    return buffer;
  };
  const envelope = (gain, at, peak, decay, attack = 0.0006) => {
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  };
  const burst = (
    frequency,
    decay,
    peak,
    type = "bandpass",
    at = 0,
    q = 0.7,
  ) => {
    const source = context.createBufferSource();
    source.buffer = noise(decay + 0.02);
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    envelope(gain, at, peak, decay);
    source.connect(filter).connect(gain).connect(output);
    source.start(at);
  };
  const thump = (frequency, peak, decay, at = 0) => {
    const oscillator = context.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency * 1.6, at);
    oscillator.frequency.exponentialRampToValueAtTime(frequency, at + 0.02);
    const gain = context.createGain();
    envelope(gain, at, peak, decay);
    oscillator.connect(gain).connect(output);
    oscillator.start(at);
    oscillator.stop(at + decay + 0.05);
  };
  const strike = (weight, voiceOverride = voice, at = 0) => {
    const hitVoice = voiceOverride,
      jitter = () => 0.92 + rand() * 0.16;
    burst(hitVoice.click * jitter(), 0.012, hitVoice.clickGain, "highpass", at);
    thump(
      hitVoice.body * jitter() * (2 - weight),
      hitVoice.bodyGain * weight,
      0.05,
      at,
    );
    burst(
      hitVoice.ring * jitter(),
      0.1,
      hitVoice.ringGain,
      "bandpass",
      at + 0.002,
      16,
    );
    burst(
      hitVoice.click * 0.7 * jitter(),
      0.01,
      hitVoice.clickGain * 0.28,
      "bandpass",
      at + 0.024 + rand() * 0.008,
      2,
    );
  };
  if (kind === "key") strike(1);
  else if (kind === "space")
    strike(1.25, { ...voice, clickGain: voice.clickGain * 0.5, ringGain: 0 });
  else if (kind === "backspace")
    strike(0.7, { ...voice, bodyGain: voice.bodyGain * 0.5 });
  else if (kind === "commit") {
    strike(1.3, voice, 0);
    strike(
      0.8,
      {
        ...voice,
        bodyGain: voice.bodyGain * 0.4,
        ringGain: voice.ringGain * 0.5,
      },
      0.075,
    );
  } else if (kind === "return") {
    for (let i = 0; i < 5; i++)
      burst(
        2200 + rand() * 400,
        0.008,
        0.45 - i * 0.06,
        "bandpass",
        i * 0.026,
        3,
      );
    const slide = context.createBufferSource();
    slide.buffer = noise(0.4);
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(1900, 0.12);
    filter.frequency.exponentialRampToValueAtTime(520, 0.44);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, 0.12);
    gain.gain.linearRampToValueAtTime(0.32, 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, 0.46);
    slide.connect(filter).connect(gain).connect(output);
    slide.start(0.12);
    thump(voice.body * 0.7, voice.bodyGain * 1.1, 0.08, 0.46);
    burst(1500, 0.02, 0.5, "highpass", 0.46);
  } else if (kind === "bell") {
    for (const [frequency, peak, decay] of [
      [2093, 0.5, 1.3],
      [5230, 0.12, 0.6],
      [3150, 0.09, 0.9],
    ]) {
      const oscillator = context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      const gain = context.createGain();
      envelope(gain, 0, peak, decay, 0.002);
      oscillator.connect(gain).connect(output);
      oscillator.start(0);
      oscillator.stop(decay + 0.1);
    }
  } else if (kind === "tab") {
    thump(voice.body * 0.9, voice.bodyGain * 0.6, 0.04);
    for (let i = 0; i < 6; i++)
      burst(2900 + rand() * 300, 0.006, 0.2, "bandpass", 0.03 + i * 0.013, 4);
    thump(voice.body * 0.75, voice.bodyGain * 0.8, 0.06, 0.12);
    burst(1800, 0.012, 0.3, "highpass", 0.12);
  } else if (kind === "history") {
    for (let i = 0; i < 2; i++)
      burst(2500 + rand() * 500, 0.009, 1.08, "bandpass", i * 0.032, 4);
    burst(520, 0.12, 0.42, "lowpass", 0, 0.7);
    thump(voice.body * 1.4, voice.bodyGain * 0.66, 0.03, 0.004);
  } else if (kind === "nudge") {
    burst(3400 * (0.95 + rand() * 0.1), 0.006, 0.9, "bandpass", 0, 5);
    burst(voice.click, 0.004, voice.clickGain * 0.36, "highpass", 0.002);
  } else if (kind === "select") {
    burst(1150 + rand() * 150, 0.022, 0.3, "bandpass", 0, 3);
    burst(4200, 0.003, 0.08, "highpass");
  } else if (kind === "switch") {
    for (const at of [0, 0.028, 0.047])
      burst(4800 + rand() * 800, 0.012, 0.12, "bandpass", at, 8);
    burst(2200, 0.008, 0.6, "highpass", 0.07);
    thump(190, 0.42, 0.03, 0.074);
    burst(1600, 0.01, 0.18, "bandpass", 0.16, 2);
  }
  return context.startRendering();
}

module.exports = {
  clamp,
  random,
  MORSE,
  FULLWIDTH_TO_ASCII,
  SHIFTED_DIGIT_TO_SYMBOL,
  resolveTelegraphChar,
  SOUND_DURATIONS,
  SOUND_LOUDNESS,
  SOUND_VOICES,
  renderOfflineSound,
};
