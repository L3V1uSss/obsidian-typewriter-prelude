const {
  Plugin,
  PluginSettingTab,
  Setting,
  MarkdownView,
  Notice,
  setIcon,
} = require("obsidian");

function applyTypewriterOutlineIcon(el) {
  if (!el) return;
  el.empty();
  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.75");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");

  const paper = document.createElementNS(svgNs, "path");
  paper.setAttribute("d", "M7 8V4h10v4");
  const platen = document.createElementNS(svgNs, "path");
  platen.setAttribute("d", "M3 9h18");
  const body = document.createElementNS(svgNs, "rect");
  body.setAttribute("x", "4");
  body.setAttribute("y", "9");
  body.setAttribute("width", "16");
  body.setAttribute("height", "10");
  body.setAttribute("rx", "2");
  const keysTop = document.createElementNS(svgNs, "path");
  keysTop.setAttribute("d", "M7.5 13h1.5M11.25 13h1.5M15 13h1.5");
  const spacebar = document.createElementNS(svgNs, "path");
  spacebar.setAttribute("d", "M8.5 16h7");

  svg.append(paper, platen, body, keysTop, spacebar);
  el.appendChild(svg);
}
/* tn-patch:hermes-machine-v1 */
/* tn-patch:classic-symmetric-levers-v1 */
/* tn-patch:hermes-swap-levers-v1 */
/* tn-patch:render-machine-full-off-v1 */
const { createMachine, createBraunMachine, createHermesMachine } = require("../machine-bundle.js");
const { ambientFloor, buildRig, toUnit } = require("./light-model.js");
const { GlowLayer } = require("./glow-layer.js");
const { PaperLight } = require("./paper-light.js");
const { PaperBackdropLayer } = require("./paper-backdrop.js");
/* tn-patch:theater-wings-v1 */
const { TheaterWingsLayer, CURTAIN_PALETTES } = require("./theater-wings.js");
const { renderBraunOfflineSound, playBraunLive } = require("./braun-audio.js");
/* tn-patch:typewriter-audio-module-v1 */
/* tn-patch:audio-voices-cleanup-v1 */
const { TypewriterAudio } = require("./typewriter-audio.js");
/* tn-patch:dynamic-ink-engine-v1 */
/* tn-patch:ink-machine-guard-only-v1 */
const { TypewriterInkEngine, INK_PRESETS } = require("./ink-engine.js");
const { VictorianDeskLamp } = require("./desk-lamp.js");
const {
  LightingController,
  ReadingFocusTracker,
} = require("./light-controller.js");
/* tn-patch:i18n-beta-settings-v1 */
/* tn-patch:settings-all-collapsible-v1 */
const { t: i18nT, normalizeLang } = require("./i18n.js");
/* tn-patch:reading-to-edit-standby-v1 */
const { ReadingToEditStandbyController } = require("./cursor-standby.js");

const DEFAULT_SETTINGS = {
  printheadStyle: "standard-block",
  enabled: true,
  /* tn-patch:ui-language-dropdown-v1 */
  uiLanguage: "zh",
  cursorPosition: 72,
  paper: "laid",
  filterStyle: "clean",
  filterStrength: 299,
  syncFilterWithLamp: false,
  lampOffFilterStrength: 152,
  machineStyle: "braun",
  renderMachine: true,
  headMotionIntensity: 15,
  braunLedBreath: 20,
  braunLightSet: "auto",
  room: "braun-amber-orange",
  sound: true,
  marginBell: true,
  volume: 30,
  voice: "braun",
  telegraphWpm: 26,
  telegraphInterrupt: false,
  lighting: true,
  lightSource: "desk-lamp",
  readingLightSource: "desk-lamp",
  lightIntensity: 80,
  dust: false,
  reducedMotion: false,
  realisticDeskLamp: true,
  physicalPaperFeed: true,
  deferEditWakeUntilClick: true,
  /* tn-patch:bg-toggle-moonlight-cleanup-v1 */
  renderBackground: false,
  paperBackdrop: "cyberpunk",
  theaterCurtain: "burgundy",
  /* tn-patch:ink-vault-store-hydrate-fix-v1 */
};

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
    return FULLWIDTH_TO_ASCII[event.key] || event.key;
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

const PAPERS = {
  onionskin: {
    name: "葱皮纸",
    color: "#f2f1ea",
    ink: "#29231d",
    accent: "#9b7540",
    dark: false,
    surface: {
      crinkle: 0.08,
      felt: 0,
      laid: 0,
      linen: 0,
      mottle: 0.04,
      age: 0,
    },
  },
  cotton: {
    name: "棉纸",
    color: "#eee6d5",
    ink: "#2a2019",
    accent: "#a77b3e",
    dark: false,
    surface: { crinkle: 0.3, felt: 1, laid: 0, linen: 0, mottle: 0.08, age: 0 },
  },
  laid: {
    name: "条纹纸",
    color: "#f1e9d6",
    ink: "#2b231c",
    accent: "#96703b",
    dark: false,
    surface: {
      crinkle: 0.22,
      felt: 0,
      laid: 1,
      linen: 0,
      mottle: 0.18,
      age: 0,
    },
  },
  linen: {
    name: "亚麻纸",
    color: "#ebe5d8",
    ink: "#2a211b",
    accent: "#927044",
    dark: false,
    surface: { crinkle: 0.2, felt: 0, laid: 0, linen: 1, mottle: 0.08, age: 0 },
  },
  parchment: {
    name: "羊皮纸",
    color: "#efdfbd",
    ink: "#30251a",
    accent: "#946a35",
    dark: false,
    surface: {
      crinkle: 0.25,
      felt: 0,
      laid: 0,
      linen: 0,
      mottle: 1,
      age: 0.75,},
  },
  night: {
    name: "夜间纸",
    color: "#1d1a20",
    ink: "#e6e1ea",
    accent: "#c5b9e8",
    dark: true,
    surface: { crinkle: 0.3, felt: 0, laid: 0, linen: 0, mottle: 0.1, age: 0 },
  },
};

const ROOMS = {
  "paper-and-ink": {
    name: "纸与墨水",
    room: "#241a14",
    trim: "#c9a35c",
    lamp: "#ffd29a",
    source: "carriage",
    position: { x: 0.5, y: 1 },
    shade: 0.42,
    metal: "#b8904c",
  },
  "midnight-study": {
    name: "午夜书房",
    room: "#140f0b",
    trim: "#c9a45c",
    lamp: "#ffb35c",
    source: "desk-lamp",
    position: { x: 0.84, y: 0.04 },
    shade: 0.5,
    metal: "#c9a45c",
  },
  "moonlit-poetry": {
    name: "月下诗笺",
    room: "#0e0e1a",
    trim: "#b7bdd6",
    lamp: "#c9d4ff",
    source: "moonlight",
    position: { x: 0.14, y: -0.1 },
    shade: 0.48,
    metal: "#aeb4c8",
  },
  "braun-cobalt": {
    name: "钴蓝光晕",
    room: "#131d2e",
    trim: "#5b8fd9",
    lamp: "#72afff",
    source: "carriage",
    position: { x: 0.5, y: 1 },
    shade: 0.44,
    metal: "#5b8fd9",
  },
  "braun-mercury": {
    name: "水银电气",
    room: "#181c22",
    trim: "#c6d4e6",
    lamp: "#e4f0ff",
    source: "carriage",
    position: { x: 0.5, y: 1 },
    shade: 0.38,
    metal: "#c6d4e6",
  },
  "braun-amber-orange": {
    name: "琥珀橘黄",
    room: "#24180f",
    trim: "#e0892c",
    lamp: "#ffa842",
    source: "carriage",
    position: { x: 0.5, y: 1 },
    shade: 0.44,
    metal: "#e0892c",
  },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function setPaperFilterStyle(element, style) {
  element.dataset.filterStyle =
    style === "hokkaido-blue-hour" ? "hokkaido-blue-hour" : "clean";
}

function machineLayout(width, height, readingMode = false, stageBox = null, hideMachine = false) {
  const noMachine = readingMode || hideMachine;
  const stageX = stageBox && Number.isFinite(stageBox.x) ? Math.max(0, Math.round(stageBox.x)) : 0;
  const stageW =
    stageBox && Number.isFinite(stageBox.width)
      ? Math.max(160, Math.min(width - stageX, Math.round(stageBox.width)))
      : width;
  const leftWing = stageX;
  const rightWing = Math.max(0, Math.round(width - (stageX + stageW)));
  const machineHeight = noMachine ? 0 : clamp(height * 0.3, 160, 300);
  const margins = stageW < 720 ? 40 : 2 * clamp(stageW * 0.04, 18, 64);
  const narrowest = Math.round(Math.max(160, Math.min(stageW - margins, 1240)));
  const localMargin = Math.round((stageW - narrowest) / 2);
  const margin = stageX + localMargin;
  const reach = Math.min(localMargin * 0.45, 90);
  const platen = { left: margin - reach, right: margin + narrowest + reach };
  const sheetWidth = narrowest + 2 * reach;
  const sheetX = platen.left;
  const machineTop = height - machineHeight;
  const platenRadius = machineHeight * 0.12;
  const platenY = noMachine ? height : machineTop + machineHeight * 0.24;
  const bailY = noMachine ? height : machineTop + machineHeight * 0.08;
  return {
    width,
    height,
    machine: !noMachine,
    stageX,
    stageWidth: stageW,
    leftWing,
    rightWing,
    machineHeight,
    machineTop,
    sheet: {
      x: sheetX,
      y: -12,
      width: sheetWidth,
      height: Math.ceil(platenY + 12),
    },
    margin,
    platen,
    platenY,
    platenRadius,
    bailY,
    headRailY: platenY + platenRadius * 1.35,
    lampY: bailY + 12,
    text: {
      x: sheetX,
      y: 0,
      width: sheetWidth,
      height: noMachine ? height : Math.max(80, Math.round(bailY - 16)),
    },
  };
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

class TypewriterNocturnePlugin extends Plugin {
  async onload() {
    const savedSettings = await this.loadData();
    this.settings = Object.assign({}, DEFAULT_SETTINGS, savedSettings);
    this.settings.uiLanguage = normalizeLang(this.settings.uiLanguage);
    this.settings.renderBackground = false;
    if (savedSettings && Number(savedSettings.cursorPosition) === 44) {
      this.settings.cursorPosition = DEFAULT_SETTINGS.cursorPosition;
    }
    if (
      this.settings.voice === "whisper" ||
      this.settings.voice === "portable" ||
      this.settings.voice === "electric"
    ) {
      this.settings.voice = "standard";
    }
    this.stages = new Map();
    this.stageCache = new Map();
    this.leafSurfaces = new Map();
    this.baselineCenterWidth = 0;
    this.rememberedLeftSplit = 280;
    /* tn-patch:moonlight-shift-clean-right-v2 */
    /* tn-patch:hermes-full-wings-v6 */
    this.anchorScreenX = null;
    /* tn-patch:theater-transition-v2 */
    this.wingsActive = false;
    this.wasLeftCollapsed = false;
    this.wingSettleTimer = null;
    /* tn-patch:stage-lock-v3 */
    this.lampButtons = new Map();
    this.deskLampMemory = null;
    this.modeToggleButtons = new Map();
    this.frames = new Set();
    this.alignmentScheduled = false;
    this.pendingCaretRecenter = false;
    this.currentLeaf = null;
    this.audio = new TypewriterAudio(() => this.settings, {
      random,
      clamp,
      MORSE,
      SOUND_DURATIONS,
      SOUND_LOUDNESS,
      SOUND_VOICES,
      renderOfflineSound,
      renderBraunOfflineSound,
      playBraunLive,
    });
    this.lighting = new LightingController(this);
    this.lighting.normalizeSettings();
    this.standby = new ReadingToEditStandbyController(this);
    this.standby.bindDomEvents();
    this.ink = new TypewriterInkEngine(this);
    const inkExt = this.ink.createEditorExtension();
    if (inkExt && inkExt.length) this.registerEditorExtension(inkExt);
    this.registerMarkdownPostProcessor((el, ctx) => this.ink.applyReadingMarks(el, ctx));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => this.ink.onFileRename(file, oldPath)));
    this.registerEvent(this.app.vault.on("delete", (file) => this.ink.onFileDelete(file)));
    await this.ink.loadStore();
    if (Object.prototype.hasOwnProperty.call(this.settings, "inkColor")) {
      delete this.settings.inkColor;
    }
    if (!document.getElementById("tn-physical-paper-feed-style")) {
      const feedStyle = document.createElement("style");
      feedStyle.id = "tn-physical-paper-feed-style";
      feedStyle.textContent = [
        ".tn-nocturne-active:not(.tn-reading-mode) > .cm-editor > .cm-scroller > .cm-sizer{padding-bottom:var(--tn-paper-feed-pad-bottom,0px)!important;}",
        ".tn-nocturne-active.tn-physical-feed:not(.tn-reading-mode) > .cm-editor > .cm-scroller > .cm-sizer{padding-top:var(--tn-paper-feed-pad-top,0px)!important;}",
        ".tn-backdrop-layer{position:absolute;pointer-events:none;display:none;}",
        ".tn-wings-layer{position:absolute;pointer-events:none;z-index:1;display:none;overflow:hidden;}",
        ".workspace-leaf-content.tn-view-active > .view-content{overflow:hidden!important;}",
        ".tn-nocturne-active.tn-has-left-wing:not(.tn-mode-off) > .cm-editor,",
        ".tn-nocturne-active.tn-reading-mode.tn-has-left-wing:not(.tn-mode-off) > .markdown-preview-view{padding-left:var(--tn-wing-left,0px)!important;box-sizing:border-box!important;}",
      ].join("");
      document.head.appendChild(feedStyle);
    }
    /* tn-patch:shared-surface-no-flash-v2 */
/* tn-patch:reading-blockquote-v1 */
    if (!document.getElementById("tn-reading-blockquote-style")) {
      const bqStyle = document.createElement("style");
      bqStyle.id = "tn-reading-blockquote-style";
      bqStyle.textContent = [
        ".tn-nocturne-active.tn-reading-mode:not(.tn-mode-off):not(.tn-paper-dark){",
        "--blockquote-background-color:rgba(42,34,26,0.09);",
        "--blockquote-border-color:rgba(42,34,26,0.36);",
        "--blockquote-color:var(--tn-ink,#2b231c);",
        "}",
        ".tn-nocturne-active.tn-reading-mode:not(.tn-mode-off):not(.tn-paper-dark) .markdown-preview-view blockquote{",
        "background:rgba(42,34,26,0.09)!important;",
        "background-color:rgba(42,34,26,0.09)!important;",
        "background-image:none!important;",
        "backdrop-filter:none!important;",
        "box-shadow:none!important;",
        "border-left-color:rgba(42,34,26,0.36)!important;",
        "color:var(--tn-ink,#2b231c)!important;",
        "}",
        ".tn-nocturne-active.tn-reading-mode:not(.tn-mode-off):not(.tn-paper-dark) .markdown-preview-view blockquote p{",
        "background:transparent!important;",
        "color:var(--tn-ink,#2b231c)!important;",
        "}",
      ].join("");
      document.head.appendChild(bqStyle);
    }
/* tn-patch:table-header-edit-v1 */
    if (!document.getElementById("tn-table-cell-edit-style")) {
      const tableEditStyle = document.createElement("style");
      tableEditStyle.id = "tn-table-cell-edit-style";
      tableEditStyle.textContent = [
        ".tn-nocturne-active:not(.tn-mode-off) .cm-table-widget :is(.table-cell-wrapper,.cm-editor,.cm-scroller,.cm-sizer,.cm-content,.cm-line,.cm-activeLine){",
        "background:transparent!important;",
        "background-color:transparent!important;",
        "background-image:none!important;",
        "box-shadow:none!important;",
        "}",
      ].join("");
      document.head.appendChild(tableEditStyle);
    }
/* tn-patch:blocks-contrast-v2 */
    if (!document.getElementById("tn-blocks-contrast-style")) {
      const blocksStyle = document.createElement("style");
      blocksStyle.id = "tn-blocks-contrast-style";
      blocksStyle.textContent = [
        /* 1. 浅色纸面语义变量重映射（适配深色主题下的浅色纸张） */
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark){",
        "--text-normal:var(--tn-ink,#2b231c);",
        "--text-muted:#4f4439;",
        "--text-faint:#6b5d50;",
        "--text-accent:#7a4b1f;",
        "--text-accent-hover:#5c3512;",
        "--code-normal:#241e18;",
        "--code-background:rgba(42,34,26,0.065);",
        "--code-comment:#665c52;",
        "--code-function:#1d4e78;",
        "--code-keyword:#8b2c1a;",
        "--code-important:#9a3412;",
        "--code-operator:#5c3d2e;",
        "--code-property:#1d575c;",
        "--code-punctuation:#4f443a;",
        "--code-string:#285b2c;",
        "--code-tag:#7c2b3c;",
        "--code-value:#5f378d;",
        "--table-background:rgba(42,34,26,0.04);",
        "--table-header-background:rgba(42,34,26,0.09);",
        "--table-header-background-hover:rgba(42,34,26,0.13);",
        "--table-border-color:rgba(42,34,26,0.22);",
        "--table-text-color:var(--tn-ink,#2b231c);",
        "--table-header-color:#1e1813;",
        "--metadata-label-text-color:#4f4439;",
        "--metadata-input-text-color:var(--tn-ink,#2b231c);",
        "--metadata-border-color:rgba(42,34,26,0.18);",
        "--bases-table-header-color:#1e1813;",
        "--bases-table-border-color:rgba(42,34,26,0.22);",
        "--bases-table-cell-background-active:rgba(42,34,26,0.08);",
        "--background-modifier-border:rgba(42,34,26,0.2);",
        "--background-modifier-hover:rgba(42,34,26,0.08);",
        "}",
        /* 2. 数学块与行内公式（编辑态源码 + MathJax 渲染态） */
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-math,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-math,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .math-block,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) mjx-container,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) mjx-math{color:#261f19!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-formatting-math,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-formatting-math-begin,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-formatting-math-end{color:#6b4b32!important;opacity:0.92!important;}",
        /* 3. 代码块与行内代码（底板压痕 + 钢笔墨水高对比度语法色） */
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-hmd-codeblock{color:#241e18!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock{background-color:rgba(42,34,26,0.055)!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-inline-code{color:#2c1e16!important;background-color:rgba(42,34,26,0.085)!important;border-radius:3px;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-comment{color:#665c52!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-keyword,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-tag{color:#8b2c1a!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-string,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-string-2{color:#285b2c!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-def,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-variable-2,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-type{color:#1d4e78!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-property,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-attribute{color:#1d575c!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-number,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-atom{color:#5f378d!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-operator,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-bracket,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-meta{color:#4f443a!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .HyperMD-codeblock .cm-formatting-code-block{color:#6b4b32!important;}",
        /* 4. 数据库（Obsidian Bases / Dataview）、嵌入表格、属性面板与 Callout */
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-embed-block,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-view,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-table,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-table-cell,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-table-header,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-cards-item,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .dataview,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .block-language-dataview,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .block-language-base,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .metadata-container,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .callout,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) table{color:var(--tn-ink,#2b231c)!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-view,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .block-language-base,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .block-language-dataview,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .metadata-container{background-color:rgba(42,34,26,0.045)!important;border-color:rgba(42,34,26,0.2)!important;border-radius:6px;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-view input,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-view button,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-view .bases-toolbar,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .metadata-container input,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .metadata-property-key,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .metadata-property-value{color:var(--tn-ink,#2b231c)!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-embed-block th,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-embed-block td,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-table-header,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-table-cell{border-color:rgba(42,34,26,0.22)!important;color:var(--tn-ink,#2b231c)!important;}",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .cm-embed-block th,",
        ".tn-nocturne-active:not(.tn-mode-off):not(.tn-paper-dark) .bases-table-header{background-color:rgba(42,34,26,0.09)!important;font-weight:600;}",
      ].join("");
      document.head.appendChild(blocksStyle);
    }

    this.addRibbonIcon("type", this.t("ribbon.toggle"), () =>
      this.toggleMode(),
    );
    this.addCommand({
      id: "toggle-typewriter-nocturne",
      name: this.t("cmd.toggleMode"),
      callback: () => this.toggleMode(),
    });
    this.addCommand({
      id: "toggle-nocturne-lamp",
      name: this.t("cmd.toggleLamp"),
      callback: () => this.toggleLamp(),
    });
    this.addCommand({
      id: "toggle-nocturne-sound",
      name: this.t("cmd.toggleSound"),
      callback: () => this.toggleSound(),
    });
    this.addCommand({
      id: "toggle-nocturne-background",
      name: this.t("cmd.toggleBackground"),
      callback: () => this.toggleBackground(),
    });
    this.addCommand({
      id: "nocturne-recenter-cursor",
      name: this.t("cmd.recenterCursor"),
      callback: () => this.scheduleCursorSync(true),
    });
    this.addCommand({
      id: "nocturne-repair-ink",
      name: this.t("cmd.repairInk"),
      callback: () => this.repairInkMarks(),
    });
    this.addCommand({
      id: "nocturne-cycle-ink",
      name: this.t("cmd.cycleInk"),
      callback: () => this.cycleInk(),
    });
    this.settingTab = new TypewriterSettingTab(this.app, this);
    this.addSettingTab(this.settingTab);

    this.status = this.addStatusBarItem();
    this.status.addClass("tn-status-clickable");
    this.status.setAttr("aria-label", this.t("cmd.toggleMode"));
    this.status.addEventListener("click", () => this.toggleMode());

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => this.refreshViews()),
    );
    this.registerEvent(
      this.app.workspace.on("file-open", () => this.refreshViews()),
    );
    this.registerEvent(
      this.app.workspace.on("layout-change", () => this.refreshViews()),
    );
    this.registerEvent(
      this.app.workspace.on("editor-change", () =>
        this.scheduleCursorSync(true),
      ),
    );

    this.registerDomEvent(document, "keydown", (e) => this.onKeyDown(e), true);
    this.registerDomEvent(
      document,
      "keyup",
      (e) => {
        if (this.isInsideActiveEditor(e)) this.scheduleCursorSync(true);
      },
      true,
    );
    this.registerDomEvent(
      document,
      "pointerup",
      (e) => {
        if (this.isInsideActiveEditor(e)) {
          const cm = this.getCM(this.getActiveView());
          const stage = this.activeStage();
          if (cm && cm.state.selection.ranges.some((r) => !r.empty))
            this.audio.play("select", false, stage ? stage.pan() : 0);
          if (
            cm &&
            (cm.hasFocus ||
              (cm.contentDOM && cm.contentDOM.contains(document.activeElement)))
          )
            this.scheduleCursorSync(true);
        }
      },
      true,
    );
    this.registerDomEvent(
      document,
      "compositionstart",
      (e) => {
        if (this.isInsideActiveEditor(e)) {
          this.isComposingText = true;
          this._compStartMarginSnap = this.captureVisualLineSnapshot();
        }
      },
      true,
    );
    this.registerDomEvent(
      document,
      "compositionend",
      (e) => {
        if (this.isInsideActiveEditor(e)) {
          if (this.ink) this.ink.markUserInput();
          this.isComposingText = false;
          const st = this.activeStage();
          st?.strike(0.45);
          this.scheduleMarginBellCheck(st, { snap: this._compStartMarginSnap });
          this._compStartMarginSnap = null;
          this.scheduleCursorSync(true);
        }
      },
      true,
    );
    this.registerDomEvent(window, "resize", () => this.refreshViews());
    this.refreshViews();
    this.updateStatus();
  }

  onunload() {
    for (const id of this.frames) cancelAnimationFrame(id);
    this.frames.clear();
    for (const pair of this.stageCache.values()) {
      if (pair.edit) pair.edit.destroy();
      if (pair.reading) pair.reading.destroy();
    }
    this.stageCache.clear();
    this.stages.clear();
    if (this.leafSurfaces) {
      for (const leaf of Array.from(this.leafSurfaces.keys())) {
        this.destroyLeafSurface(leaf);
      }
      this.leafSurfaces.clear();
    }
    /* tn-patch:leak-and-perf-cleanup-v1 */
    this.destroyLampHoverToolbar();
    document.querySelectorAll(".tn-view-active").forEach((el) => {
      el.classList.remove("tn-view-active");
      el.style.removeProperty("--tn-room");
      el.style.removeProperty("--tn-paper");
      el.style.removeProperty("--tn-ink");
    });
    for (const btn of this.lampButtons.values()) btn.remove();
    for (const btn of this.modeToggleButtons.values()) btn.remove();
    this.modeToggleButtons.clear();
    this.lampButtons.clear();
    this.audio.destroy();
    if (this.ink) this.ink.destroy();
    if (this.standby) this.standby.destroy();
    if (this.wingSettleTimer) {
      clearTimeout(this.wingSettleTimer);
      this.wingSettleTimer = null;
    }
    const feedStyleEl = document.getElementById("tn-physical-paper-feed-style");
    if (feedStyleEl) feedStyleEl.remove();
    const bqStyleEl = document.getElementById("tn-reading-blockquote-style");
    if (bqStyleEl) bqStyleEl.remove();
    const tableEditStyleEl = document.getElementById("tn-table-cell-edit-style");
    if (tableEditStyleEl) tableEditStyleEl.remove();
    const blocksStyleEl = document.getElementById("tn-blocks-contrast-style");
    if (blocksStyleEl) blocksStyleEl.remove();
    const settingsStyleEl = document.getElementById("tn-settings-ui-style");
    if (settingsStyleEl) settingsStyleEl.remove();
    document.querySelectorAll(".tn-nocturne-active").forEach((el) => {
      el.classList.remove(
        "tn-nocturne-active",
        "tn-reading-mode",
        "tn-mode-off",
        "tn-paper-dark",
        "tn-physical-feed",
      );
      delete el.dataset.paper;
      delete el.dataset.room;
      delete el.dataset.filterStyle;
      for (const v of [
        "--tn-paper",
        "--tn-ink",
        "--tn-accent",
        "--tn-room",
        "--tn-metal",
        "--tn-light-color",
        "--tn-machine-height",
        "--tn-editor-paper-left",
        "--tn-editor-paper-right",
        "--tn-paper-text-height",
        "--tn-paper-tail-height",
        "--tn-paper-feed-pad-top",
        "--tn-paper-feed-pad-bottom",
      ]) {
        el.style.removeProperty(v);
      }
    });
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.refreshViews();
    this.updateStatus();
    if (this.lighting) this.lighting.syncUI();
  }

  applyPaperFilter() {
    for (const stage of this.stages.values()) {
      setPaperFilterStyle(stage.source, this.settings.filterStyle);
      stage.renderLight();
    }
  }

  t(key, params = null, fallback = null) {
    const lang = normalizeLang(this.settings && this.settings.uiLanguage);
    return i18nT(lang, key, params, fallback);
  }

  trRoomName(roomId) {
    const cfg = ROOMS[roomId];
    return this.t("opt.room." + roomId, null, (cfg && cfg.name) || roomId);
  }

  onLanguageChanged() {
    this.updateStatus();
    this.destroyLampHoverToolbar();
    for (const leaf of this.getMarkdownLeaves()) {
      if (!leaf || !leaf.view) continue;
      const isReading =
        typeof leaf.view.getMode === "function" &&
        leaf.view.getMode() === "preview";
      this.syncMachineStyleButton(leaf, isReading);
      this.syncLampButton(leaf);
    }
  }

  updateStatus() {
    if (!this.status) return;
    this.status.setText(
      this.t(this.settings.enabled ? "status.on" : "status.off"),
    );
    this.status.setAttr("aria-label", this.t("cmd.toggleMode"));
    this.status.toggleClass("is-active", this.settings.enabled);
  }

  async resetSettings() {
    const keepLang = normalizeLang(this.settings && this.settings.uiLanguage);
    this.settings = Object.assign({}, DEFAULT_SETTINGS, {
      uiLanguage: keepLang,
      renderBackground: false,
    });
    this.audio.stopTelegraph();
    await this.saveSettings();
    if (
      this.settingTab &&
      this.settingTab.containerEl &&
      this.settingTab.containerEl.isConnected
    ) {
      this.settingTab.display();
    }
    new Notice(this.t("notice.reset"));
  }

  async toggleMode() {
    this.settings.enabled = !this.settings.enabled;
    if (!this.settings.enabled) this.audio.stopTelegraph();
    await this.saveSettings();
    new Notice(this.t(this.settings.enabled ? "notice.modeOn" : "notice.modeOff"));
    if (this.settings.enabled) this.scheduleCursorSync(true);
  }

  getFirstRoomForMachineStyle(style) {
    const s = this.settings || {};
    const setMode = s.braunLightSet || "auto";
    const useBraun =
      setMode === "braun" || (setMode === "auto" && style === "braun");
    return useBraun ? "braun-cobalt" : "paper-and-ink";
  }

  async applyMachineStyleChange(next, { showNotice = false } = {}) {
    const s = this.settings;
    const wasLit = !!s.lighting || !!this._relightAfterMachineSwap;
    const mode = this.lighting
      ? this.lighting.getLightSource()
      : s.lightSource || "carriage";
    const firstRoom = this.getFirstRoomForMachineStyle(next);

    s.machineStyle = next;
    if (this.ink) this.ink.onMachineStyleChange(next);
    s.room = firstRoom;

    if (wasLit && mode === "carriage" && s.renderMachine !== false) {
      // 文字聚焦开灯状态：先关灯，待旧机下撤、新机升起到位后再开灯并落定配套组首项
      s.lighting = false;
      this._relightAfterMachineSwap = true;
      this._relightTargetRoom = firstRoom;
    } else {
      // 复古台灯 / 窗格日影：不关灯；原本关灯则保持关灯
      this._relightAfterMachineSwap = false;
      this._relightTargetRoom = null;
      s.lighting = wasLit;
    }

    this.syncVoiceForMachineStyle(next);
    await this.saveSettings();

    // 若当前没有活跃的编辑态 3D 换机过渡（例如在阅读视图或未开启打字机），立即收尾防止卡在关灯态
    const activeStage = this.activeStage();
    if (
      this._relightAfterMachineSwap &&
      (!activeStage || activeStage.isReading || !activeStage.pendingMachine)
    ) {
      this._relightAfterMachineSwap = false;
      s.room = this._relightTargetRoom || firstRoom;
      this._relightTargetRoom = null;
      s.lighting = true;
      await this.saveSettings();
    }

    if (
      this.settingTab &&
      this.settingTab.containerEl &&
      this.settingTab.containerEl.isConnected
    ) {
      this.settingTab.display();
    }
    if (showNotice) {
      new Notice(this.t("notice.machineSwitched", { name: this.t("opt.machine." + next) }));
    }
  }

  async cycleMachineStyle() {
    const s = this.settings;
    const order = ["classic", "braun", "hermes"];
    const cur = order.includes(s.machineStyle) ? s.machineStyle : "classic";
    const next = order[(order.indexOf(cur) + 1) % order.length];
    await this.applyMachineStyleChange(next, { showNotice: true });
  }

  async toggleLamp() {
    this._relightAfterMachineSwap = false;
    this._relightTargetRoom = null;
    this.settings.lighting = !this.settings.lighting;
    try {
      this.audio.play("switch", false, this.activeStage()?.pan() || 0);
    } catch (_) {}
    await this.saveSettings();
  }

  syncVoiceForMachineStyle(style) {
    const s = this.settings;
    if (s.voice === "telegraph") return;
    if (style === "braun") {
      if (s.voice !== "braun" && s.voice !== "hermes") this._lastClassicVoice = s.voice;
      s.voice = "braun";
    } else if (style === "hermes") {
      if (s.voice !== "braun" && s.voice !== "hermes") this._lastClassicVoice = s.voice;
      s.voice = "hermes";
    } else if (s.voice === "braun" || s.voice === "hermes") {
      s.voice = "standard";
    }
  }

  getExistingSixPresets() {
    if (typeof ROOMS === "undefined" || !ROOMS) return [];
    return Object.entries(ROOMS)
      .slice(0, 6)
      .map(([id, cfg]) => ({
        id,
        name: this.trRoomName(id),
        lamp: (cfg && cfg.lamp) || "#ffd29a",
      }));
  }

  ensureLampHoverToolbar() {
    if (this._lampHoverEl && this._lampHoverEl.isConnected)
      return this._lampHoverEl;
    const bar = document.createElement("div");
    bar.className = "tn-lamp-hover-toolbar";
    bar.style.cssText = [
      "position:fixed;",
      "z-index:1000;",
      "display:none;",
      "flex-direction:column;",
      "gap:7px;",
      "padding:7px 8px;",
      "border-radius:10px;",
      "background:rgba(24,26,30,0.95);",
      "border:1px solid rgba(214,178,106,0.34);",
      "box-shadow:0 8px 24px rgba(0,0,0,0.45);",
      "backdrop-filter:blur(8px);",
      "color:#ece8de;",
      "user-select:none;",
    ].join("");

    const row1 = document.createElement("div");
    row1.style.cssText = "display:flex;align-items:center;gap:7px;";

    const row2 = document.createElement("div");
    row2.style.cssText = "display:flex;align-items:center;gap:7px;";

    const makeSquareBtn = (title, svgMarkup) => {
      const b = document.createElement("button");
      b.type = "button";
      b.title = title;
      b.setAttribute("aria-label", title);
      b.innerHTML = svgMarkup;
      b.style.cssText = [
        "width:30px;",
        "height:30px;",
        "padding:0;",
        "display:inline-flex;",
        "align-items:center;",
        "justify-content:center;",
        "border-radius:7px;",
        "border:1px solid rgba(255,255,255,0.12);",
        "background:rgba(255,255,255,0.04);",
        "color:#cfc9bc;",
        "cursor:pointer;",
        "flex-shrink:0;",
        "transition:background 140ms ease,border-color 140ms ease,color 140ms ease,opacity 140ms ease;",
      ].join("");
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      b.addEventListener("pointerenter", () => {
        b.style.background = "rgba(214,178,106,0.18)";
        b.style.borderColor = "rgba(214,178,106,0.48)";
        b.style.color = "#f6e7c1";
      });
      b.addEventListener("pointerleave", () => {
        this.refreshLampHoverDockState();
      });
      return b;
    };

    // 第一排：统一排列与名称 —— 文字聚焦、复古台灯、窗格日影
    const modeDefs = [
      {
        id: "carriage",
        title: this.t("opt.lightSource.carriage"),
        svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l1 4H8z"/><path d="M8 8l-4 11h16L16 8" fill="currentColor" fill-opacity="0.16"/><line x1="12" y1="11" x2="12" y2="17"/></svg>',
      },
      {
        id: "desk-lamp",
        title: this.t("opt.lightSource.desk-lamp"),
        svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11h14l-1.5-4h-11z"/><path d="M12 7V4h5v16"/><path d="M13 20h7"/></svg>',
      },
      {
        id: "moonlight",
        title: this.t("opt.lightSource.moonlight"),
        svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="4" y1="12" x2="20" y2="12"/></svg>',
      },
    ];

    this._lampModeBtns = new Map();
    for (const item of modeDefs) {
      const b = makeSquareBtn(item.title, item.svg);
      b.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await this.lighting.setLightSource(item.id, {
          toggleRealisticLamp: true,
          playSound: true,
        });
      });
      this._lampModeBtns.set(item.id, b);
      row1.append(b);
    }

    // 第二排：现有六种环境/灯光预设四方圆角图标
    this._lampPresetBtns = new Map();
    for (const preset of this.getExistingSixPresets()) {
      const pb = document.createElement("button");
      pb.type = "button";
      pb.title = preset.name;
      pb.setAttribute("aria-label", preset.name);
      pb.innerHTML = `<span style="display:block;width:14px;height:14px;border-radius:4px;background:${preset.lamp};box-shadow:0 0 8px ${preset.lamp}66;"></span>`;
      pb.style.cssText = [
        "width:30px;",
        "height:30px;",
        "padding:0;",
        "display:inline-flex;",
        "align-items:center;",
        "justify-content:center;",
        "border-radius:7px;",
        "border:1px solid rgba(255,255,255,0.12);",
        "background:rgba(255,255,255,0.04);",
        "cursor:pointer;",
        "flex-shrink:0;",
        "transition:background 140ms ease,border-color 140ms ease;",
      ].join("");
      pb.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      pb.addEventListener("pointerenter", () => {
        pb.style.background = "rgba(255,255,255,0.14)";
        pb.style.borderColor = preset.lamp;
      });
      pb.addEventListener("pointerleave", () => {
        this.refreshLampHoverDockState();
      });
      pb.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await this.lighting.setRoom(preset.id, { playSound: true });
      });
      this._lampPresetBtns.set(preset.id, pb);
      row2.append(pb);
    }

    if (!document.getElementById("tn-lamp-hover-slider-style")) {
      const styleEl = document.createElement("style");
      styleEl.id = "tn-lamp-hover-slider-style";
      styleEl.textContent = [
        ".tn-lamp-brightness-range{-webkit-appearance:none;appearance:none;flex:1;height:4px;border-radius:999px;outline:none;cursor:pointer;background:linear-gradient(90deg,#d6b26a var(--tn-pct,78%),rgba(255,255,255,0.16) var(--tn-pct,78%));}",
        ".tn-lamp-brightness-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:12px;height:12px;border-radius:50%;background:#ffe7b3;border:1.5px solid #c99d4c;box-shadow:0 0 6px rgba(214,178,106,0.65);cursor:pointer;transition:transform 120ms ease;}",
        ".tn-lamp-brightness-range::-webkit-slider-thumb:hover{transform:scale(1.15);}",
        "body.tn-lamp-popover-open .tooltip{display:none!important;opacity:0!important;visibility:hidden!important;}",
      ].join("");
      document.head.appendChild(styleEl);
    }

    const row3 = document.createElement("div");
    row3.style.cssText =
      "display:flex;align-items:center;gap:7px;padding-top:4px;border-top:1px solid rgba(255,255,255,0.08);";

    const sunIcon = document.createElement("span");
    sunIcon.title = this.t("lamp.brightness");
    sunIcon.style.cssText =
      "display:inline-flex;align-items:center;justify-content:center;color:#d6b26a;opacity:0.9;flex-shrink:0;";
    sunIcon.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';

    const range = document.createElement("input");
    range.type = "range";
    range.min = "10";
    range.max = "100";
    range.step = "1";
    range.className = "tn-lamp-brightness-range";
    range.setAttribute("aria-label", this.t("lamp.brightness"));
    const initVal = this.lighting
      ? this.lighting.getIntensity()
      : clamp(Math.round(Number(this.settings?.lightIntensity ?? 80)), 10, 100);
    range.value = String(initVal);
    range.style.setProperty("--tn-pct", ((initVal - 10) / 90) * 100 + "%");

    const valLabel = document.createElement("span");
    valLabel.style.cssText =
      "font-size:11px;font-variant-numeric:tabular-nums;color:#dfd7c6;min-width:30px;text-align:right;flex-shrink:0;";
    valLabel.textContent = initVal + "%";

    range.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
    });
    range.addEventListener("input", async (e) => {
      e.stopPropagation();
      const v = Number(range.value);
      range.style.setProperty("--tn-pct", ((v - 10) / 90) * 100 + "%");
      valLabel.textContent = v + "%";
      if (this.lighting) {
        await this.lighting.setIntensity(v);
      }
    });

    this._lampBrightnessInput = range;
    this._lampBrightnessVal = valLabel;
    row3.append(sunIcon, range, valLabel);

    bar.append(row1, row2, row3);
    bar.addEventListener("pointerenter", () => {
      this.clearLampHoverTimer();
    });
    bar.addEventListener("pointerleave", () => {
      this.scheduleHideLampHoverToolbar();
    });

    document.body.append(bar);
    this._lampHoverEl = bar;
    return bar;
  }

  getActiveLampMode() {
    return this.lighting ? this.lighting.getLightSource() : "desk-lamp";
  }

  refreshLampHoverDockState() {
    if (!this._lampModeBtns) return;
    const currentMode = this.getActiveLampMode();
    const isLampHidden =
      this.settings && this.settings.realisticDeskLamp === false;

    for (const [id, b] of this._lampModeBtns.entries()) {
      const selected = id === currentMode;
      if (id === "desk-lamp") {
        b.title = selected
          ? isLampHidden
            ? this.t("lamp.deskLampHidden")
            : this.t("lamp.deskLampVisible")
          : this.t("lamp.switchToDeskLamp");
        b.setAttribute("aria-label", b.title);
        b.style.opacity = selected && isLampHidden ? "0.58" : "1";
      }
      b.style.background = selected
        ? "rgba(214,178,106,0.26)"
        : "rgba(255,255,255,0.04)";
      b.style.borderColor = selected
        ? "rgba(214,178,106,0.68)"
        : "rgba(255,255,255,0.12)";
      b.style.color = selected ? "#ffe9b8" : "#bfb9ac";
      b.style.boxShadow = selected
        ? "inset 0 0 0 1px rgba(214,178,106,0.22)"
        : "none";
    }

    if (this._lampPresetBtns) {
      const curRoom = this.settings && this.settings.room;
      const anchorLeaf =
        this._activeLampLeaf ||
        this._hoveredLampLeaf ||
        this.app.workspace.activeLeaf;
      const anchorStage = anchorLeaf ? this.stages.get(anchorLeaf) : null;
      const isReadingCtx = anchorStage
        ? !!anchorStage.isReading
        : anchorLeaf &&
          anchorLeaf.view &&
          typeof anchorLeaf.view.getMode === "function" &&
          anchorLeaf.view.getMode() === "preview";
      const allowedIds = this.lighting
        ? this.lighting.getAllowedRoomIds(isReadingCtx)
        : [
            "paper-and-ink",
            "midnight-study",
            "moonlit-poetry",
            "braun-cobalt",
            "braun-mercury",
            "braun-amber-orange",
          ];
      const allowedSet = new Set(allowedIds);

      for (const [id, pb] of this._lampPresetBtns.entries()) {
        const visible = allowedSet.has(id);
        pb.style.display = visible ? "inline-flex" : "none";
        if (!visible) continue;
        const activePreset = id === curRoom;
        const cfg = (typeof ROOMS !== "undefined" && ROOMS[id]) || null;
        const hex = (cfg && cfg.lamp) || "#ffd29a";
        pb.style.background = activePreset
          ? "rgba(255,255,255,0.16)"
          : "rgba(255,255,255,0.04)";
        pb.style.borderColor = activePreset ? hex : "rgba(255,255,255,0.12)";
        pb.style.boxShadow = activePreset
          ? "0 0 0 1px " + hex + ", 0 0 10px " + hex + "55"
          : "none";
      }
    }

    if (this._lampBrightnessInput) {
      const curIntensity = this.lighting
        ? this.lighting.getIntensity()
        : clamp(
            Math.round(Number(this.settings?.lightIntensity ?? 80)),
            10,
            100,
          );
      this._lampBrightnessInput.value = String(curIntensity);
      this._lampBrightnessInput.style.setProperty(
        "--tn-pct",
        ((curIntensity - 10) / 90) * 100 + "%",
      );
      if (this._lampBrightnessVal)
        this._lampBrightnessVal.textContent = curIntensity + "%";
    }
  }

  clearLampHoverTimer() {
    if (this._lampHoverTimer) {
      clearTimeout(this._lampHoverTimer);
      this._lampHoverTimer = null;
    }
    if (this._lampOpenDelayTimer) {
      clearTimeout(this._lampOpenDelayTimer);
      this._lampOpenDelayTimer = null;
    }
  }

  hideLampHoverToolbarNow() {
    this.clearLampHoverTimer();
    document.body.classList.remove("tn-lamp-popover-open");
    if (this._lampHoverEl) this._lampHoverEl.style.display = "none";
  }

  isPointerStillOnLampBtn(btn) {
    if (!btn || !btn.isConnected) return false;
    try {
      if (typeof btn.matches === "function" && btn.matches(":hover"))
        return true;
    } catch (_) {}
    const pt = this._lastPointerPos;
    if (!pt) return false;
    const r = btn.getBoundingClientRect();
    return (
      pt.x >= r.left - 2 &&
      pt.x <= r.right + 2 &&
      pt.y >= r.top - 2 &&
      pt.y <= r.bottom + 2
    );
  }

  openLampHoverToolbarImmediately(anchorBtn, leaf) {
    if (!anchorBtn || !anchorBtn.isConnected) return;
    if (!this.settings || !this.settings.enabled || !this.settings.lighting) {
      this.hideLampHoverToolbarNow();
      return;
    }
    this._activeLampLeaf = leaf || null;
    if (this._lampHoverTimer) {
      clearTimeout(this._lampHoverTimer);
      this._lampHoverTimer = null;
    }
    if (this._lampOpenDelayTimer) {
      clearTimeout(this._lampOpenDelayTimer);
      this._lampOpenDelayTimer = null;
    }
    const bar = this.ensureLampHoverToolbar();
    this.refreshLampHoverDockState();
    document.body.classList.add("tn-lamp-popover-open");
    document.querySelectorAll(".tooltip").forEach((el) => el.remove());
    bar.style.display = "flex";
    const r = anchorBtn.getBoundingClientRect();
    const bw = bar.offsetWidth || 226;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - bw - 8, r.left + r.width * 0.5 - bw * 0.5),
    );
    const top = Math.min(window.innerHeight - 122, r.bottom + 6);
    bar.style.left = `${Math.round(left)}px`;
    bar.style.top = `${Math.round(top)}px`;
  }

  scheduleLampHoverToolbar(anchorBtn, leaf) {
    if (!anchorBtn || !anchorBtn.isConnected) return;
    this._hoveredLampBtn = anchorBtn;
    this._hoveredLampLeaf = leaf || null;
    if (!this.settings || !this.settings.enabled || !this.settings.lighting) {
      this.hideLampHoverToolbarNow();
      return;
    }
    if (this._lampHoverTimer) {
      clearTimeout(this._lampHoverTimer);
      this._lampHoverTimer = null;
    }
    if (this._lampOpenDelayTimer) {
      clearTimeout(this._lampOpenDelayTimer);
      this._lampOpenDelayTimer = null;
    }
    this._lampOpenDelayTimer = setTimeout(() => {
      this._lampOpenDelayTimer = null;
      if (!this.settings || !this.settings.enabled || !this.settings.lighting)
        return;
      if (!anchorBtn.isConnected || !this.isPointerStillOnLampBtn(anchorBtn))
        return;
      this.openLampHoverToolbarImmediately(anchorBtn, leaf);
    }, 500);
  }

  showLampHoverToolbar(anchorBtn, leaf) {
    this.scheduleLampHoverToolbar(anchorBtn, leaf);
  }

  syncLampHoverWhenLightStateChanges() {
    if (!this.settings || !this.settings.enabled || !this.settings.lighting) {
      this.hideLampHoverToolbarNow();
      return;
    }
    let targetBtn = this._hoveredLampBtn;
    let targetLeaf = this._hoveredLampLeaf;
    if (
      !targetBtn ||
      !targetBtn.isConnected ||
      !this.isPointerStillOnLampBtn(targetBtn)
    ) {
      targetBtn = null;
      targetLeaf = null;
      if (this.lampButtons) {
        for (const [lf, b] of this.lampButtons.entries()) {
          if (b && b.isConnected && this.isPointerStillOnLampBtn(b)) {
            targetBtn = b;
            targetLeaf = lf;
            break;
          }
        }
      }
    }
    if (targetBtn) {
      this._hoveredLampBtn = targetBtn;
      this._hoveredLampLeaf = targetLeaf;
      this.scheduleLampHoverToolbar(targetBtn, targetLeaf);
    }
  }

  scheduleHideLampHoverToolbar() {
    if (this._lampOpenDelayTimer) {
      clearTimeout(this._lampOpenDelayTimer);
      this._lampOpenDelayTimer = null;
    }
    if (this._lampHoverTimer) {
      clearTimeout(this._lampHoverTimer);
      this._lampHoverTimer = null;
    }
    this._lampHoverTimer = setTimeout(() => {
      this._lampHoverTimer = null;
      document.body.classList.remove("tn-lamp-popover-open");
      if (this._lampHoverEl) this._lampHoverEl.style.display = "none";
    }, 120);
  }

  bindLampHoverToolbar(btn, leaf) {
    if (!this._lampPointerTrackBound) {
      this._lampPointerTrackBound = true;
      this.registerDomEvent(
        window,
        "pointermove",
        (e) => {
          this._lastPointerPos = { x: e.clientX, y: e.clientY };
        },
        { passive: true },
      );
    }
    if (!btn || btn.dataset.tnHoverBound === "1") return;
    btn.dataset.tnHoverBound = "1";
    btn.removeAttribute("aria-label");
    btn.removeAttribute("title");
    const blockNativeTooltip = (e) => {
      if (this.settings && this.settings.enabled && this.settings.lighting) {
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function")
          e.stopImmediatePropagation();
      }
    };
    btn.addEventListener("mouseover", blockNativeTooltip, true);
    btn.addEventListener("mouseenter", blockNativeTooltip, true);
    btn.addEventListener("pointerenter", (e) => {
      this._lastPointerPos = { x: e.clientX, y: e.clientY };
      this.scheduleLampHoverToolbar(btn, leaf);
    });
    btn.addEventListener("pointerleave", () => {
      if (this._hoveredLampBtn === btn) {
        this._hoveredLampBtn = null;
        this._hoveredLampLeaf = null;
      }
      this.scheduleHideLampHoverToolbar();
    });
    btn.addEventListener("click", () => {
      setTimeout(() => {
        this.syncLampHoverWhenLightStateChanges();
      }, 0);
    });
  }

  destroyLampHoverToolbar() {
    this.clearLampHoverTimer();
    document.body.classList.remove("tn-lamp-popover-open");
    this._hoveredLampBtn = null;
    this._hoveredLampLeaf = null;
    if (this._lampHoverEl) {
      this._lampHoverEl.remove();
      this._lampHoverEl = null;
      this._lampModeBtns = null;
      this._lampPresetBtns = null;
      this._lampBrightnessInput = null;
      this._lampBrightnessVal = null;
    }
    const styleEl = document.getElementById("tn-lamp-hover-slider-style");
    if (styleEl) styleEl.remove();
  }

  async toggleSound() {
    this.settings.sound = !this.settings.sound;
    if (this.settings.sound) this.audio.unlock();
    else this.audio.stopTelegraph();
    await this.saveData(this.settings);
    new Notice(this.t(this.settings.sound ? "notice.soundOn" : "notice.soundOff"));
  }

  async toggleBackground() {
    this.settings.renderBackground = false;
    new Notice(this.t("notice.betaBackgroundLocked"));
  }

  async repairInkMarks() {
    const view = this.getActiveView();
    if (!view || !view.file) {
      new Notice(this.t("notice.inkNeedFile"));
      return;
    }
    const cm = this.getCM(view);
    if (!cm) {
      new Notice(this.t("notice.inkNeedEdit"));
      return;
    }
    try {
      const count = await this.ink.repairFile(view.file.path, cm);
      new Notice(
        count > 0
          ? this.t("notice.inkRepaired", { count })
          : this.t("notice.inkNoRecord"),
      );
    } catch (err) {
      console.warn("Typewriter Prelude: ink repair failed.", err);
      new Notice(this.t("notice.inkFailed"));
    }
  }

  async cycleInk() {
    if (!this.ink) return;
    await this.ink.cycle({ showNotice: true });
  }

  getMarkdownLeaves() {
    return this.app.workspace.getLeavesOfType("markdown");
  }
  getActiveView() {
    return this.app.workspace.getActiveViewOfType(MarkdownView);
  }
  getCM(view) {
    try {
      return view && view.editor ? view.editor.cm : null;
    } catch (_) {
      return null;
    }
  }

  isInsideActiveEditor(event) {
    const cm = this.getCM(this.getActiveView());
    const content = cm && cm.contentDOM;
    return !!(
      content &&
      event &&
      event.target &&
      (content === event.target || content.contains(event.target))
    );
  }

  activeStage() {
    const leaf = this.app.workspace.activeLeaf;
    return leaf ? this.stages.get(leaf) || null : null;
  }

  syncMachineStyleButton(leaf, isReading) {
    if (!leaf || !leaf.view || typeof leaf.view.addAction !== "function")
      return;
    let btn = this.modeToggleButtons.get(leaf);
    if (!btn || !btn.isConnected) {
      btn = leaf.view.addAction("type", this.t("action.switchMachine"), () =>
        this.cycleMachineStyle(),
      );
      btn.addClass("tn-machine-style-action");
      applyTypewriterOutlineIcon(btn);
      this.modeToggleButtons.set(leaf, btn);
    } else if (!btn.querySelector("svg")) {
      applyTypewriterOutlineIcon(btn);
    }
    const show = !!this.settings.enabled && !isReading && this.settings.renderMachine !== false;
    const curStyle = this.settings.machineStyle || "classic";
    btn.style.display = show ? "" : "none";
    btn.toggleClass("is-active", show && curStyle !== "classic");
    const nextLabel =
      curStyle === "classic"
        ? this.t("action.switchToBraun")
        : curStyle === "braun"
          ? this.t("action.switchToHermes")
          : this.t("action.switchToClassic");
    btn.setAttr("aria-label", nextLabel);
  }

  syncLampButton(leaf) {
    if (!leaf || !leaf.view || typeof leaf.view.addAction !== "function")
      return;
    let btn = this.lampButtons.get(leaf);
    if (!btn || !btn.isConnected) {
      btn = leaf.view.addAction("lightbulb", "", () => this.toggleLamp());
      btn.addClass("tn-lamp-action");
      this.lampButtons.set(leaf, btn);
      this.bindLampHoverToolbar(btn, leaf);
    }
    const isOn = this.settings.enabled && this.settings.lighting;
    btn.toggleClass("is-active", isOn);
    if (isOn) {
      btn.removeAttribute("aria-label");
      btn.removeAttribute("title");
    } else {
      btn.setAttr("aria-label", this.t("action.turnOnLamp"));
    }
    btn.style.display = this.settings.enabled ? "" : "none";
  }

  getOrCreateLeafSurface(leaf, host) {
    const canvasHost = host.querySelector(".view-content") || host;
    let surface = this.leafSurfaces.get(leaf);
    if (
      surface &&
      !surface.destroyed &&
      surface.canvasHost === canvasHost &&
      canvasHost.isConnected
    ) {
      return surface;
    }
    if (surface) this.destroyLeafSurface(leaf);
    const wingsCanvas = document.createElement("div");
    wingsCanvas.className = "tn-wings-layer";
    const backdropCanvas = document.createElement("canvas");
    backdropCanvas.className = "tn-backdrop-layer";
    const paperCanvas = document.createElement("canvas");
    paperCanvas.className = "tn-paper-layer";
    const lightCanvas = document.createElement("canvas");
    lightCanvas.className = "tn-light-layer";
    canvasHost.append(wingsCanvas, backdropCanvas, paperCanvas, lightCanvas);
    const theaterWings = new TheaterWingsLayer(wingsCanvas);
    const paperBackdrop = new PaperBackdropLayer(backdropCanvas);
    const glowLayer = new GlowLayer(lightCanvas);
    const paperLight = PaperLight.create(paperCanvas, () => {
      const activeStage = this.stages.get(leaf);
      if (activeStage && !activeStage.destroyed && activeStage.active) {
        activeStage.renderLight();
      }
    });
    surface = {
      canvasHost,
      backdropCanvas,
      wingsCanvas,
      theaterWings,
      paperCanvas,
      lightCanvas,
      paperBackdrop,
      paperLight,
      glowLayer,
      paperSurfaceKey: null,
      destroyed: false,
    };
    this.leafSurfaces.set(leaf, surface);
    return surface;
  }

  destroyLeafSurface(leaf) {
    const surface = this.leafSurfaces && this.leafSurfaces.get(leaf);
    if (!surface) return;
    this.leafSurfaces.delete(leaf);
    if (surface.destroyed) return;
    surface.destroyed = true;
    if (surface.paperBackdrop) {
      try {
        surface.paperBackdrop.destroy();
      } catch (_) {}
    }
    if (surface.theaterWings) {
      try {
        surface.theaterWings.destroy();
      } catch (_) {}
    }
    if (surface.paperLight) {
      try {
        surface.paperLight.dispose();
      } catch (_) {}
    }
    for (const el of [
      surface.wingsCanvas,
      surface.backdropCanvas,
      surface.paperCanvas,
      surface.lightCanvas,
    ]) {
      if (el) el.remove();
    }
  }


  resolveStageBox(totalWidth, editorLeft = null) {
    const w = Math.max(160, Math.round(totalWidth || 0));
    const ws = this.app && this.app.workspace;
    const leftSplit = ws && ws.leftSplit;
    const leftCollapsed = !!(leftSplit && leftSplit.collapsed);
    if (leftSplit && !leftCollapsed && leftSplit.containerEl && leftSplit.containerEl.offsetWidth > 40) {
      this.rememberedLeftSplit = leftSplit.containerEl.offsetWidth;
    }
    /* tn-patch:wing-layout-follow-toggle-v1 */
    // 幕布关闭时不再为它预留侧边空间，纸张自然铺满整个可用宽度
    if (
      this.settings &&
      (this.settings.enabled === false || this.settings.renderBackground === false)
    ) {
      return { x: 0, width: w, leftWing: 0, rightWing: 0 };
    }

    if (leftCollapsed) {
      this.wingsActive = true;
      this.wasLeftCollapsed = true;
      if (this.wingSettleTimer) {
        clearTimeout(this.wingSettleTimer);
        this.wingSettleTimer = null;
      }
    }

    if (!leftCollapsed && !this.wingsActive) {
      this.baselineCenterWidth = w;
      if (Number.isFinite(editorLeft)) this.anchorScreenX = Math.round(editorLeft);
      return { x: 0, width: w, leftWing: 0, rightWing: 0 };
    }

    const allowLeft = leftCollapsed || this.wasLeftCollapsed;
    let rawLeftWing = 0;
    if (allowLeft) {
      if (Number.isFinite(editorLeft) && Number.isFinite(this.anchorScreenX)) {
        rawLeftWing = Math.max(0, Math.round(this.anchorScreenX - editorLeft));
      } else if (leftCollapsed) {
        rawLeftWing = Math.max(0, Math.round(this.rememberedLeftSplit || 280));
      }
    }
    const maxLeftWing = Math.max(0, w - 260);
    const leftWing = Math.min(rawLeftWing, maxLeftWing);
    const stageW = Math.max(160, w - leftWing);

    if (!leftCollapsed && leftWing === 0) {
      this.wingsActive = false;
      this.wasLeftCollapsed = false;
      if (this.wingSettleTimer) {
        clearTimeout(this.wingSettleTimer);
        this.wingSettleTimer = null;
      }
      this.baselineCenterWidth = w;
      if (Number.isFinite(editorLeft)) this.anchorScreenX = Math.round(editorLeft);
      return { x: 0, width: w, leftWing: 0, rightWing: 0 };
    }

    if (!leftCollapsed && !this.wingSettleTimer) {
      this.wingSettleTimer = setTimeout(() => {
        this.wingSettleTimer = null;
        const curWs = this.app && this.app.workspace;
        const lc = !!(curWs && curWs.leftSplit && curWs.leftSplit.collapsed);
        if (!lc) {
          this.wingsActive = false;
          this.wasLeftCollapsed = false;
          for (const st of this.stages.values()) {
            if (st && !st.destroyed) st.resize();
          }
        }
      }, 420);
    }

    return { x: leftWing, width: stageW, leftWing, rightWing: 0 };
  }

  syncSiblingView(host, isReading, activeStage, settings, room, paper) {
    const sibling = host.querySelector(
      isReading ? ".markdown-source-view" : ".markdown-reading-view",
    );
    if (!sibling) return;
    sibling.classList.add("tn-nocturne-active");
    sibling.classList.toggle("tn-reading-mode", !isReading);
    sibling.classList.toggle("tn-mode-off", !settings.enabled);
    sibling.classList.toggle("tn-paper-dark", !!paper.dark);
    sibling.dataset.paper = settings.paper;
    sibling.dataset.room = settings.room;
    setPaperFilterStyle(sibling, settings.filterStyle);
    sibling.style.setProperty("--tn-paper", paper.color);
    sibling.style.setProperty("--tn-ink", paper.ink);
    sibling.dataset.ink = this.ink ? this.ink.getCurrent() : "default";
    sibling.style.setProperty("--tn-accent", paper.accent);
    sibling.style.setProperty("--tn-room", room.room);
    sibling.style.setProperty("--tn-metal", room.metal);
    sibling.style.setProperty("--tn-light-color", room.lamp);
    const layoutRef = activeStage && activeStage.machineLayout;
    if (!layoutRef || layoutRef.width < 10 || layoutRef.height < 10) return;
    const targetIsReading = !isReading;
    const deferTargetEdit =
      !targetIsReading &&
      isReading &&
      !!(this.standby && this.standby.isFeatureEnabled());
    const targetLayout = machineLayout(
      layoutRef.width,
      layoutRef.height,
      targetIsReading,
      this.resolveStageBox(layoutRef.width, host && host.getBoundingClientRect ? host.getBoundingClientRect().left : null),
      settings.renderMachine === false || deferTargetEdit,
    );
    const sibL = Math.max(0, Math.round(targetLayout.leftWing || 0));
    sibling.style.setProperty("--tn-wing-left", sibL + "px");
    sibling.classList.toggle("tn-has-left-wing", sibL > 0);
    sibling.style.removeProperty("--tn-wing-right");
    sibling.classList.remove("tn-has-right-wing");
    const paperLeft = clamp(targetLayout.sheet.x, 0, layoutRef.width);
    const paperRight = clamp(
      targetLayout.sheet.x + targetLayout.sheet.width,
      paperLeft,
      layoutRef.width,
    );
    const textBottom = clamp(targetLayout.text.height, 0, layoutRef.height);
    const paperBottom = clamp(
      targetLayout.sheet.y + targetLayout.sheet.height,
      textBottom,
      layoutRef.height,
    );
    sibling.style.setProperty(
      "--tn-machine-height",
      targetLayout.machineHeight + "px",
    );
    sibling.style.setProperty("--tn-editor-paper-left", paperLeft + "px");
    sibling.style.setProperty("--tn-editor-paper-right", paperRight + "px");
    sibling.style.setProperty("--tn-paper-text-height", textBottom + "px");
    sibling.style.setProperty(
      "--tn-paper-tail-height",
      paperBottom - textBottom + "px",
    );
    if (!targetIsReading && settings.enabled && !deferTargetEdit) {
      const viewH = layoutRef.height;
      const requestedTargetY =
        viewH * (clamp(Number(settings.cursorPosition ?? 72), 18, 78) / 100);
      const paperLimitY = Math.max(64, targetLayout.text.height - 20);
      const typingLineY = clamp(
        Math.min(requestedTargetY, paperLimitY),
        64,
        paperLimitY,
      );
      const padBottom = Math.max(
        Math.round((targetLayout.machineHeight || 160) + 48),
        Math.round(viewH - typingLineY + 48),
      );
      sibling.style.setProperty("--tn-paper-feed-pad-bottom", padBottom + "px");
      if (settings.physicalPaperFeed !== false) {
        const padTop = Math.max(0, Math.round(typingLineY - 96));
        sibling.style.setProperty("--tn-paper-feed-pad-top", padTop + "px");
        sibling.classList.add("tn-physical-feed");
      } else {
        sibling.style.setProperty("--tn-paper-feed-pad-top", "0px");
        sibling.classList.remove("tn-physical-feed");
      }
    } else {
      sibling.classList.remove("tn-physical-feed");
      sibling.style.removeProperty("--tn-paper-feed-pad-top");
      sibling.style.removeProperty("--tn-paper-feed-pad-bottom");
    }
  }

  refreshViews() {
    const leaves = this.getMarkdownLeaves();
    const alive = new Set(leaves);
    if (this.standby) this.standby.prune(alive);
    for (const [leaf, pair] of this.stageCache) {
      if (
        !alive.has(leaf) ||
        !leaf.view ||
        !leaf.view.containerEl.isConnected
      ) {
        if (pair.edit) pair.edit.destroy();
        if (pair.reading) pair.reading.destroy();
        this.stageCache.delete(leaf);
        this.stages.delete(leaf);
        this.destroyLeafSurface(leaf);
      }
    }
    for (const [leaf, btn] of this.modeToggleButtons) {
      if (
        !alive.has(leaf) ||
        !leaf.view ||
        !leaf.view.containerEl.isConnected
      ) {
        btn.remove();
        this.modeToggleButtons.delete(leaf);
      }
    }
    for (const [leaf, btn] of this.lampButtons) {
      if (
        !alive.has(leaf) ||
        !leaf.view ||
        !leaf.view.containerEl.isConnected
      ) {
        btn.remove();
        this.lampButtons.delete(leaf);
      }
    }
    const room = ROOMS[this.settings.room] || ROOMS["paper-and-ink"];
    const paper = PAPERS[this.settings.paper] || PAPERS.parchment;
    for (const leaf of leaves) {
      if (!leaf.view || !leaf.view.containerEl) continue;
      const __isReadingForBtn =
        typeof leaf.view.getMode === "function" &&
        leaf.view.getMode() === "preview";
      this.syncMachineStyleButton(leaf, __isReadingForBtn);
      this.syncLampButton(leaf);
      const host = leaf.view.containerEl;
      host.classList.toggle("tn-view-active", this.settings.enabled);
      if (this.settings.enabled) {
        host.style.setProperty("--tn-room", room.room);
        host.style.setProperty("--tn-paper", paper.color);
        host.style.setProperty("--tn-ink", paper.ink);
      }
      const isReading =
        typeof leaf.view.getMode === "function" &&
        leaf.view.getMode() === "preview";
      const modeKey = isReading ? "reading" : "edit";
      const otherKey = isReading ? "edit" : "reading";
      let pair = this.stageCache.get(leaf);
      if (!pair) {
        pair = { edit: null, reading: null };
        this.stageCache.set(leaf, pair);
      }
      const cameFromReading =
        !isReading &&
        !!(pair.reading && !pair.reading.destroyed && pair.reading.active);
      if (cameFromReading && this.standby) {
        this.standby.armLeaf(leaf);
      }
      /* tn-patch:sync-inactive-mode-off-v1 */
      if (pair[otherKey] && !pair[otherKey].destroyed) {
        const otherStage = pair[otherKey];
        otherStage.setActive(false);
        if (otherStage.source) {
          otherStage.source.classList.toggle("tn-mode-off", !this.settings.enabled);
        }
        if (!this.settings.enabled) {
          otherStage.clearModeAnimTimers();
          otherStage._modeTransitioning = false;
          otherStage.restoreMachineCanvasHost();
          if (otherStage.machineCanvas) {
            otherStage.machineCanvas.style.visibility = "hidden";
          }
        }
        if (this.settings.renderMachine === false) {
          otherStage.clearModeAnimTimers();
          otherStage._modeTransitioning = false;
          otherStage.restoreMachineCanvasHost();
          otherStage.suspendMachineWebGL();
          if (otherStage.railCanvas) {
            otherStage.railCanvas.style.visibility = "hidden";
          }
        }
      }
      if (isReading && this.standby) {
        this.standby.clearLeaf(leaf);
      }
      const hostRect = host.getBoundingClientRect();
      const isLeafVisible =
        leaf === this.app.workspace.activeLeaf ||
        (host.offsetParent !== null && hostRect.width >= 10 && hostRect.height >= 10);
      if (!isLeafVisible) {
        if (pair.edit && !pair.edit.destroyed) {
          pair.edit.suspendMachineWebGL();
        }
        const bgSurface = this.leafSurfaces.get(leaf);
        if (bgSurface && bgSurface.paperBackdrop) bgSurface.paperBackdrop.pause();
        continue;
      }
      const source = isReading
        ? host.querySelector(".markdown-reading-view")
        : host.querySelector(".markdown-source-view");
      const editor = isReading
        ? source && source.querySelector(".markdown-preview-view")
        : source && source.querySelector(".cm-editor");
      if (!source || !editor) continue;
      const surface = this.getOrCreateLeafSurface(leaf, host);
      let stage = pair[modeKey];
      if (
        !stage ||
        stage.destroyed ||
        stage.source !== source ||
        stage.editor !== editor ||
        stage.surface !== surface
      ) {
        const isColdFromReading = !isReading && !!(pair.reading && !pair.reading.destroyed);
        if (stage) stage.destroy();
        stage = new NocturneStage(this, leaf, source, editor, isReading, surface);
        if (isColdFromReading && !(this.standby && this.standby.isLeafInStandby(leaf))) stage._animateOnFirstReady = true;
        pair[modeKey] = stage;
      } else if (!isReading) {
        stage.syncScrollBinding();
      }
      stage.setActive(true);
      this.stages.set(leaf, stage);
      stage.update(this.settings);
      this.syncSiblingView(host, isReading, stage, this.settings, room, paper);
      if (this.ink) this.ink.syncView(leaf);
      if (!this.settings.enabled && surface && surface.paperBackdrop) {
        surface.paperBackdrop.pause();
      }
      if (stage.deskLamp && this.settings.enabled) {
        stage.renderLight();
      }
    }
    if (
      this.settings.enabled &&
      this.lighting &&
      typeof this.lighting.ensureRoomCompatibleForEdit === "function"
    ) {
      const activeView = this.getActiveView();
      const curIsReading =
        activeView &&
        typeof activeView.getMode === "function" &&
        activeView.getMode() === "preview";
      if (!curIsReading && this.lighting.ensureRoomCompatibleForEdit()) {
        this.saveData(this.settings).catch(() => {});
        for (const st of this.stages.values()) {
          if (st && !st.destroyed) {
            st.update(this.settings);
            st.renderLight();
            st.renderRail();
          }
        }
      }
      this.lighting.syncUI();
    }
    this.updateStatus();
    if (this.settings.enabled) this.scheduleCursorSync(true);
  }

  onKeyDown(event) {
    if (!this.settings.enabled || !this.isInsideActiveEditor(event)) return;
    if (this.ink && !(event.ctrlKey || event.metaKey || event.altKey)) this.ink.markUserInput();
    const stage = this.activeStage();
    if (!stage) return;
    if (this.standby && this.standby.isStageInStandby(stage)) return;
    const modified = event.ctrlKey || event.metaKey || event.altKey;
    const isSpace = event.key === " " || event.code === "Space";
    const isBackspace = event.key === "Backspace" || event.code === "Backspace";
    const isDelete = event.key === "Delete" || event.code === "Delete";
    const isImeTextKey =
      (event.key && event.key.length === 1 && event.key !== " ") ||
      /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|NumpadAdd|NumpadSubtract|NumpadDivide|NumpadDecimal|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Backquote|Comma|Period|Slash|IntlRo|IntlYen)$/.test(
        event.code || "",
      );
    const isComposing =
      event.isComposing ||
      this.isComposingText ||
      (event.key === "Process" &&
        /^(Key[A-Z]|Digit[0-9])$/.test(event.code || ""));
    const char = resolveTelegraphChar(event);
    if (isComposing) {
      if (modified) return;
      if (isSpace) {
        this.audio.play("space", event.repeat, stage.pan());
        stage.strike(0.75);
      } else if (isBackspace || isDelete) {
        this.audio.play("backspace", event.repeat, stage.pan());
        stage.strike(0.55);
      this.scheduleMarginBellCheck(stage, { disarmOnly: true });
      } else if (
        event.key === "Enter" ||
        event.code === "Enter" ||
        event.code === "NumpadEnter"
      ) {
        this.audio.play("commit", event.repeat, stage.pan());
        stage.strike(0.8);
      } else if (
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.code === "ArrowLeft" ||
        event.code === "ArrowRight"
      ) {
        this.audio.play("nudge", event.repeat, stage.pan());
      } else if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.code === "ArrowUp" ||
        event.code === "ArrowDown"
      ) {
        this.audio.play("history", event.repeat, stage.pan());
      } else if (event.key === "Tab" || event.code === "Tab") {
        this.audio.play("tab", event.repeat, stage.pan());
        stage.strike(0.5);
      } else if (isImeTextKey) {
        this.audio.play("key", event.repeat, stage.pan(), char);
        stage.strike(0.8);
      }
      return;
    }
    if (
      event.key === "Enter" ||
      event.code === "Enter" ||
      event.code === "NumpadEnter"
    ) {
      this.audio.play("return", event.repeat, stage.pan());
      stage.carriageReturn();
      this.resetMarginBellState();
    } else if (isBackspace || isDelete) {
      this.audio.play("backspace", event.repeat, stage.pan());
      stage.strike(0.55);
    } else if (
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.code === "ArrowLeft" ||
      event.code === "ArrowRight"
    ) {
      this.audio.play("nudge", event.repeat, stage.pan());
    } else if (
      event.key === "ArrowUp" ||
      event.key === "ArrowDown" ||
      event.code === "ArrowUp" ||
      event.code === "ArrowDown"
    ) {
      this.audio.play("history", event.repeat, stage.pan());
    } else if (event.key === "Tab" || event.code === "Tab") {
      this.audio.play("tab", event.repeat, stage.pan());
      stage.strike(0.5);
    } else if (isSpace) {
      if (!modified) {
        this.audio.play("space", event.repeat, stage.pan());
        stage.strike(0.75);
        this.scheduleMarginBellCheck(stage);
      }
    } else if (isImeTextKey && !modified) {
      this.audio.play("key", event.repeat, stage.pan(), char);
      stage.strike(1);
      this.scheduleMarginBellCheck(stage);
    }
    this.scheduleCursorSync(true);
  }

  resetMarginBellState() {
    this._lastMarginBellVisualKey = null;
    this._compStartMarginSnap = null;
  }

  captureVisualLineSnapshot() {
    const cm = this.getCM(this.getActiveView());
    if (!cm || !cm.contentDOM || !cm.state || !cm.state.selection) return null;
    try {
      const pos = cm.state.selection.main.head;
      const docLen = cm.state.doc.length;
      const lineNum = cm.state.doc.lineAt(pos).number;
      const rect = cm.coordsAtPos(pos, -1) || cm.coordsAtPos(pos);
      if (!rect) return null;
      const cRect = cm.contentDOM.getBoundingClientRect();
      const cStyle = getComputedStyle(cm.contentDOM);
      const padL = parseFloat(cStyle.paddingLeft) || 0;
      const padR = parseFloat(cStyle.paddingRight) || 0;
      const textLeft = cRect.left + padL;
      const textWidth = Math.max(40, cRect.right - padR - textLeft);
      const lineH = Math.max(12, rect.bottom - rect.top);
      const rowIdx = Math.round((rect.top - cRect.top) / Math.max(10, lineH * 0.72));
      return {
        docLen,
        lineNum,
        top: rect.top,
        lineH,
        rowKey: lineNum + ":" + rowIdx,
        ratio: (rect.right - textLeft) / textWidth,
      };
    } catch (_) {
      return null;
    }
  }

  scheduleMarginBellCheck(stage, opts = {}) {
    if (
      !this.settings.enabled ||
      !this.settings.sound ||
      this.settings.marginBell === false ||
      !stage
    )
      return;
    const snap = opts.snap || this.captureVisualLineSnapshot();
    const disarmOnly = !!opts.disarmOnly;
    const runCheck = () => {
      if (
        !this.settings.enabled ||
        !this.settings.sound ||
        this.settings.marginBell === false
      )
        return;
      const after = this.captureVisualLineSnapshot();
      if (!after) return;
      if (disarmOnly) {
        if (after.ratio < 0.78 && this._lastMarginBellVisualKey === after.rowKey) {
          this._lastMarginBellVisualKey = null;
        }
        return;
      }
      if (snap && after.docLen <= snap.docLen) return;
      const softWrapped =
        !!snap &&
        after.lineNum === snap.lineNum &&
        after.top - snap.top > Math.max(8, snap.lineH * 0.55);
      if (softWrapped) {
        if (this._lastMarginBellVisualKey !== snap.rowKey) {
          this._lastMarginBellVisualKey = snap.rowKey;
          this.audio.play("bell", false, stage.pan());
        }
        return;
      }
      if (after.ratio >= 0.935) {
        if (this._lastMarginBellVisualKey !== after.rowKey) {
          this._lastMarginBellVisualKey = after.rowKey;
          this.audio.play("bell", false, stage.pan());
        }
      } else if (after.ratio < 0.75 && this._lastMarginBellVisualKey === after.rowKey) {
        this._lastMarginBellVisualKey = null;
      }
    };
    const id = requestAnimationFrame(() => {
      this.frames.delete(id);
      runCheck();
    });
    this.frames.add(id);
  }

  scheduleCursorSync(recenter) {
    if (!this.settings.enabled) return;
    this.pendingCaretRecenter = this.pendingCaretRecenter || recenter;
    if (this.alignmentScheduled) return;
    this.alignmentScheduled = true;
    const add = (fn) => {
      const id = requestAnimationFrame(() => {
        this.frames.delete(id);
        fn();
      });
      this.frames.add(id);
    };
    add(() =>
      add(() => {
        const shouldRecenter = this.pendingCaretRecenter;
        this.pendingCaretRecenter = false;
        this.alignmentScheduled = false;
        this.syncCaret(shouldRecenter);
      }),
    );
  }

  /* tn-patch:table-editing-v1 */
  getNestedEditorCaretRect(cm) {
    if (!cm || !cm.contentDOM) return null;
    const activeEl = document.activeElement;
    if (!activeEl || activeEl === cm.contentDOM || !cm.contentDOM.contains(activeEl)) {
      return null;
    }
    const nestedEditor = activeEl.closest(".cm-editor");
    if (!nestedEditor || nestedEditor === cm.dom) return null;
    const domSel = window.getSelection();
    if (domSel && domSel.rangeCount > 0) {
      try {
        const range = domSel.getRangeAt(0).cloneRange();
        range.collapse(false);
        const rects = range.getClientRects();
        if (rects && rects.length > 0) {
          const r = rects[rects.length - 1];
          if (r && (r.height > 0 || r.top > 0 || r.left > 0)) return r;
        }
        const br = range.getBoundingClientRect();
        if (br && (br.height > 0 || br.top > 0 || br.left > 0)) return br;
        let node = range.startContainer;
        if (node && node.nodeType === 3) node = node.parentElement;
        if (node && node.nodeType === 1) {
          const lineEl = node.closest(".cm-line") || node;
          const lr = lineEl.getBoundingClientRect();
          if (lr && lr.height > 0) {
            const padL = parseFloat(getComputedStyle(lineEl).paddingLeft) || 0;
            const x = lr.left + padL;
            return { left: x, right: x, top: lr.top, bottom: lr.bottom };
          }
        }
      } catch (_) {}
    }
    const fallbackEl = activeEl.querySelector(".cm-activeLine, .cm-line") || activeEl;
    const fr = fallbackEl.getBoundingClientRect();
    if (fr && fr.height > 0) {
      const padL = parseFloat(getComputedStyle(fallbackEl).paddingLeft) || 0;
      const x = fr.left + padL;
      return { left: x, right: x, top: fr.top, bottom: fr.bottom };
    }
    return null;
  }

  syncCaret(recenter) {
    if (!this.settings.enabled) return;
    const view = this.getActiveView();
    const cm = this.getCM(view);
    const leaf = this.app.workspace.activeLeaf;
    if (!cm || !cm.scrollDOM || !cm.state || !cm.state.selection || !leaf)
      return;
    const source = view.containerEl.querySelector(".markdown-source-view");
    if (!source) return;
    const stage = this.stages.get(leaf);
    if (!stage) return;
    if (this.standby && this.standby.isStageInStandby(stage)) return;
    try {
      const sel = cm.state.selection.main;
      const pos = sel.head;
      const assoc = sel.assoc || 1;
      const nestedCaret = this.getNestedEditorCaretRect(cm);
      const initialCaret = nestedCaret || cm.coordsAtPos(pos, assoc);
      if (!initialCaret) return;
      const viewport = cm.scrollDOM.getBoundingClientRect();
      const editorRect = cm.dom.getBoundingClientRect();
      const y = (initialCaret.top + initialCaret.bottom) / 2;
      const requestedTarget =
        viewport.top +
        cm.scrollDOM.clientHeight * (this.settings.cursorPosition / 100);
      const paperTarget = stage.machineLayout
        ? editorRect.top +
          stage.machineLayout.text.height -
          (initialCaret.bottom - initialCaret.top) / 2 -
          2
        : requestedTarget;
      const target = Math.min(requestedTarget, paperTarget);
      const delta = y - target;
      if (recenter && Math.abs(delta) > 1.25) {
        const max = Math.max(
          0,
          cm.scrollDOM.scrollHeight - cm.scrollDOM.clientHeight,
        );
        cm.scrollDOM.scrollTop = clamp(cm.scrollDOM.scrollTop + delta, 0, max);
      }
      const caret = (nestedCaret ? this.getNestedEditorCaretRect(cm) : cm.coordsAtPos(pos, assoc)) || initialCaret;
      const x = (caret.left + caret.right) * 0.5 - editorRect.left;
      const caretBottom = caret.bottom - editorRect.top;
      stage.setCursor(x, caretBottom, Math.max(1, caret.bottom - caret.top));
    } catch (_) {
      /* Obsidian/CodeMirror may be between editor transactions. */
    }
  }
}

class NocturneStage {
  constructor(plugin, leaf, source, editor, isReading = false, surface = null) {
    this.plugin = plugin;
    this.leaf = leaf;
    this.source = source;
    this.editor = editor;
    this.isReading = isReading;
    this.surface = surface;
    this.canvasHost = (surface && surface.canvasHost) || this.source;
    this.active = true;
    this.destroyed = false;
    if (surface) {
      this.backdropCanvas = surface.backdropCanvas;
      this.wingsCanvas = surface.wingsCanvas;
      this.theaterWings = surface.theaterWings;
      this.paperCanvas = surface.paperCanvas;
      this.lightCanvas = surface.lightCanvas;
      this.paperBackdrop = surface.paperBackdrop;
      this.paperLight = surface.paperLight;
      this.glowLayer = surface.glowLayer;
    } else {
      this.backdropCanvas = document.createElement("canvas");
      this.backdropCanvas.className = "tn-backdrop-layer";
      this.paperCanvas = document.createElement("canvas");
      this.paperCanvas.className = "tn-paper-layer";
      this.lightCanvas = document.createElement("canvas");
      this.lightCanvas.className = "tn-light-layer";
      this.canvasHost.append(this.backdropCanvas, this.paperCanvas, this.lightCanvas);
      this.paperBackdrop = new PaperBackdropLayer(this.backdropCanvas);
      this.paperLight = PaperLight.create(this.paperCanvas, () => {
        if (!this.destroyed && this.active) this.renderLight();
      });
      this.glowLayer = new GlowLayer(this.lightCanvas);
    }
    if (!this.isReading) {
      this.railCanvas = document.createElement("canvas");
      this.railCanvas.className = "tn-rail-layer";
      this.machineCanvas = document.createElement("canvas");
      this.machineCanvas.className = "tn-machine-layer";
      this.machineCanvas.style.visibility = "hidden";
      this.canvasHost.append(this.railCanvas, this.machineCanvas);
    } else {
      this.railCanvas = null;
      this.machineCanvas = null;
    }
    this.cursor = {
      x: editor.clientWidth * 0.5,
      y: editor.clientHeight * 0.44,
      lineHeight: 20,
    };
    this.railPulse = 0;
    this.machineReady = false;
    this.machineAttempted = false;
    this.machineSpool = 0;
    this.machineSway = 0;
    this.platenTurn = 0;
    this.source.classList.add("tn-nocturne-active");
    this.source.classList.toggle("tn-reading-mode", this.isReading);
    this.source.classList.toggle(
      "tn-mode-off",
      !(plugin && plugin.settings && plugin.settings.enabled),
    );
    this.deskLamp = new VictorianDeskLamp({
      host: leaf.view.containerEl,
      editor: this.editor,
      isReading: this.isReading,
      getLampButton: () => plugin.lampButtons.get(leaf),
      getPaperBounds: () => {
        if (!this.machineLayout || !this.editor) return null;
        const edRect = this.editor.getBoundingClientRect();
        const hostRect = leaf.view.containerEl.getBoundingClientRect();
        const s = this.machineLayout.sheet;
        const ox = edRect.left - hostRect.left;
        const oy = edRect.top - hostRect.top;
        return {
          left: ox + Math.max(0, s.x),
          right: ox + Math.min(this.machineLayout.width, s.x + s.width),
          top: oy + Math.max(0, s.y),
          bottom: oy + Math.min(this.machineLayout.height, s.y + s.height),
        };
      },
      getBottomLimit: () => {
        if (this.isReading || !this.machineLayout || !this.editor) return null;
        const edRect = this.editor.getBoundingClientRect();
        const hostRect = leaf.view.containerEl.getBoundingClientRect();
        return edRect.top - hostRect.top + this.machineLayout.bailY;
      },
      getMemory: () => plugin.deskLampMemory,
      setMemory: (pos) => {
        plugin.deskLampMemory = pos;
      },
      onMove: () => this.renderLight(),
    });
    this.focusTracker = this.isReading
      ? new ReadingFocusTracker({
          sourceEl: this.source,
          isReducedMotion: () =>
            !!(
              this.plugin &&
              this.plugin.settings &&
              this.plugin.settings.reducedMotion
            ),
          onUpdate: () => {
            if (this.destroyed || !this.active) return;
            this.lastDust = performance.now();
            this.renderLight();
          },
        })
      : null;
    const cm = this.isReading ? null : plugin.getCM(leaf.view);
    this.scrollDOM = cm && cm.scrollDOM;
    this.scrollHandler = () => {
      if (!this.isReading && this.plugin.settings.enabled) {
        if (!this._scrollLightRaf) {
          this._scrollLightRaf = requestAnimationFrame(() => {
            this._scrollLightRaf = 0;
            if (!this.destroyed && this.active) {
              this.renderLight();
              if (this.machineReady) this.renderRail();
            }
          });
        }
      }
      plugin.scheduleCursorSync(false);
    };
    if (this.scrollDOM)
      this.scrollDOM.addEventListener("scroll", this.scrollHandler, {
        passive: true,
      });
    this.machinePointerDown = (e) => this.onMachinePointerDown(e);
    this.machinePointerMove = (e) => this.onMachinePointerMove(e);
    this.source.addEventListener("pointerdown", this.machinePointerDown, true);
    this.machineMouseDownBlock = (e) => {
      if (e.button !== 0) return;
      if (
        (this.isInMachineInteractionZone &&
          this.isInMachineInteractionZone(e.clientX, e.clientY)) ||
        (this.hitTestMachine && this.hitTestMachine(e.clientX, e.clientY))
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function")
          e.stopImmediatePropagation();
      }
    };
    this.source.addEventListener("mousedown", this.machineMouseDownBlock, true);
    this.source.addEventListener("pointermove", this.machinePointerMove, {
      passive: true,
    });
    this.resizeObserver = new ResizeObserver(() => {
      if (this._modeTransitioning) return;
      if (this._suppressInitialResize) return;
      this.resize({ fromObserver: true });
    });
    this.resizeObserver.observe(this.editor);
    const initRect = this.editor.getBoundingClientRect();
    if (initRect.width >= 10 && initRect.height >= 10) {
      this._suppressInitialResize = false;
      this.update(plugin.settings);
    } else {
      this._suppressInitialResize = true;
      requestAnimationFrame(() => {
        if (this.destroyed) return;
        this._suppressInitialResize = false;
        this.resize();
        this.update(plugin.settings);
      });
    }
  }

  syncScrollBinding() {
    if (this.isReading || this.destroyed) return;
    const cm = this.plugin.getCM(this.leaf.view);
    const latestScrollDOM = cm && cm.scrollDOM;
    if (latestScrollDOM === this.scrollDOM) return;
    if (this.scrollDOM) {
      this.scrollDOM.removeEventListener("scroll", this.scrollHandler);
    }
    this.scrollDOM = latestScrollDOM || null;
    if (this.scrollDOM) {
      this.scrollDOM.addEventListener("scroll", this.scrollHandler, {
        passive: true,
      });
    }
  }

  suspendMachineWebGL() {
    if (this.destroyed || this.isReading || this._modeTransitioning) return;
    if (this.pendingMachine) {
      if (this.pendingMachine.timer) clearTimeout(this.pendingMachine.timer);
      try {
        this.pendingMachine.renderer && this.pendingMachine.renderer.dispose();
      } catch (_) {}
      if (this.pendingMachine.canvas) this.pendingMachine.canvas.remove();
      this.pendingMachine = null;
    }
    if (this.pendingSpecBuild) {
      try {
        this.pendingSpecBuild.renderer && this.pendingSpecBuild.renderer.dispose();
      } catch (_) {}
      if (this.pendingSpecBuild.canvas) this.pendingSpecBuild.canvas.remove();
      this.pendingSpecBuild = null;
    }
    if (this.machineRenderer) {
      try {
        this.machineRenderer.dispose();
      } catch (_) {}
      this.machineRenderer = null;
      this.machineReady = false;
      this.machineAttempted = false;
      this.machineSpecKey = null;
      this._lastMachineDims = null;
      if (this.machineCanvas) {
        const freshCanvas = document.createElement("canvas");
        freshCanvas.className = "tn-machine-layer";
        freshCanvas.style.cssText = this.machineCanvas.style.cssText;
        freshCanvas.style.visibility = "hidden";
        this.machineCanvas.replaceWith(freshCanvas);
        this.machineCanvas = freshCanvas;
      }
    }
  }

  clearModeAnimTimers() {
    if (this._modeAnimRaf1) {
      cancelAnimationFrame(this._modeAnimRaf1);
      this._modeAnimRaf1 = 0;
    }
    if (this._modeAnimRaf2) {
      cancelAnimationFrame(this._modeAnimRaf2);
      this._modeAnimRaf2 = 0;
    }
    if (this._modeAnimTimer) {
      clearTimeout(this._modeAnimTimer);
      this._modeAnimTimer = null;
    }
    if (this._modeExitTimer) {
      clearTimeout(this._modeExitTimer);
      this._modeExitTimer = null;
    }
  }

  _getExitOverlayHost() {
    const container = this.leaf && this.leaf.view && this.leaf.view.containerEl;
    if (!container) return null;
    const vc = container.querySelector(".view-content");
    if (vc && vc.isConnected) {
      try {
        if (getComputedStyle(vc).position !== "static") return vc;
      } catch (_) {
        return vc;
      }
    }
    return container.isConnected ? container : null;
  }

  _cacheExitOverlayRect(editorRect) {
    if (
      this.isReading ||
      !editorRect ||
      editorRect.width < 10 ||
      editorRect.height < 10
    )
      return;
    const host = this._getExitOverlayHost();
    if (!host) return;
    const hostRect = host.getBoundingClientRect();
    if (hostRect.width < 10 || hostRect.height < 10) return;
    this._exitOverlayRect = {
      left: editorRect.left - hostRect.left,
      top: editorRect.top - hostRect.top,
      width: editorRect.width,
      height: editorRect.height,
    };
  }

  _resolveMachineDropDistance(canvas) {
    if (
      this.machineLayout &&
      Number.isFinite(this.machineLayout.machineHeight) &&
      this.machineLayout.machineHeight > 0
    ) {
      return Math.round(this.machineLayout.machineHeight + 32);
    }
    try {
      const varVal = parseFloat(
        getComputedStyle(this.source).getPropertyValue("--tn-machine-height"),
      );
      if (Number.isFinite(varVal) && varVal > 0) return Math.round(varVal + 32);
    } catch (_) {}
    const rectH =
      canvas && typeof canvas.getBoundingClientRect === "function"
        ? canvas.getBoundingClientRect().height
        : 0;
    return Math.round((rectH > 40 ? rectH : 220) + 32);
  }

  restoreMachineCanvasHost() {
    const canvas = this.machineCanvas;
    if (!canvas) return;
    if (this._exitSavedStyle) {
      const saved = this._exitSavedStyle;
      this._exitSavedStyle = null;
      canvas.style.position = saved.position;
      canvas.style.left = saved.left;
      canvas.style.top = saved.top;
      canvas.style.right = saved.right;
      canvas.style.bottom = saved.bottom;
      canvas.style.width = saved.width;
      canvas.style.height = saved.height;
      canvas.style.zIndex = saved.zIndex;
      canvas.style.pointerEvents = saved.pointerEvents;
    }
    canvas.style.transition = "";
    canvas.style.transform = "";
    canvas.style.willChange = "";
    if (this._machineCanvasReparented) {
      this._machineCanvasReparented = false;
      if (
        this.source &&
        this.source.isConnected &&
        canvas.parentElement !== this.source
      ) {
        this.source.appendChild(canvas);
      }
    }
  }

  animateMachineExit() {
    if (
      this.destroyed ||
      this.isReading ||
      !this.machineCanvas ||
      !this.machineReady ||
      !(this.plugin && this.plugin.settings && this.plugin.settings.enabled) ||
      this.plugin.settings.renderMachine === false ||
      (this.plugin.standby && this.plugin.standby.isMachineDeferred(this))
    ) {
      this.clearModeAnimTimers();
      this._modeTransitioning = false;
      this.restoreMachineCanvasHost();
      if (this.machineCanvas) this.machineCanvas.style.visibility = "hidden";
      return;
    }
    if (
      this.plugin &&
      this.plugin.settings &&
      this.plugin.settings.reducedMotion
    ) {
      this.clearModeAnimTimers();
      this._modeTransitioning = false;
      this.restoreMachineCanvasHost();
      this.machineCanvas.style.visibility = "hidden";
      return;
    }
    const canvas = this.machineCanvas;
    const dropDistance = this._resolveMachineDropDistance(canvas);
    const exitMs = 500;
    this.clearModeAnimTimers();
    this._modeTransitioning = true;
    canvas.style.visibility = "visible";
    canvas.style.willChange = "transform";
    canvas.style.transition = "none";
    canvas.style.transform = "translate3d(0, 0, 0)";
    try {
      this.renderMachine();
    } catch (_) {}
    this._modeAnimRaf1 = requestAnimationFrame(() => {
      this._modeAnimRaf1 = 0;
      if (this.destroyed || this.machineCanvas !== canvas) return;
      void canvas.offsetHeight;
      canvas.style.transition = "transform " + exitMs + "ms cubic-bezier(0.22, 0.61, 0.36, 1)";
      canvas.style.transform = "translate3d(0, " + dropDistance + "px, 0)";
    });
    this._modeExitTimer = setTimeout(() => {
      this._modeExitTimer = null;
      this._modeTransitioning = false;
      if (this.destroyed || this.active || this.machineCanvas !== canvas) return;
      canvas.style.visibility = "hidden";
      this.restoreMachineCanvasHost();
    }, exitMs + 60);
  }

  animateMachineEnter() {
    if (
      this.destroyed ||
      this.isReading ||
      !this.machineCanvas ||
      !(this.plugin && this.plugin.settings && this.plugin.settings.enabled) ||
      this.plugin.settings.renderMachine === false ||
      (this.plugin.standby && this.plugin.standby.isMachineDeferred(this))
    ) {
      this.clearModeAnimTimers();
      this._modeTransitioning = false;
      this.restoreMachineCanvasHost();
      if (this.machineCanvas) this.machineCanvas.style.visibility = "hidden";
      return;
    }
    this.clearModeAnimTimers();
    this.restoreMachineCanvasHost();
    const canvas = this.machineCanvas;
    if (this.machineReady) canvas.style.visibility = "visible";
    if (
      this.plugin &&
      this.plugin.settings &&
      this.plugin.settings.reducedMotion
    )
      return;
    const dropDistance = this._resolveMachineDropDistance(canvas);
    const enterMs = 500;
    this._modeTransitioning = true;
    canvas.style.willChange = "transform";
    canvas.style.transition = "none";
    canvas.style.transform = "translate3d(0, " + dropDistance + "px, 0)";
    this._modeAnimRaf1 = requestAnimationFrame(() => {
      this._modeAnimRaf1 = 0;
      if (this.destroyed || !this.active || this.machineCanvas !== canvas)
        return;
      void canvas.offsetHeight;
      canvas.style.transition = "transform " + enterMs + "ms cubic-bezier(0.18, 0.9, 0.28, 1)";
      canvas.style.transform = "translate3d(0, 0, 0)";
      this._modeAnimTimer = setTimeout(() => {
        this._modeAnimTimer = null;
        this._modeTransitioning = false;
        if (this.destroyed || this.machineCanvas !== canvas) return;
        canvas.style.transition = "";
        canvas.style.transform = "";
        canvas.style.willChange = "";
        try {
          this.plugin.audio &&
            this.plugin.audio.play("switch", false, this.pan());
        } catch (_) {}
      }, enterMs + 30);
    });
  }

  setActive(active) {
    const wasActive = this.active;
    this.active = active;
    if (!active && this.deskLamp) this.deskLamp.hideImmediate();
    if (!active && this.paperBackdrop) this.paperBackdrop.pause();
    if (!active && this.railCanvas) {
      const rctx = this.railCanvas.getContext("2d");
      if (rctx) rctx.clearRect(0, 0, this.railCanvas.width, this.railCanvas.height);
      this.railCanvas.style.visibility = "hidden";
    }
    if (this.focusTracker) this.focusTracker.setActive(active);
    if (active && !wasActive) this._skipNextLampAnim = true;
    if (!active) {
      if (this.dustFrame) {
        cancelAnimationFrame(this.dustFrame);
        this.dustFrame = 0;
      }
      if (this.cursorFrame) {
        cancelAnimationFrame(this.cursorFrame);
        this.cursorFrame = 0;
      }
      if (this.railFrame) {
        cancelAnimationFrame(this.railFrame);
        this.railFrame = 0;
      }
      if (this._scrollLightRaf) {
        cancelAnimationFrame(this._scrollLightRaf);
        this._scrollLightRaf = 0;
      }
      if (this._webglResizeTimer) {
        clearTimeout(this._webglResizeTimer);
        this._webglResizeTimer = null;
      }
      const isEnabled = !!(
        this.plugin &&
        this.plugin.settings &&
        this.plugin.settings.enabled
      );
      if (isEnabled && wasActive && this._hasMountedOnce && !this.isReading) {
        this.animateMachineExit();
      } else {
        this.clearModeAnimTimers();
        this._modeTransitioning = false;
        this.restoreMachineCanvasHost();
        if (!isEnabled && this.machineCanvas) {
          this.machineCanvas.style.visibility = "hidden";
        }
      }
    } else {
      const isEnabled = !!(
        this.plugin &&
        this.plugin.settings &&
        this.plugin.settings.enabled
      );
      if (this._machineCanvasReparented) this.restoreMachineCanvasHost();
      if (!isEnabled) {
        this.clearModeAnimTimers();
        this._modeTransitioning = false;
        if (this.machineCanvas) this.machineCanvas.style.visibility = "hidden";
      } else if (!wasActive && this._hasMountedOnce && !this.isReading) {
        this.animateMachineEnter();
      }
    }
    this._hasMountedOnce = true;
  }

  update(settings) {
    if (this.destroyed) return;
    /* tn-patch:closed-mode-machine-guard-v1 */
    this.source.classList.toggle("tn-mode-off", !settings.enabled);
    if (!settings.enabled) {
      this.clearModeAnimTimers();
      this._modeTransitioning = false;
      this.restoreMachineCanvasHost();
      if (this.machineCanvas) this.machineCanvas.style.visibility = "hidden";
      if (this.railCanvas) this.railCanvas.style.visibility = "hidden";
    }
    if (settings.reducedMotion && this.cursorFrame) {
      cancelAnimationFrame(this.cursorFrame);
      this.cursorFrame = 0;
      this.cursor = this.cursorTarget || this.cursor;
    }
    const room = ROOMS[settings.room] || ROOMS["paper-and-ink"];
    const paper = PAPERS[settings.paper] || PAPERS.onionskin;
    this.source.style.setProperty("--tn-paper", paper.color);
    this.source.style.setProperty("--tn-ink", paper.ink);
    this.source.style.setProperty("--tn-accent", paper.accent);
    this.source.style.setProperty("--tn-room", room.room);
    this.source.style.setProperty("--tn-metal", room.metal);
    this.source.style.setProperty("--tn-light-color", room.lamp);
    /* tn-patch:paper-switch-v1 */
    this.source.classList.toggle("tn-paper-dark", !!paper.dark);
    this.source.dataset.paper = settings.paper;
    this.source.dataset.room = settings.room;
    this.source.dataset.ink = this.plugin && this.plugin.ink ? this.plugin.ink.getCurrent() : "default";
    setPaperFilterStyle(this.source, settings.filterStyle);
    this.resize();
    this.syncDustAnimation();
  }

  resize(opts = {}) {
    if (this.destroyed || !this.active) return;
    const rect = this.editor.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const hostRect = this.canvasHost.getBoundingClientRect();
    const offsetX = rect.left - hostRect.left;
    const offsetY = rect.top - hostRect.top;
    const dpr = window.devicePixelRatio || 1;
    const ratio = Math.min(2, dpr);
    const w = Math.max(1, Math.floor(rect.width * ratio));
    const h = Math.max(1, Math.floor(rect.height * ratio));
    this.renderRatio = ratio;
    const sizedCanvases = this.railCanvas
      ? [this.paperCanvas, this.lightCanvas, this.railCanvas]
      : [this.paperCanvas, this.lightCanvas];
    for (const canvas of sizedCanvases) {
      if (canvas !== this.paperCanvas || !this.paperLight) {
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
      }
      canvas.style.left = offsetX + "px";
      canvas.style.top = offsetY + "px";
      canvas.style.right = "auto";
      canvas.style.bottom = "auto";
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.height + "px";
    }
    if (this.machineCanvas) {
      this.machineCanvas.style.left = offsetX + "px";
      this.machineCanvas.style.top = offsetY + "px";
      this.machineCanvas.style.right = "auto";
      this.machineCanvas.style.bottom = "auto";
      this.machineCanvas.style.width = rect.width + "px";
      this.machineCanvas.style.height = rect.height + "px";
    }
    this._cacheExitOverlayRect(rect);
    const stageBox = this.plugin && typeof this.plugin.resolveStageBox === "function"
      ? this.plugin.resolveStageBox(rect.width, rect.left)
      : null;
    const hideMachine =
      this.plugin.settings.renderMachine === false ||
      !!(this.plugin.standby && this.plugin.standby.isMachineDeferred(this));
    this.machineLayout = machineLayout(rect.width, rect.height, this.isReading, stageBox, hideMachine);
    /* tn-patch:lock-machine-on-collapse-v1 */
    this.lastOffsetX = offsetX;
    this.lastCanvasRatio = ratio;
    const box = this.buildMachineSpecLayout();
    const stageX = box.stageX;
    const stageW = box.stageW;
    this.machineSpecLayout = box.mLayout;
    const stagePxW = Math.max(1, Math.floor(stageW * ratio));
    if (this.railCanvas) {
      if (this.railCanvas.width !== stagePxW) this.railCanvas.width = stagePxW;
      if (this.railCanvas.height !== h) this.railCanvas.height = h;
      this.railCanvas.style.left = offsetX + stageX + "px";
      this.railCanvas.style.width = stageW + "px";
    }
    this.syncMachineCanvasCss();
    const wingL = Math.max(0, Math.round(this.machineLayout.leftWing || 0));
    this.source.style.setProperty("--tn-wing-left", wingL + "px");
    this.source.classList.toggle("tn-has-left-wing", wingL > 0);
    this.source.style.removeProperty("--tn-wing-right");
    this.source.classList.remove("tn-has-right-wing");
    if (this.wingsCanvas && this.theaterWings) {
      this.wingsCanvas.style.left = offsetX + "px";
      this.wingsCanvas.style.top = offsetY + "px";
      this.wingsCanvas.style.right = "auto";
      this.wingsCanvas.style.bottom = "auto";
      this.wingsCanvas.style.width = rect.width + "px";
      this.wingsCanvas.style.height = rect.height + "px";
      this.theaterWings.resize(rect.width, rect.height, ratio);
    }
    this.source.style.setProperty(
      "--tn-machine-height",
      `${this.machineLayout.machineHeight}px`,
    );
    const paperLeft = clamp(this.machineLayout.sheet.x, 0, rect.width);
    const paperRight = clamp(
      this.machineLayout.sheet.x + this.machineLayout.sheet.width,
      paperLeft,
      rect.width,
    );
    const textBottom = clamp(this.machineLayout.text.height, 0, rect.height);
    const paperBottom = clamp(
      this.machineLayout.sheet.y + this.machineLayout.sheet.height,
      textBottom,
      rect.height,
    );
    this.source.style.setProperty("--tn-editor-paper-left", `${paperLeft}px`);
    this.source.style.setProperty("--tn-editor-paper-right", `${paperRight}px`);
    this.source.style.setProperty("--tn-paper-text-height", `${textBottom}px`);
    this.source.style.setProperty(
      "--tn-paper-tail-height",
      paperBottom - textBottom + "px",
    );
    this.syncPaperFeedMetrics(rect);
    /* tn-patch:backdrop-align-paper-border-v1 */
    if (this.backdropCanvas && this.paperBackdrop) {
      const backdropW = Math.max(1, paperRight - paperLeft);
      this.backdropCanvas.style.left = offsetX + paperLeft + "px";
      this.backdropCanvas.style.top = offsetY + "px";
      this.backdropCanvas.style.right = "auto";
      this.backdropCanvas.style.bottom = "auto";
      this.backdropCanvas.style.width = backdropW + "px";
      this.backdropCanvas.style.height = rect.height + "px";
      try {
        const pz = getComputedStyle(this.paperCanvas).zIndex;
        if (pz && pz !== "auto") this.backdropCanvas.style.zIndex = pz;
      } catch (_) {}
      this.paperBackdrop.resize(backdropW, rect.height, ratio);
    }
    this.glowLayer.resize(rect.width, rect.height, ratio);
    if (this.deskLamp) this.deskLamp.resize();
    if (this.focusTracker)
      this.focusTracker.updateBounds(
        this.editor,
        rect,
        this.machineLayout.sheet,
      );
    const prevW = this._lastResizeW;
    const prevH = this._lastResizeH;
    const dimsChanged =
      Number.isFinite(prevW) &&
      Number.isFinite(prevH) &&
      (Math.abs(rect.width - prevW) > 0.5 || Math.abs(rect.height - prevH) > 0.5);
    this._lastResizeW = rect.width;
    this._lastResizeH = rect.height;
    const deferHeavyWebGL = !!(
      opts &&
      opts.fromObserver &&
      this._hasInitialWebGLBuild &&
      dimsChanged
    );
    if (deferHeavyWebGL) {
      if (this._webglResizeTimer) clearTimeout(this._webglResizeTimer);
      this._webglResizeTimer = setTimeout(() => {
        this._webglResizeTimer = null;
        if (this.destroyed || !this.active) return;
        this.configureMachine();
        this.renderPaperSurface();
        this.renderLight();
        this.renderRail();
      }, 120);
    } else {
      if (this._webglResizeTimer) {
        clearTimeout(this._webglResizeTimer);
        this._webglResizeTimer = null;
      }
      this._hasInitialWebGLBuild = true;
      this.configureMachine();
      this.renderPaperSurface();
    }
    this.renderLight();
    this.renderRail();
  }
  syncPaperFeedMetrics(editorRect) {
    if (this.destroyed || !this.source) return;
    const settings = this.plugin && this.plugin.settings;
    if (
      this.isReading ||
      !settings ||
      !settings.enabled ||
      !this.machineLayout ||
      (this.plugin.standby && this.plugin.standby.isStageInStandby(this))
    ) {
      this._paperFeedPadTop = 0;
      this._paperFeedTopMargin = 56;
      this.source.classList.remove("tn-physical-feed");
      this.source.style.removeProperty("--tn-paper-feed-pad-top");
      this.source.style.removeProperty("--tn-paper-feed-pad-bottom");
      return;
    }
    const viewH =
      (this.scrollDOM && this.scrollDOM.clientHeight) ||
      (editorRect && editorRect.height) ||
      this.machineLayout.height;
    const requestedTargetY =
      viewH * (clamp(Number(settings.cursorPosition ?? 72), 18, 78) / 100);
    const paperLimitY = Math.max(64, this.machineLayout.text.height - 20);
    const typingLineY = clamp(
      Math.min(requestedTargetY, paperLimitY),
      64,
      paperLimitY,
    );
    const padBottom = Math.max(
      Math.round((this.machineLayout.machineHeight || 160) + 48),
      Math.round(viewH - typingLineY + 48),
    );
    this.source.style.setProperty(
      "--tn-paper-feed-pad-bottom",
      padBottom + "px",
    );
    if (settings.physicalPaperFeed !== false) {
      const topMargin = 56;
      const padTop = Math.max(0, Math.round(typingLineY - 96));
      this._paperFeedPadTop = padTop;
      this._paperFeedTopMargin = topMargin;
      this.source.style.setProperty("--tn-paper-feed-pad-top", padTop + "px");
      this.source.classList.add("tn-physical-feed");
    } else {
      this._paperFeedPadTop = 0;
      this._paperFeedTopMargin = 56;
      this.source.style.setProperty("--tn-paper-feed-pad-top", "0px");
      this.source.classList.remove("tn-physical-feed");
    }
  }

  buildMachineSpecLayout() {
    const layout = this.machineLayout;
    const style = (this.plugin && this.plugin.settings && this.plugin.settings.machineStyle) || "classic";
    const tnIsHermes = style === "hermes";
    if (!layout) {
      return { mLayout: null, padX: tnIsHermes ? 180 : 0, specW: 0, stageX: 0, stageW: 0, tnIsHermes, style };
    }
    const stageX = layout.stageX || 0;
    const stageW = layout.stageWidth || layout.width;
    const padX = tnIsHermes ? 180 : 0;
    const specW = stageW + padX * 2;
    const mLayout =
      !tnIsHermes && stageX === 0 && stageW === layout.width
        ? layout
        : {
            ...layout,
            width: specW,
            stageX: 0,
            stageWidth: stageW,
            leftWing: 0,
            rightWing: 0,
            margin: layout.margin - stageX + padX,
            platen: {
              left: layout.platen.left - stageX + padX,
              right: layout.platen.right - stageX + padX,
            },
            sheet: {
              ...layout.sheet,
              x: layout.sheet.x - stageX + padX,
            },
            text: {
              ...layout.text,
              x: layout.text.x - stageX + padX,
            },
          };
    return { mLayout, padX, specW, stageX, stageW, tnIsHermes, style };
  }

  syncMachineCanvasCss() {
    if (!this.machineCanvas || !this.machineLayout) return;
    const box = this.buildMachineSpecLayout();
    const offsetX = Number.isFinite(this.lastOffsetX) ? this.lastOffsetX : 0;
    const dpr = this.lastCanvasRatio || Math.min(window.devicePixelRatio || 1, 2);
    const cw = this.machineCanvas.width || 0;
    const matchesTarget =
      cw <= 0 ||
      Math.abs(cw - Math.round(box.specW * dpr)) <= 8 ||
      Math.abs(cw - Math.round(box.specW)) <= 8;
    if (
      !this.displayedMachineBox ||
      this.displayedMachineBox.padX === box.padX ||
      matchesTarget
    ) {
      this.displayedMachineBox = { padX: box.padX, specW: box.specW, style: box.style };
    }
    const cur = this.displayedMachineBox;
    this.machineCanvas.style.left = offsetX + box.stageX - cur.padX + "px";
    this.machineCanvas.style.width = cur.specW + "px";
  }

  configureMachine() {
    if (this.isReading || !this.plugin.settings.enabled || !this.machineLayout)
      return;
    if (this.plugin.settings.renderMachine === false) {
      this.clearModeAnimTimers();
      this._modeTransitioning = false;
      this.restoreMachineCanvasHost();
      this.suspendMachineWebGL();
      this._pendingMachineDims = null;
      if (this.machineCanvas) this.machineCanvas.style.visibility = "hidden";
      if (this.railCanvas) this.railCanvas.style.visibility = "hidden";
      this.renderRail();
      return;
    }
    if (this.plugin.standby && this.plugin.standby.isMachineDeferred(this)) {
      this.clearModeAnimTimers();
      this._modeTransitioning = false;
      this.restoreMachineCanvasHost();
      if (this.machineCanvas) this.machineCanvas.style.visibility = "hidden";
      if (this.railCanvas) this.railCanvas.style.visibility = "hidden";
      return;
    }
    const hostEl = this.leaf && this.leaf.view && this.leaf.view.containerEl;
    if (
      hostEl &&
      hostEl.offsetParent === null &&
      this.leaf !== this.plugin.app.workspace.activeLeaf
    ) {
      return;
    }
    const desiredStyle = this.plugin.settings.machineStyle || "classic";
    const settings = this.plugin.settings;
    const paper = PAPERS[settings.paper] || PAPERS.onionskin;
    const cm = this.plugin.getCM(this.leaf.view);
    const rect = this.editor.getBoundingClientRect();
    const box = this.buildMachineSpecLayout();
    this.machineSpecLayout = box.mLayout;
    const mLayout = box.mLayout || this.machineLayout;
    const tnIsHermes = box.tnIsHermes;
    const stageX = box.stageX;
    const padX = box.padX;
    let cellWidth = 9;
    let gridLeft = mLayout.margin;
    let gridRight = mLayout.sheet.x + mLayout.sheet.width - 12;
    if (cm) {
      if (
        Number.isFinite(cm.defaultCharacterWidth) &&
        cm.defaultCharacterWidth > 0
      ) {
        cellWidth = cm.defaultCharacterWidth;
      }
      try {
        if (cm.contentDOM) {
          const cRect = cm.contentDOM.getBoundingClientRect();
          const cStyle = getComputedStyle(cm.contentDOM);
          const padL = parseFloat(cStyle.paddingLeft) || 0;
          const padR = parseFloat(cStyle.paddingRight) || 0;
          const innerL = cRect.left + padL - rect.left - stageX + padX;
          const innerR = cRect.right - padR - rect.left - stageX + padX;
          if (innerR - innerL > cellWidth * 4) {
            gridLeft = innerL;
            gridRight = innerR;
          }
        }
      } catch (_) {
        /* CodeMirror may be between editor transactions. */
      }
    }
    gridLeft = clamp(
      gridLeft,
      mLayout.sheet.x + 8,
      mLayout.sheet.x + mLayout.sheet.width - cellWidth * 2,
    );
    gridRight = clamp(
      gridRight,
      gridLeft + cellWidth * 2,
      mLayout.sheet.x + mLayout.sheet.width - 8,
    );
    gridLeft = Math.round(gridLeft);
    gridRight = Math.round(gridRight);
    cellWidth = Math.round(cellWidth * 10) / 10;
    const columns = Math.max(1, Math.floor((gridRight - gridLeft) / cellWidth));
    this.machineGrid = { left: gridLeft, right: gridRight };
    const layoutW = Math.round(mLayout.width);
    const layoutH = Math.round(mLayout.height);
    const curRatio = this.renderRatio || 1;
    if (
      this.machineRenderer &&
      this.machineReady &&
      this.machineStyleKey === desiredStyle &&
      !this.pendingMachine &&
      this._lastMachineDims &&
      this._lastMachineDims.w === layoutW &&
      this._lastMachineDims.h === layoutH &&
      this._lastMachineDims.paper === settings.paper &&
      this._lastMachineDims.ratio === curRatio &&
      Math.abs(this._lastMachineDims.left - gridLeft) <= 2 &&
      Math.abs(this._lastMachineDims.right - gridRight) <= 2
    ) {
      this.renderRail();
      return;
    }
    this._pendingMachineDims = {
      w: layoutW,
      h: layoutH,
      paper: settings.paper,
      ratio: curRatio,
      left: gridLeft,
      right: gridRight,
    };
    let serif = "serif";
    try {
      serif = getComputedStyle(this.editor).fontFamily || serif;
    } catch (_) {
      /* The browser may not have computed editor styles yet. */
    }
    const isBraun = desiredStyle === "braun";
    const isHermes = desiredStyle === "hermes";
    const spec = {
      layout: mLayout,
      pixelRatio: this.renderRatio || 1,
      quality: "high",
      grid: { left: gridLeft, right: gridRight, cols: columns, cellWidth },
      theme: {
        room: isBraun ? "#1a1c20" : isHermes ? "#1d231f" : "#0b0907",
        light: "#ffd29a",
        source: "carriage",
        trim: isBraun ? "#d5d9de" : isHermes ? "#9ab09e" : "#c9a35c",
        environment: 0.55,
        exposure: 1,
      },
      paper: { color: paper.color, appearance: paper.dark ? "dark" : "light" },
      serif,
    };
    const machineKey = JSON.stringify(spec);

    if (this.machineStyleKey === desiredStyle && this.pendingMachine) {
      if (this.pendingMachine.timer) clearTimeout(this.pendingMachine.timer);
      try {
        this.pendingMachine.renderer && this.pendingMachine.renderer.dispose();
      } catch (_) {}
      if (this.pendingMachine.canvas) this.pendingMachine.canvas.remove();
      this.pendingMachine = null;
      if (this.machineCanvas) {
        this.machineCanvas.style.transition = "";
        this.machineCanvas.style.transform = "";
        this.machineCanvas.style.willChange = "";
      }
    }

    // 1.0 秒仪式感升降切换：旧打字机下撤（420ms），新打字机就绪后从下方升起（580ms）
    if (
      this.machineStyleKey &&
      this.machineStyleKey !== desiredStyle &&
      this.machineRenderer &&
      this.machineReady
    ) {
      if (
        this.pendingMachine &&
        this.pendingMachine.style === desiredStyle &&
        this.pendingMachine.specKey === machineKey
      ) {
        return;
      }
      if (this.pendingMachine) {
        if (this.pendingMachine.timer) clearTimeout(this.pendingMachine.timer);
        try {
          this.pendingMachine.renderer &&
            this.pendingMachine.renderer.dispose();
        } catch (_) {}
        if (this.pendingMachine.canvas) this.pendingMachine.canvas.remove();
        this.pendingMachine = null;
      }
      const factory =
        isBraun && typeof createBraunMachine === "function"
          ? createBraunMachine
          : isHermes && typeof createHermesMachine === "function"
            ? createHermesMachine
            : createMachine;
      const stagingCanvas = document.createElement("canvas");
      stagingCanvas.className = "tn-machine-layer";
      stagingCanvas.style.cssText = this.machineCanvas.style.cssText;
      stagingCanvas.style.visibility = "hidden";
      this.machineCanvas.after(stagingCanvas);

      const reduced = !!this.plugin.settings.reducedMotion;
      const dropDistance = Math.round(
        (this.machineLayout.machineHeight || 220) + 32,
      );
      const exitMs = reduced ? 0 : 420;
      const enterMs = reduced ? 0 : 580;

      const pending = {
        style: desiredStyle,
        canvas: stagingCanvas,
        renderer: null,
        specKey: machineKey,
        compiled: false,
        exitDone: exitMs === 0,
        timer: null,
      };
      this.pendingMachine = pending;

      const tryCompleteSwap = () => {
        if (this.destroyed || this.pendingMachine !== pending) return;
        if (!pending.compiled || !pending.exitDone) return;
        const oldRenderer = this.machineRenderer;
        const oldCanvas = this.machineCanvas;
        this.machineRenderer = pending.renderer;
        this.machineCanvas = stagingCanvas;
        this.machineStyleKey = desiredStyle;
        this.machineSpecKey = machineKey;
        this.machineReady = true;
        if (this._pendingMachineDims) this._lastMachineDims = this._pendingMachineDims;
        this.pendingMachine = null;

        if (enterMs > 0) {
          stagingCanvas.style.willChange = "transform";
          stagingCanvas.style.transition = "none";
          stagingCanvas.style.transform = `translate3d(0, ${dropDistance}px, 0)`;
        }
        this.renderLight();
        this.renderRail();
        try {
          oldRenderer && oldRenderer.dispose();
        } catch (_) {}
        if (oldCanvas && oldCanvas !== stagingCanvas) oldCanvas.remove();

        const finishRelightIfNeeded = () => {
          if (!this.plugin || !this.plugin._relightAfterMachineSwap) return;
          this.plugin._relightAfterMachineSwap = false;
          const targetRoom =
            this.plugin._relightTargetRoom ||
            this.plugin.getFirstRoomForMachineStyle(desiredStyle);
          this.plugin._relightTargetRoom = null;
          this.plugin.settings.room = targetRoom;
          this.plugin.settings.lighting = true;
          if (
            this.plugin.lighting &&
            typeof this.plugin.lighting.commit === "function"
          ) {
            this.plugin.lighting
              .commit({ fullStageUpdate: true })
              .catch(() => {});
          } else {
            this.plugin.saveSettings().catch(() => {});
          }
        };

        if (enterMs > 0) {
          requestAnimationFrame(() => {
            if (this.destroyed || this.machineCanvas !== stagingCanvas) return;
            void stagingCanvas.offsetHeight;
            stagingCanvas.style.transition =
              "transform " + enterMs + "ms cubic-bezier(0.18, 0.9, 0.28, 1)";
            stagingCanvas.style.transform = "translate3d(0, 0, 0)";
            setTimeout(() => {
              if (this.destroyed || this.machineCanvas !== stagingCanvas)
                return;
              stagingCanvas.style.transition = "";
              stagingCanvas.style.transform = "";
              stagingCanvas.style.willChange = "";
              try {
                this.plugin.audio &&
                  this.plugin.audio.play("switch", false, this.pan());
              } catch (_) {}
              finishRelightIfNeeded();
            }, enterMs + 20);
          });
        } else {
          finishRelightIfNeeded();
        }
      };

      if (exitMs > 0 && this.machineCanvas) {
        const departing = this.machineCanvas;
        departing.style.willChange = "transform";
        departing.style.transition = `transform ${exitMs}ms cubic-bezier(0.32, 0, 0.67, 0.2)`;
        requestAnimationFrame(() => {
          if (this.destroyed || this.pendingMachine !== pending) return;
          departing.style.transform = `translate3d(0, ${dropDistance}px, 0)`;
        });
        pending.timer = setTimeout(() => {
          pending.timer = null;
          pending.exitDone = true;
          tryCompleteSwap();
        }, exitMs);
      }

      try {
        pending.renderer = factory(stagingCanvas, () => {
          if (this.destroyed || this.pendingMachine !== pending) {
            try {
              pending.renderer && pending.renderer.dispose();
            } catch (_) {}
            stagingCanvas.remove();
            return;
          }
          pending.compiled = true;
          tryCompleteSwap();
        });
        if (pending.renderer) {
          pending.renderer.build(spec);
        } else {
          if (pending.timer) clearTimeout(pending.timer);
          stagingCanvas.remove();
          this.pendingMachine = null;
        }
      } catch (error) {
        console.error("Typewriter Prelude: 3D machine swap failed.", error);
        if (pending.timer) clearTimeout(pending.timer);
        try {
          pending.renderer && pending.renderer.dispose();
        } catch (_) {}
        stagingCanvas.remove();
        this.pendingMachine = null;
      }
      return;
    }

    if (this.machineStyleKey && this.machineStyleKey !== desiredStyle) {
      if (this.machineRenderer) {
        this.machineRenderer.dispose();
        this.machineRenderer = null;
      }
      const freshCanvas = document.createElement("canvas");
      freshCanvas.className = "tn-machine-layer";
      freshCanvas.style.cssText = this.machineCanvas.style.cssText;
      freshCanvas.style.visibility = "hidden";
      this.machineCanvas.replaceWith(freshCanvas);
      this.machineCanvas = freshCanvas;
      this.machineAttempted = false;
      this.machineReady = false;
      this.machineSpecKey = null;
    }
    if (this.pendingSpecBuild) {
      if (this.pendingSpecBuild.specKey === machineKey) return;
      try {
        this.pendingSpecBuild.renderer && this.pendingSpecBuild.renderer.dispose();
      } catch (_) {}
      if (this.pendingSpecBuild.canvas) this.pendingSpecBuild.canvas.remove();
      this.pendingSpecBuild = null;
    }

    if (this.machineRenderer && this.machineReady) {
      if (this.machineSpecKey === machineKey) return;
      const factory =
        isBraun && typeof createBraunMachine === "function"
          ? createBraunMachine
          : isHermes && typeof createHermesMachine === "function"
            ? createHermesMachine
            : createMachine;
      const stagingCanvas = document.createElement("canvas");
      stagingCanvas.className = "tn-machine-layer";
      stagingCanvas.style.cssText = this.machineCanvas.style.cssText;
      stagingCanvas.style.visibility = "hidden";
      this.machineCanvas.after(stagingCanvas);

      const job = { specKey: machineKey, canvas: stagingCanvas, renderer: null };
      this.pendingSpecBuild = job;
      try {
        job.renderer = factory(stagingCanvas, () => {
          if (this.destroyed || this.pendingSpecBuild !== job) {
            try {
              job.renderer && job.renderer.dispose();
            } catch (_) {}
            stagingCanvas.remove();
            return;
          }
          const oldRenderer = this.machineRenderer;
          const oldCanvas = this.machineCanvas;
          stagingCanvas.style.cssText = oldCanvas.style.cssText;
          stagingCanvas.style.visibility = "visible";
          this.machineRenderer = job.renderer;
          this.machineCanvas = stagingCanvas;
          this.machineSpecKey = machineKey;
          this.machineReady = true;
          this.pendingSpecBuild = null;
          if (this._pendingMachineDims) this._lastMachineDims = this._pendingMachineDims;
          this.renderRail();
          try {
            oldRenderer && oldRenderer.dispose();
          } catch (_) {}
          if (oldCanvas && oldCanvas !== stagingCanvas) oldCanvas.remove();
        });
        if (job.renderer) {
          job.renderer.build(spec);
        } else {
          stagingCanvas.remove();
          this.pendingSpecBuild = null;
        }
      } catch (error) {
        console.error("Typewriter Prelude: 3D machine rebuild failed.", error);
        try {
          job.renderer && job.renderer.dispose();
        } catch (_) {}
        stagingCanvas.remove();
        this.pendingSpecBuild = null;
      }
      return;
    }

    if (this.machineRenderer && !this.machineReady) {
      try {
        this.machineRenderer.dispose();
      } catch (_) {}
      this.machineRenderer = null;
      this.machineAttempted = false;
    }

    this.ensureMachineRenderer();
    if (!this.machineRenderer) return;
    if (this.machineReady && this.machineSpecKey === machineKey) return;
    this.machineSpecKey = machineKey;
    this.machineCanvas.style.visibility = "hidden";
    this.machineReady = false;
    try {
      this.machineRenderer.build(spec);
    } catch (error) {
      console.error(
        "Typewriter Prelude: 3D machine build failed; using the 2D rail.",
        error,
      );
      this.machineRenderer.dispose();
      this.machineRenderer = null;
    }
  }

  refreshMachineRendering() {
    this.clearModeAnimTimers();
    this._modeTransitioning = false;
    this.restoreMachineCanvasHost();
    this.suspendMachineWebGL();
    if (this.plugin.settings.renderMachine !== false) {
      this._animateOnFirstReady = true;
    }
    if (this.machineCanvas) {
      this.machineCanvas.style.visibility = "hidden";
      this.machineCanvas.style.transition = "";
      this.machineCanvas.style.transform = "";
      this.machineCanvas.style.willChange = "";
    }
    this.configureMachine();
    this.renderRail();
  }

  ensureMachineRenderer() {
    if (
      this.isReading ||
      this.machineAttempted ||
      !this.plugin.settings.enabled ||
      this.plugin.settings.renderMachine === false
    )
      return;
    this.machineAttempted = true;
    const style = this.plugin.settings.machineStyle || "classic";
    this.machineStyleKey = style;
    const factory =
      style === "braun" && typeof createBraunMachine === "function"
        ? createBraunMachine
        : style === "hermes" && typeof createHermesMachine === "function"
          ? createHermesMachine
          : createMachine;
    try {
      this.machineRenderer = factory(this.machineCanvas, () => {
        if (this.destroyed) return;
        this.machineReady = true;
        if (this._pendingMachineDims) this._lastMachineDims = this._pendingMachineDims;
        this.renderRail();
        if (this._animateOnFirstReady && this.active && !this.isReading) {
          this._animateOnFirstReady = false;
          this.animateMachineEnter();
        }
      });
    } catch (error) {
      console.error(
        "Typewriter Prelude: 3D machine initialization failed; using the 2D rail.",
        error,
      );
      this.machineRenderer = null;
    }
  }

  renderPaperSurface() {
    if (this.destroyed || !this.paperLight || !this.machineLayout) return;
    const width = this.machineLayout.width;
    const height = this.machineLayout.height;
    const sheet = this.machineLayout.sheet;
    const left = clamp(sheet.x, 0, width);
    const top = clamp(sheet.y, 0, height);
    const right = clamp(sheet.x + sheet.width, left, width);
    const bottom = clamp(sheet.y + sheet.height, top, height);
    const rect = { x: left, y: top, width: right - left, height: bottom - top };
    const paper = PAPERS[this.plugin.settings.paper] || PAPERS.onionskin;
    const spec = {
      width,
      height,
      pixelRatio: this.renderRatio || 1,
      paper,
      texture: 0.5,
      rect,
    };
    const key = JSON.stringify([
      this.plugin.settings.paper,
      paper.color,
      width,
      height,
      spec.pixelRatio,
      paper.surface,
      rect,
    ]);
    const prevKey = this.surface ? this.surface.paperSurfaceKey : this.paperSurfaceKey;
    if (key === prevKey) return;
    if (this.surface) this.surface.paperSurfaceKey = key;
    this.paperSurfaceKey = key;
    try {
      this.paperLight.build(spec);
    } catch (error) {
      console.error(
        "Typewriter Prelude: paper surface could not be built; using the plain paper colour.",
        error,
      );
    }
  }

  renderLight() {
    if (this.destroyed || !this.machineLayout) return;
    const settings = this.plugin.settings;
    const paper = PAPERS[settings.paper] || PAPERS.parchment;
    const room = ROOMS[settings.room] || ROOMS["paper-and-ink"];
    const layout = this.machineLayout;
    const width = layout.width;
    const height = layout.height;
    const sheet = layout.sheet;
    const left = clamp(sheet.x, 0, width);
    const top = clamp(sheet.y, 0, height);
    const right = clamp(sheet.x + sheet.width, left, width);
    const bottom = clamp(sheet.y + sheet.height, top, height);
    const rect = { x: left, y: top, width: right - left, height: bottom - top };
    if (rect.width <= 0 || rect.height <= 0) {
      this.glowLayer.render({ lamp: false, rect });
      return;
    }

    const activeFilterStrength =
      !settings.lighting && !settings.syncFilterWithLamp
        ? settings.lampOffFilterStrength
        : settings.filterStrength;
    const strength = clamp(Number(activeFilterStrength) || 0, 0, 500);
    const filterAmount =
      settings.filterStyle === "hokkaido-blue-hour" ? strength / 500 : 0;
    const blueTint = toUnit("#a9c1ed");
    const lampColor = toUnit(room.lamp).map(
      (value, index) =>
        value * (1 - filterAmount) + blueTint[index] * filterAmount,
    );
    const source = this.plugin.lighting
      ? this.plugin.lighting.getLightSource()
      : settings.lightSource === "carriage" ||
          settings.lightSource === "moonlight"
        ? settings.lightSource
        : "desk-lamp";
    const roomFallbackSource = room.source;
    const roomFallbackPosition = room.position;
    const position =
      source === "desk-lamp"
        ? ROOMS["midnight-study"].position
        : source === "moonlight"
          ? ROOMS["moonlit-poetry"].position
          : ROOMS["paper-and-ink"].position;
    const intensity = settings.lighting
      ? clamp(settings.lightIntensity, 0, 100) / 100
      : 0;
    let effectivePosition = position;
    let effectiveTarget = null;
    const showDeskLamp = !!(
      this.active &&
      settings.enabled &&
      settings.lighting &&
      source === "desk-lamp"
    );
    if (this.deskLamp) {
      const skipAnim = !!this._skipNextLampAnim;
      this._skipNextLampAnim = false;
      this.deskLamp.sync({
        visible: showDeskLamp,
        modelHidden: settings.realisticDeskLamp === false,
        room,
        intensity,
        reducedMotion: !!settings.reducedMotion,
        instant: skipAnim,
      });
      if (showDeskLamp) {
        const coords = this.deskLamp.getLightCoords(rect);
        if (coords) {
          effectivePosition = coords.position;
          effectiveTarget = coords.target;
        }
      }
    }
    const pointerFocus = !!(
      this.isReading &&
      this.active &&
      settings.enabled &&
      settings.lighting &&
      source === "carriage" &&
      this.focusTracker
    );
    if (this.focusTracker) this.focusTracker.setEnabled(pointerFocus);
    const focusCoords = pointerFocus
      ? this.focusTracker.getSheetCoords(rect)
      : null;
    const rig = buildRig(
      {
        source: showDeskLamp ? "desk-lamp" : source,
        position: effectivePosition,
        target: effectiveTarget,
        intensity,
        spread: 74,
        softness: 0.65,
        aim: 0,
        reach: 1,
        window: { x: 0.5, y: 0.38, columns: 3, rows: 2, slant: 0 },
      },
      {
        light: { source: roomFallbackSource, position: roomFallbackPosition },
      },
      {
        width: rect.width,
        height: rect.height,
        headX: focusCoords
          ? focusCoords.x
          : clamp(this.cursorX() - rect.x, 0, rect.width),
        railY: focusCoords
          ? focusCoords.y
          : clamp(layout.bailY - sheet.y + 12 - rect.y, 0, rect.height),
        pointerFocus,
        isReading: !!this.isReading,
        typingBottomY: clamp(layout.text.height - rect.y, 0, rect.height),
      },
    );
    const roomColor = toUnit(room.room);
    const tintStrength = source === "moonlight" ? 0.75 : 0.4;
    const ambientTint = roomColor.map(
      (value) => 1 + (0.6 + value * 1.5 - 1) * tintStrength,
    );
    if (filterAmount > 0) {
      const blueShadow = [0.62, 0.73, 0.96];
      for (let i = 0; i < 3; i++)
        ambientTint[i] =
          ambientTint[i] * (1 - filterAmount) + blueShadow[i] * filterAmount;
    }
    const floor = Math.max(
      ambientFloor(toUnit(paper.ink), toUnit(paper.color), 4.5),
      paper.dark ? 0.62 : 0.55,
    );
    const shade = (room.shade * strength) / 300;
    const shadeIntensity = clamp(settings.lightIntensity, 0, 100) / 100;
    const ambient = clamp(1 - shade * (0.55 + 0.45 * shadeIntensity), floor, 1);
    const scrollTop =
      !this.isReading && this.scrollDOM
        ? Math.max(0, this.scrollDOM.scrollTop || 0)
        : 0;
    const usePhysicalFeed =
      !this.isReading &&
      settings.enabled &&
      settings.physicalPaperFeed !== false &&
      !(this.plugin.standby && this.plugin.standby.isStageInStandby(this));
    const rawPaperTop = usePhysicalFeed
      ? Math.max(
          0,
          (this._paperFeedPadTop || 0) -
            (this._paperFeedTopMargin || 56) -
            scrollTop,
        )
      : 0;
    const maxPaperTop = Math.max(0, rect.y + rect.height - 24);
    const paperTop = usePhysicalFeed ? clamp(rawPaperTop, 0, maxPaperTop) : 0;
    const frame = {
      rig,
      lamp: settings.enabled,
      tint: settings.lighting ? lampColor : [0, 0, 0],
      ambient,
      ambientTint,
      relief: 1,
      grain: 0.08,
      time: 0,
      soft: false,
      paperTop,
      scrollY: usePhysicalFeed ? scrollTop : 0,
    };
    this.paperLight?.render(frame);
    const renderWings = settings.renderBackground !== false;
    if (this.theaterWings) {
      this.theaterWings.sync({
        enabled: !!(settings.enabled && renderWings),
        leftWing: layout.leftWing || 0,
        rightWing: layout.rightWing || 0,
        deskTopY: layout.machineTop || height * 0.72,
        palette: settings.theaterCurtain || "burgundy",
        lighting: !!settings.lighting,
        intensity,
        isReading: !!this.isReading,
      });
    }
    if (this.paperBackdrop) {
      const baseTankH = Math.max(
        96,
        Math.round(
          (this._paperFeedPadTop || 0) - (this._paperFeedTopMargin || 56),
        ) + 4,
      );
      this.paperBackdrop.sync({
        mode: settings.paperBackdrop || "aquarium",
        visible: usePhysicalFeed && paperTop > 0.5,
        paperTop,
        tankHeight: baseTankH,
        lighting: !!settings.lighting,
        intensity,
        reducedMotion: !!settings.reducedMotion,
      });
    }

    const rgb = lampColor.map((value) => Math.round(value * 255));
    const pool = paper.dark
      ? lampColor.map((value, index) =>
          Math.min(255, Math.round(value * toUnit(paper.color)[index] * 600)),
        )
      : rgb;
    this.glowLayer.render({
      rig,
      lamp: settings.enabled && settings.lighting,
      rgb: rgb.join(", "),
      poolRgb: pool.join(", "),
      appearance: paper.dark ? "dark" : "light",
      intensity,
      particles: settings.dust && !settings.reducedMotion ? 0.45 : 0,
      cursorGlow: 0,
      cursor: null,
      time: performance.now() / 1000,
      rect,
    });
  }

  resolveRoomForMachine() {
    const s = this.plugin.settings;
    const isBraun = (s.machineStyle || "classic") === "braun";
    const setMode = s.braunLightSet || "auto";
    const useBraunSet = setMode === "braun" || (setMode === "auto" && isBraun);
    const braunRooms = ["braun-cobalt", "braun-mercury", "braun-amber-orange"];
    const classicRooms = ["paper-and-ink", "midnight-study", "moonlit-poetry"];
    return {
      useBraunSet,
      braunRooms,
      classicRooms,
      activeList: useBraunSet ? braunRooms : classicRooms,
    };
  }

  renderMachine() {
    if (!this.machineRenderer || !this.machineReady || !this.machineLayout)
      return false;
    const settings = this.plugin.settings;
    const room = ROOMS[settings.room] || ROOMS["paper-and-ink"];
    const source = this.plugin.lighting
      ? this.plugin.lighting.getLightSource()
      : settings.lightSource === "carriage" ||
          settings.lightSource === "moonlight"
        ? settings.lightSource
        : "desk-lamp";
    this.syncMachineCanvasCss();
    const curBox = this.displayedMachineBox || this.buildMachineSpecLayout();
    const mLayout = this.machineSpecLayout || this.machineLayout;
    const stageX = this.machineLayout.stageX || 0;
    const padX = curBox.padX || 0;
    const grid = this.machineGrid || {
      left: mLayout.platen.left,
      right: mLayout.platen.right,
    };
    let textLeft = grid.left;
    let textRight = grid.right;
    const cm = this.plugin.getCM(this.leaf.view);
    const mCanvasRect = this.machineCanvas ? this.machineCanvas.getBoundingClientRect() : null;
    const mCanvasLeft =
      mCanvasRect && mCanvasRect.width > 0
        ? mCanvasRect.left
        : this.editor.getBoundingClientRect().left + stageX - padX;
    if (cm && cm.contentDOM) {
      try {
        const cRect = cm.contentDOM.getBoundingClientRect();
        const cStyle = getComputedStyle(cm.contentDOM);
        const innerL = cRect.left + (parseFloat(cStyle.paddingLeft) || 0) - mCanvasLeft;
        const innerR = cRect.right - (parseFloat(cStyle.paddingRight) || 0) - mCanvasLeft;
        if (innerR - innerL > 40) {
          textLeft = innerL;
          textRight = innerR;
        }
      } catch (_) {}
    }
    let liveLocalHeadX = null;
    if (cm && cm.state && cm.state.selection) {
      try {
        const pos = cm.state.selection.main.head;
        const coords = cm.coordsAtPos(pos);
        if (coords && Number.isFinite(coords.left)) {
          liveLocalHeadX = coords.left - mCanvasLeft;
        }
      } catch (_) {}
    }
    if (liveLocalHeadX === null && Number.isFinite(this.lastStageHeadX)) {
      liveLocalHeadX = this.lastStageHeadX + padX;
    }
    if (liveLocalHeadX === null) {
      liveLocalHeadX = this.cursorX() - stageX + padX;
    }
    const headX = clamp(liveLocalHeadX, textLeft, textRight);
    this.lastStageHeadX = headX - padX;
    const motionScale =
      clamp(Number(settings.headMotionIntensity ?? 35), 0, 100) / 100;
    return this.machineRenderer.render({
      headX,
      textLeft,
      textRight,
      sway: this.machineSway * motionScale,
      strike: (this.railPulse || 0) * motionScale,
      vibrator: Math.min(1, (this.railPulse || 0) * motionScale),
      spool: this.machineSpool,
      platenTurn: this.platenTurn,
      lamp: settings.enabled && settings.lighting && source === "carriage",
      lighting: settings.enabled && settings.lighting,
      intensity: settings.lighting ? settings.lightIntensity / 100 : 0,
      activeRoom: settings.room,
      activeKeySlot: this.resolveRoomForMachine().activeList.indexOf(
        settings.room,
      ),
      roomColor: room.room,
      lightColor: room.lamp,
      trimColor: room.trim,
      lightSource: source,
      leverKick: this.leverKick || 0,
      inkColor: this.plugin && this.plugin.ink ? this.plugin.ink.getCurrent() : "default",
      inkKnobKick: this.inkKnobKick || 0,
      ledBreathSpeed: settings.braunLedBreath ?? 30,
      printheadStyle:
        (this.plugin &&
          this.plugin.settings &&
          this.plugin.settings.printheadStyle) ||
        "precision-needle",
      leverStep: (() => {
        const list = this.resolveRoomForMachine
          ? this.resolveRoomForMachine().activeList
          : ["paper-and-ink", "midnight-study", "moonlit-poetry"];
        if (!settings.lighting) return 3;
        const idx = list.indexOf(settings.room);
        return idx >= 0 ? idx : 0;
      })(),
    });
  }

  hitTestMachine(clientX, clientY) {
    if (
      this.isReading ||
      !this.plugin.settings.enabled ||
      this.plugin.settings.renderMachine === false ||
      (this.plugin.standby && this.plugin.standby.isMachineDeferred(this)) ||
      !this.machineReady ||
      !this.machineRenderer ||
      typeof this.machineRenderer.hitTest !== "function" ||
      !this.machineLayout
    )
      return null;
    const rect = this.machineCanvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const minHitY = Math.max(
      0,
      this.machineLayout.machineTop - (this.machineLayout.platenRadius || 24) * 3.6,
    );
    if (
      x < 0 ||
      x > rect.width ||
      y < minHitY ||
      y > rect.height
    )
      return null;
    return this.machineRenderer.hitTest(x, y);
  }

  isInMachineInteractionZone(clientX, clientY) {
    if (
      this.isReading ||
      !this.plugin.settings.enabled ||
      this.plugin.settings.renderMachine === false ||
      (this.plugin.standby && this.plugin.standby.isMachineDeferred(this)) ||
      !this.machineLayout
    )
      return false;
    const rect = this.machineCanvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const boundaryY = Math.max(
      0,
      (this.machineLayout.bailY || this.machineLayout.machineTop || 0) - 2,
    );
    return x >= 0 && x <= rect.width && y >= boundaryY && y <= rect.height;
  }

  onMachinePointerMove(e) {
    const hit = this.hitTestMachine(e.clientX, e.clientY);
    if (hit) {
      this.source.style.cursor = "pointer";
      this.machineHovering = true;
      return;
    }
    if (!this.isInMachineInteractionZone(e.clientX, e.clientY)) {
      if (this.machineHovering) {
        this.source.style.cursor = "";
        this.machineHovering = false;
      }
      return;
    }
    this.source.style.cursor = "default";
    this.machineHovering = true;
  }

  kickInkControl() {
    if (this.inkKnobKickTimer) cancelAnimationFrame(this.inkKnobKickTimer);
    this.inkKnobKick = 1;
    const spring = () => {
      this.inkKnobKick = (this.inkKnobKick || 0) * 0.82;
      for (const st of this.plugin.stages.values()) st.renderRail();
      if ((this.inkKnobKick || 0) > 0.015) {
        this.inkKnobKickTimer = requestAnimationFrame(spring);
      } else {
        this.inkKnobKick = 0;
        this.inkKnobKickTimer = null;
        for (const st of this.plugin.stages.values()) st.renderRail();
      }
    };
    this.inkKnobKickTimer = requestAnimationFrame(spring);
  }

  onMachinePointerDown(e) {
    if (e.button !== 0) return;
    const hit = this.hitTestMachine(e.clientX, e.clientY);
    if (!hit) {
      if (
        this.isInMachineInteractionZone &&
        this.isInMachineInteractionZone(e.clientX, e.clientY)
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function")
          e.stopImmediatePropagation();
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === "function")
      e.stopImmediatePropagation();
    const s = this.plugin.settings;
    try {
      this.plugin.audio.play("switch", false, this.pan());
    } catch (_) {}
    if (hit === "classic-light-lever") {
      const list = this.resolveRoomForMachine
        ? this.resolveRoomForMachine().activeList
        : ["paper-and-ink", "midnight-study", "moonlit-poetry"];
      const curIdx = list.indexOf(s.room);
      if (!s.lighting || curIdx === -1) {
        s.room = list[0] || "paper-and-ink";
        s.lighting = true;
        new Notice(
          this.plugin.t("notice.lightSwitchOn", {
            name: this.plugin.trRoomName(s.room),
          }),
        );
      } else if (curIdx < list.length - 1) {
        s.room = list[curIdx + 1];
        new Notice(
          this.plugin.t("notice.lightSwitch", {
            name: this.plugin.trRoomName(s.room),
          }),
        );
      } else {
        s.lighting = false;
        new Notice(this.plugin.t("notice.lightOff"));
      }
      this.leverKick = 1;
      if (this.leverKickTimer) cancelAnimationFrame(this.leverKickTimer);
      const springBack = () => {
        this.leverKick = (this.leverKick || 0) * 0.84;
        for (const st of this.plugin.stages.values()) st.renderRail();
        if ((this.leverKick || 0) > 0.015) {
          this.leverKickTimer = requestAnimationFrame(springBack);
        } else {
          this.leverKick = 0;
          this.leverKickTimer = null;
          for (const st of this.plugin.stages.values()) st.renderRail();
        }
      };
      this.leverKickTimer = requestAnimationFrame(springBack);
      this.plugin.saveSettings();
      if (
        this.plugin.lighting &&
        typeof this.plugin.lighting.syncUI === "function"
      ) {
        this.plugin.lighting.syncUI();
      }
    } else if (
      hit === "hermes-ink-knob" ||
      hit === "braun-ink-dial" ||
      hit === "classic-ink-lever"
    ) {
      if (this.plugin.ink) {
        this.plugin.ink.cycle({ showNotice: true });
      }
      this.kickInkControl();
    } else if (hit.startsWith("braun-key:")) {
      const slot = Number(hit.slice(10));
      const targetRoom = this.resolveRoomForMachine().activeList[slot];
      if (targetRoom && ROOMS[targetRoom]) {
        if (s.room === targetRoom && s.lighting) {
          s.lighting = false;
          new Notice(this.plugin.t("notice.lightOff"));
        } else {
          s.room = targetRoom;
          s.lighting = true;
          new Notice(
            this.plugin.t("notice.lightSwitchOn", {
              name: this.plugin.trRoomName(targetRoom),
            }),
          );
        }
        this.plugin.saveSettings();
      }
    } else if (hit.startsWith("room:")) {
      const roomKey = hit.slice(5);
      if (ROOMS[roomKey] && s.room !== roomKey) {
        s.room = roomKey;
        this.plugin.saveSettings();
        new Notice(
          this.plugin.t("notice.lightTheme", {
            name: this.plugin.trRoomName(roomKey),
          }),
        );
      }
    }
  }

  renderRail() {
    if (!this.railCanvas || !this.machineCanvas) return;
    const ctx = this.railCanvas.getContext("2d");
    if (!ctx) return;
    const mLayout = this.machineSpecLayout || this.machineLayout;
    const stageX = (this.machineLayout && this.machineLayout.stageX) || 0;
    const width = mLayout ? mLayout.width : this.editor.clientWidth;
    const height = mLayout ? mLayout.height : this.editor.clientHeight;
    const ratio = this.renderRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.railCanvas.width, this.railCanvas.height);
    if (
      this.isReading ||
      !this.plugin.settings.enabled ||
      this.plugin.settings.renderMachine === false ||
      (this.plugin.standby && this.plugin.standby.isMachineDeferred(this)) ||
      width < 80 ||
      height < 40
    ) {
      this.machineCanvas.style.visibility = "hidden";
      this.railCanvas.style.visibility = "hidden";
      return;
    }
    this.railCanvas.style.visibility = "visible";
    if (this.machineRenderer && this.machineReady) {
      const rendered = this.renderMachine();
      if (rendered !== false) {
        this.machineCanvas.style.visibility = "visible";
        return;
      }
      if (this.machineCanvas.style.visibility === "visible") {
        return;
      }
    } else {
      this.machineCanvas.style.visibility = "hidden";
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const railWidth = Math.max(48, width - 24);
    const left = (width - railWidth) / 2;
    const right = left + railWidth;
    const y = clamp(
      this.machineLayout ? this.machineLayout.headRailY : height - 48,
      20,
      height - 36,
    );
    const carriageX = clamp(this.cursorX() - stageX, left + 34, right - 34);
    const pulse = this.railPulse || 0;
    const metal = ctx.createLinearGradient(0, y - 5, 0, y + 5);
    metal.addColorStop(0, "#f6f7f5");
    metal.addColorStop(0.18, "#778087");
    metal.addColorStop(0.42, "#e5e8e5");
    metal.addColorStop(0.68, "#90979a");
    metal.addColorStop(1, "#292d30");
    const lowerMetal = ctx.createLinearGradient(0, y + 12, 0, y + 26);
    lowerMetal.addColorStop(0, "#111417");
    lowerMetal.addColorStop(0.24, "#798087");
    lowerMetal.addColorStop(0.5, "#272b2e");
    lowerMetal.addColorStop(0.78, "#9ba0a0");
    lowerMetal.addColorStop(1, "#111315");
    const railSettings = this.plugin.settings;
    const room = ROOMS[railSettings.room] || ROOMS["paper-and-ink"];
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(4,6,8,.68)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    ctx.strokeStyle = "#090b0d";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(left, y + 10);
    ctx.lineTo(right, y + 10);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "#1b1f22";
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(left, y + 12);
    ctx.lineTo(right, y + 12);
    ctx.stroke();
    ctx.strokeStyle = lowerMetal;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(left + 2, y + 22);
    ctx.lineTo(right - 2, y + 22);
    ctx.stroke();
    ctx.strokeStyle = "rgba(228,232,231,.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + 4, y + 19);
    ctx.lineTo(right - 4, y + 19);
    ctx.stroke();

    const ribbonY = y + 18;
    ctx.strokeStyle = "#100f10";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(left + 8, ribbonY + 7);
    ctx.quadraticCurveTo(
      (left + carriageX) / 2,
      ribbonY + 10,
      carriageX,
      ribbonY,
    );
    ctx.quadraticCurveTo(
      (carriageX + right) / 2,
      ribbonY + 10,
      right - 8,
      ribbonY + 7,
    );
    ctx.stroke();
    ctx.strokeStyle = "#8a2924";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left + 8, ribbonY + 6);
    ctx.quadraticCurveTo(
      (left + carriageX) / 2,
      ribbonY + 8,
      carriageX,
      ribbonY - 1,
    );
    ctx.quadraticCurveTo(
      (carriageX + right) / 2,
      ribbonY + 8,
      right - 8,
      ribbonY + 6,
    );
    ctx.stroke();

    ctx.shadowColor = "rgba(0,0,0,.62)";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
    ctx.strokeStyle = "#080a0c";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = metal;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.82)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + 4, y - 1.6);
    ctx.lineTo(right - 4, y - 1.6);
    ctx.stroke();
    ctx.strokeStyle = "rgba(24,28,31,.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + 4, y + 2.2);
    ctx.lineTo(right - 4, y + 2.2);
    ctx.stroke();

    const cm = this.plugin.getCM(this.leaf.view);
    const toothPitch = clamp(
      cm && cm.defaultCharacterWidth ? cm.defaultCharacterWidth : width / 100,
      5,
      14,
    );
    ctx.strokeStyle = "rgba(205,211,211,.88)";
    ctx.lineWidth = 1;
    for (let tx = left + 4; tx < right - 3; tx += toothPitch) {
      ctx.beginPath();
      ctx.moveTo(tx, y + 16);
      ctx.lineTo(tx, y + 21);
      ctx.stroke();
    }
    ctx.fillStyle = "#101315";
    ctx.strokeStyle = "#777f82";
    ctx.lineWidth = 1;
    for (const endX of [left + 2, right - 12]) {
      ctx.beginPath();
      ctx.roundRect(endX, y - 7, 10, 31, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#d9ddda";
      ctx.beginPath();
      ctx.arc(endX + 5, y - 3, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#101315";
    }

    ctx.strokeStyle = `rgba(255,218,158,${0.38 + pulse * 0.48})`;
    ctx.lineWidth = 1.4;
    const bulbY = clamp(
      this.machineLayout ? this.machineLayout.lampY : y - 72,
      12,
      y - 18,
    );
    ctx.beginPath();
    ctx.moveTo(carriageX, y - 13);
    ctx.lineTo(carriageX, bulbY + 8);
    ctx.stroke();
    const block = ctx.createLinearGradient(
      carriageX - 28,
      y - 15,
      carriageX + 28,
      y + 25,
    );
    block.addColorStop(0, "#181b1e");
    block.addColorStop(0.16, "#d7dcda");
    block.addColorStop(0.32, "#676e71");
    block.addColorStop(0.5, "#f0f1ed");
    block.addColorStop(0.72, "#70777a");
    block.addColorStop(0.9, "#bbc1bf");
    block.addColorStop(1, "#202427");
    ctx.shadowColor = railSettings.lighting
      ? `${room.lamp}${Math.floor(80 + pulse * 110).toString(16)}`
      : "transparent";
    ctx.shadowBlur = 8 + pulse * 12;
    ctx.fillStyle = block;
    ctx.strokeStyle = "#181b1d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(carriageX - 27, y - 13, 54, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#252a2d";
    ctx.beginPath();
    ctx.roundRect(carriageX - 18, y + 2, 36, 19, 2);
    ctx.fill();
    ctx.strokeStyle = "#b8bfbd";
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#d4d9d6";
      ctx.beginPath();
      ctx.ellipse(carriageX + side * 19, y - 3, 5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#31373a";
      ctx.beginPath();
      ctx.arc(carriageX + side * 19, y - 3, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#8a2924";
    ctx.fillRect(carriageX - 11, y + 8, 22, 3);
    if (railSettings.lighting) {
      const bulb = ctx.createRadialGradient(
        carriageX,
        bulbY,
        0,
        carriageX,
        bulbY,
        11 + pulse * 5,
      );
      bulb.addColorStop(0, "rgba(255,246,211,.95)");
      bulb.addColorStop(0.22, `${room.lamp}d9`);
      bulb.addColorStop(1, `${room.lamp}00`);
      ctx.fillStyle = bulb;
      ctx.fillRect(carriageX - 16, bulbY - 16, 32, 32);
      ctx.fillStyle = "#fff4d0";
      ctx.beginPath();
      ctx.arc(carriageX, bulbY, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  syncDustAnimation() {
    if (this.dustFrame) cancelAnimationFrame(this.dustFrame);
    if (this._scrollLightRaf) {
      cancelAnimationFrame(this._scrollLightRaf);
      this._scrollLightRaf = 0;
    }
    this.dustFrame = 0;
    if (!this.active) return;
    const tick = (now) => {
      if (this.destroyed || !this.active) return;
      const s = this.plugin.settings;
      if (!(s.enabled && s.lighting && s.dust && !s.reducedMotion)) return;
      if (!this.lastDust || now - this.lastDust > 40) {
        this.lastDust = now;
        this.renderLight();
      }
      this.dustFrame = requestAnimationFrame(tick);
    };
    const s = this.plugin.settings;
    if (s.enabled && s.lighting && s.dust && !s.reducedMotion)
      this.dustFrame = requestAnimationFrame(tick);
  }

  setCursor(x, y, lineHeight) {
    const width = this.machineLayout
      ? this.machineLayout.width
      : this.editor.clientWidth;
    const height = this.machineLayout
      ? this.machineLayout.height
      : this.editor.clientHeight;
    this.cursorTarget = {
      x: clamp(x, 0, width),
      y: clamp(y, 0, height),
      lineHeight,
    };
    if (this.plugin.settings.reducedMotion) {
      this.cursor = this.cursorTarget;
      this.machineSway = 0;
      this.renderLight();
      this.renderRail();
      return;
    }
    if (this.cursorFrame) return;
    const tick = () => {
      const target = this.cursorTarget;
      this.machineSway = clamp((target.x - this.cursor.x) / 80, -0.12, 0.12);
      this.cursor.x += (target.x - this.cursor.x) * 0.38;
      this.cursor.y += (target.y - this.cursor.y) * 0.38;
      this.cursor.lineHeight = target.lineHeight;
      this.renderLight();
      this.renderRail();
      if (
        Math.abs(target.x - this.cursor.x) > 0.35 ||
        Math.abs(target.y - this.cursor.y) > 0.35
      ) {
        this.cursorFrame = requestAnimationFrame(tick);
      } else {
        this.cursor = { ...target };
        this.machineSway = 0;
        this.cursorFrame = 0;
        this.renderLight();
        this.renderRail();
      }
    };
    this.cursorFrame = requestAnimationFrame(tick);
  }
  cursorX() {
    return (this.cursorTarget || this.cursor).x;
  }
  pan() {
    return clamp(
      (this.cursor.x / Math.max(1, this.editor.clientWidth)) * 1.4 - 0.7,
      -0.7,
      0.7,
    );
  }
  strike(force) {
    this.railPulse = Math.max(this.railPulse || 0, force);
    this.machineSpool += 0.045 * force;
    this.renderRail();
    if (this.plugin.settings.reducedMotion || this.railFrame) return;
    const tick = () => {
      this.railPulse *= 0.78;
      this.renderRail();
      if (this.railPulse > 0.015) this.railFrame = requestAnimationFrame(tick);
      else {
        this.railPulse = 0;
        this.railFrame = 0;
        this.renderRail();
      }
    };
    this.railFrame = requestAnimationFrame(tick);
  }
  carriageReturn() {
    if (this.machineLayout) {
      const circumference = 2 * Math.PI * this.machineLayout.platenRadius;
      this.platenTurn += clamp(
        this.cursor.lineHeight / Math.max(1, circumference),
        0.02,
        0.16,
      );
    }
    this.strike(0.8);
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.deskLamp) {
      this.deskLamp.destroy();
      this.deskLamp = null;
    }
    if (this.focusTracker) {
      this.focusTracker.destroy();
      this.focusTracker = null;
    }
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this._webglResizeTimer) {
      clearTimeout(this._webglResizeTimer);
      this._webglResizeTimer = null;
    }
    if (this.cursorFrame) cancelAnimationFrame(this.cursorFrame);
    if (this.scrollDOM)
      this.scrollDOM.removeEventListener("scroll", this.scrollHandler);
    if (this.machinePointerDown)
      this.source.removeEventListener(
        "pointerdown",
        this.machinePointerDown,
        true,
      );
    if (this.machineMouseDownBlock)
      this.source.removeEventListener(
        "mousedown",
        this.machineMouseDownBlock,
        true,
      );
    if (this.machinePointerMove)
      this.source.removeEventListener("pointermove", this.machinePointerMove);
    this.source.style.cursor = "";
    if (this.railFrame) cancelAnimationFrame(this.railFrame);
    if (this.dustFrame) cancelAnimationFrame(this.dustFrame);
    if (this._scrollLightRaf) {
      cancelAnimationFrame(this._scrollLightRaf);
      this._scrollLightRaf = 0;
    }
    if (this.leverKickTimer) {
      cancelAnimationFrame(this.leverKickTimer);
      this.leverKickTimer = null;
    }
    if (this.inkKnobKickTimer) {
      cancelAnimationFrame(this.inkKnobKickTimer);
      this.inkKnobKickTimer = null;
    }
    this.clearModeAnimTimers();
    this.restoreMachineCanvasHost();
    if (this.source) {
      this.source.style.transition = "";
      this.source.style.opacity = "";
    }
    if (this.pendingMachine) {
      if (this.pendingMachine.timer) clearTimeout(this.pendingMachine.timer);
      try {
        this.pendingMachine.renderer && this.pendingMachine.renderer.dispose();
      } catch (_) {}
      if (this.pendingMachine.canvas) this.pendingMachine.canvas.remove();
      this.pendingMachine = null;
    }
    if (this.pendingSpecBuild) {
      try {
        this.pendingSpecBuild.renderer && this.pendingSpecBuild.renderer.dispose();
      } catch (_) {}
      if (this.pendingSpecBuild.canvas) this.pendingSpecBuild.canvas.remove();
      this.pendingSpecBuild = null;
    }
    if (this.machineRenderer) this.machineRenderer.dispose();
    if (!this.surface) {
      if (this.paperBackdrop) {
        this.paperBackdrop.destroy();
      }
      if (this.paperLight) this.paperLight.dispose();
      for (const el of [
        this.backdropCanvas,
        this.paperCanvas,
        this.lightCanvas,
      ]) {
        if (el) el.remove();
      }
    }
    this.paperBackdrop = null;
    if (this.railCanvas) this.railCanvas.remove();
    if (this.machineCanvas) this.machineCanvas.remove();
    this.source.classList.remove(
      "tn-nocturne-active",
      "tn-reading-mode",
      "tn-mode-off",
      "tn-paper-dark",
      "tn-physical-feed",
    );
    delete this.source.dataset.paper;
    delete this.source.dataset.room;
    delete this.source.dataset.filterStyle;
    for (const v of [
      "--tn-paper",
      "--tn-ink",
      "--tn-accent",
      "--tn-room",
      "--tn-metal",
      "--tn-light-color",
      "--tn-filter-wash-alpha",
      "--tn-filter-center-alpha",
      "--tn-filter-vignette-alpha",
      "--tn-filter-edge-alpha",
      "--tn-filter-top-alpha",
      "--tn-filter-bottom-alpha",
      "--tn-machine-height",
      "--tn-editor-paper-left",
      "--tn-editor-paper-right",
      "--tn-paper-text-height",
      "--tn-paper-tail-height",
      "--tn-paper-feed-pad-top",
      "--tn-paper-feed-pad-bottom",
    ])
      this.source.style.removeProperty(v);
  }
}

class TypewriterSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.sectionOpenState = {
      paper: true,
      machine: true,
      lighting: true,
      audio: true,
      motion: false,
      beta: false,
      commands: false,
    };
  }

  ensureStyles() {
    if (document.getElementById("tn-settings-ui-style")) return;
    const style = document.createElement("style");
    style.id = "tn-settings-ui-style";
    style.textContent = [
      ".tn-settings-root .tn-title-card{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px 24px;margin:0 0 14px;gap:8px;border:1px solid var(--background-modifier-border);border-radius:10px;background:var(--background-secondary);}",
      ".tn-settings-root .tn-collapsible-body > .setting-item:first-of-type{border-top:none;padding-top:6px;}",
      ".tn-settings-root details.tn-collapsible{margin:14px 0;border:1px solid var(--background-modifier-border);border-radius:10px;background:var(--background-secondary-alt,var(--background-secondary));overflow:hidden;}",
      ".tn-settings-root details.tn-collapsible > summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;font-weight:600;font-size:0.95em;color:var(--text-normal);user-select:none;transition:background 140ms ease;}",
      ".tn-settings-root details.tn-collapsible > summary::-webkit-details-marker{display:none;}",
      ".tn-settings-root details.tn-collapsible > summary:hover{background:var(--background-modifier-hover);}",
      ".tn-settings-root .tn-summary-left{display:flex;align-items:center;gap:8px;min-width:0;}",
      ".tn-settings-root .tn-summary-hint{font-size:0.84em;font-weight:400;color:var(--text-muted);margin-left:auto;text-align:right;}",
      ".tn-settings-root .tn-summary-chevron{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;color:var(--text-muted);transition:transform 160ms ease;flex-shrink:0;}",
      ".tn-settings-root details.tn-collapsible[open] > summary .tn-summary-chevron{transform:rotate(90deg);}",
      ".tn-settings-root details.tn-collapsible[open] > summary{border-bottom:1px solid var(--background-modifier-border);}",
      ".tn-settings-root .tn-collapsible-body{padding:6px 16px 8px;}",
      ".tn-settings-root .tn-beta-badge{display:inline-flex;align-items:center;padding:1px 7px;margin-left:6px;border-radius:999px;font-size:0.72em;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:var(--text-accent);background:color-mix(in srgb,var(--interactive-accent) 16%,transparent);border:1px solid color-mix(in srgb,var(--interactive-accent) 38%,transparent);vertical-align:middle;}",
      ".tn-settings-root .tn-setting-locked{opacity:0.56;}",
      ".tn-settings-root .tn-setting-locked .checkbox-container,.tn-settings-root .tn-setting-locked select{cursor:not-allowed!important;pointer-events:none;}",
      ".tn-settings-root .tn-commands-list{margin:8px 0 10px;padding-left:20px;line-height:1.75;color:var(--text-normal);}",
      ".tn-settings-root .tn-settings-footnote{margin:4px 0 8px;font-size:0.88em;color:var(--text-muted);}",
    ].join("");
    document.head.appendChild(style);
  }

  createCollapsibleSection(container, key, title, hint, { beta = false } = {}) {
    const details = container.createEl("details", { cls: "tn-collapsible" });
    details.open = !!this.sectionOpenState[key];
    details.addEventListener("toggle", () => {
      this.sectionOpenState[key] = details.open;
    });
    const summary = details.createEl("summary");
    const left = summary.createDiv({ cls: "tn-summary-left" });
    const chevron = left.createSpan({ cls: "tn-summary-chevron" });
    chevron.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
    left.createSpan({ text: title });
    if (beta) {
      left.createSpan({ cls: "tn-beta-badge", text: this.plugin.t("badge.beta") });
    }
    if (hint) {
      summary.createSpan({ cls: "tn-summary-hint", text: hint });
    }
    return details.createDiv({ cls: "tn-collapsible-body" });
  }

  addBetaBadgeToSetting(setting) {
    if (!setting || !setting.nameEl) return;
    setting.nameEl.createSpan({
      cls: "tn-beta-badge",
      text: this.plugin.t("badge.beta"),
    });
  }

  display() {
    this.ensureStyles();
    const c = this.containerEl;
    c.empty();
    c.addClass("tn-settings-root");
    const p = this.plugin;
    const s = p.settings;
    const tr = (key, params, fallback) => p.t(key, params, fallback);
    const save = () => p.saveSettings();

    // 顶部品牌卡片
    const headerCard = c.createDiv({ cls: "tn-title-card" });
    headerCard.createEl("h2", {
      text: "Typewriter Prelude",
      attr: { style: "margin:0;font-size:1.7em;letter-spacing:0.04em;line-height:1.25;" },
    });
    headerCard.createDiv({
      text: tr("brand.tagline"),
      attr: { style: "font-size:1.05em;letter-spacing:0.06em;opacity:0.85;" },
    });

    // 顶部常驻基础控制
    new Setting(c)
      .setName(tr("setting.enabled.name"))
      .setDesc(tr("setting.enabled.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.enabled).onChange(async (v) => {
          s.enabled = v;
          if (!v) p.audio.stopTelegraph();
          await save();
        }),
      );

    new Setting(c)
      .setName(tr("setting.uiLanguage.name"))
      .setDesc(tr("setting.uiLanguage.desc"))
      .addDropdown((d) =>
        d
          .addOption("zh", "中文")
          .addOption("en", "English")
          .setValue(normalizeLang(s.uiLanguage))
          .onChange(async (v) => {
            s.uiLanguage = normalizeLang(v);
            await p.saveData(s);
            p.onLanguageChanged();
            this.display();
          }),
      );

    // 1. 纸张、墨水与滤镜（默认展开，可折叠）
    const paperSec = this.createCollapsibleSection(
      c,
      "paper",
      tr("section.paper"),
      tr("section.paperHint"),
    );
    new Setting(paperSec)
      .setName(tr("setting.paper.name"))
      .setDesc(tr("setting.paper.desc"))
      .addDropdown((d) => {
        for (const [k, v] of Object.entries(PAPERS)) {
          d.addOption(k, tr("opt.paper." + k, null, v.name));
        }
        d.setValue(s.paper).onChange(async (v) => {
          s.paper = v;
          await save();
        });
      });

    new Setting(paperSec)
      .setName(tr("setting.ink.name"))
      .setDesc(tr("setting.ink.desc"))
      .addDropdown((d) => {
        for (const [k, v] of Object.entries(INK_PRESETS)) {
          d.addOption(k, tr("opt.ink." + k, null, v.name));
        }
        const curVal = p.ink ? p.ink.getConfiguredInk() : "default";
        d.setValue(curVal).onChange(async (v) => {
          if (p.ink) {
            await p.ink.setInk(v, { showNotice: false, save: true });
          }
        });
      });

    new Setting(paperSec)
      .setName(tr("setting.filterStyle.name"))
      .setDesc(tr("setting.filterStyle.desc"))
      .addDropdown((d) =>
        d
          .addOption("clean", tr("opt.filter.clean"))
          .addOption("hokkaido-blue-hour", tr("opt.filter.hokkaido-blue-hour"))
          .setValue(s.filterStyle)
          .onChange(async (v) => {
            s.filterStyle = v;
            p.applyPaperFilter();
            await p.saveData(s);
          }),
      );

    new Setting(paperSec)
      .setName(tr("setting.filterStrength.name"))
      .setDesc(tr("setting.filterStrength.desc"))
      .addSlider((sl) =>
        sl
          .setLimits(0, 500, 1)
          .setValue(s.filterStrength)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.filterStrength = v;
            p.applyPaperFilter();
            await p.saveData(s);
          }),
      );

    let lampOffFilterSetting, lampOffFilterSlider;
    const syncLampOffControl = () => {
      if (lampOffFilterSlider) {
        lampOffFilterSlider.setDisabled(s.syncFilterWithLamp);
      }
      if (lampOffFilterSetting) {
        lampOffFilterSetting.settingEl.style.opacity = s.syncFilterWithLamp ? "0.5" : "";
      }
    };

    new Setting(paperSec)
      .setName(tr("setting.syncFilterWithLamp.name"))
      .setDesc(tr("setting.syncFilterWithLamp.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.syncFilterWithLamp).onChange(async (v) => {
          s.syncFilterWithLamp = v;
          syncLampOffControl();
          p.applyPaperFilter();
          await p.saveData(s);
        }),
      );

    lampOffFilterSetting = new Setting(paperSec)
      .setName(tr("setting.lampOffFilterStrength.name"))
      .setDesc(tr("setting.lampOffFilterStrength.desc"))
      .addSlider((sl) => {
        lampOffFilterSlider = sl;
        sl.setLimits(0, 500, 1)
          .setValue(s.lampOffFilterStrength)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.lampOffFilterStrength = v;
            p.applyPaperFilter();
            await p.saveData(s);
          });
      });
    syncLampOffControl();

    // 2. 打字机模型与排版（默认展开，可折叠）
    const machineSec = this.createCollapsibleSection(
      c,
      "machine",
      tr("section.machine"),
      tr("section.machineHint"),
    );
    new Setting(machineSec)
      .setName(tr("setting.machineStyle.name"))
      .setDesc(tr("setting.machineStyle.desc"))
      .addDropdown((d) =>
        d
          .addOption("classic", tr("opt.machine.classic"))
          .addOption("braun", tr("opt.machine.braun"))
          .addOption("hermes", tr("opt.machine.hermes"))
          .setValue(s.machineStyle || "classic")
          .onChange(async (v) => {
            await p.applyMachineStyleChange(v, { showNotice: false });
          }),
      );

    new Setting(machineSec)
      .setName(tr("setting.renderMachine.name"))
      .setDesc(tr("setting.renderMachine.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.renderMachine !== false).onChange(async (v) => {
          s.renderMachine = v;
          if (v) {
            for (const pair of p.stageCache.values()) {
              if (pair.edit && !pair.edit.destroyed) {
                pair.edit._animateOnFirstReady = true;
              }
            }
          }
          await save();
        }),
      );

    new Setting(machineSec)
      .setName(tr("setting.printheadStyle.name"))
      .setDesc(tr("setting.printheadStyle.desc"))
      .addDropdown((d) =>
        d
          .addOption("precision-needle", tr("opt.printhead.precision-needle"))
          .addOption("standard-block", tr("opt.printhead.standard-block"))
          .setValue(s.printheadStyle || "standard-block")
          .onChange(async (v) => {
            s.printheadStyle = v;
            await save();
            for (const st of p.stages.values()) st.renderRail();
          }),
      );

    new Setting(machineSec)
      .setName(tr("setting.cursorPosition.name"))
      .setDesc(tr("setting.cursorPosition.desc"))
      .addSlider((sl) =>
        sl
          .setLimits(18, 78, 1)
          .setValue(s.cursorPosition)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.cursorPosition = v;
            await save();
          }),
      );

    new Setting(machineSec)
      .setName(tr("setting.physicalPaperFeed.name"))
      .setDesc(tr("setting.physicalPaperFeed.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.physicalPaperFeed !== false).onChange(async (v) => {
          s.physicalPaperFeed = v;
          await save();
        }),
      );

    new Setting(machineSec)
      .setName(tr("setting.deferEditWakeUntilClick.name"))
      .setDesc(tr("setting.deferEditWakeUntilClick.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.deferEditWakeUntilClick !== false).onChange(async (v) => {
          s.deferEditWakeUntilClick = v;
          if (p.standby) p.standby.onSettingChanged(v);
          await save();
        }),
      );

    new Setting(machineSec)
      .setName(tr("setting.paperBackdrop.name"))
      .setDesc(tr("setting.paperBackdrop.desc"))
      .addDropdown((d) =>
        d
          .addOption("aquarium", tr("opt.backdrop.aquarium"))
          .addOption("cyberpunk", tr("opt.backdrop.cyberpunk"))
          .addOption("none", tr("opt.backdrop.none"))
          .setValue(
            s.paperBackdrop === "none" || s.paperBackdrop === "cyberpunk"
              ? s.paperBackdrop
              : "aquarium",
          )
          .onChange(async (v) => {
            s.paperBackdrop = v;
            await save();
          }),
      );

    // 3. 灯光与氛围（默认展开，可折叠）
    const lightingSec = this.createCollapsibleSection(
      c,
      "lighting",
      tr("section.lighting"),
      tr("section.lightingHint"),
    );
    new Setting(lightingSec)
      .setName(tr("setting.lighting.name"))
      .setDesc(tr("setting.lighting.desc"))
      .addToggle((toggle) => {
        this.lightingToggle = toggle;
        toggle.setValue(s.lighting).onChange(async (v) => {
          await p.lighting.setLighting(v);
        });
      });

    new Setting(lightingSec)
      .setName(tr("setting.lightSource.name"))
      .setDesc(tr("setting.lightSource.desc"))
      .addDropdown((d) => {
        this.lightSourceDropdown = d;
        d.addOption("carriage", tr("opt.lightSource.carriage"))
          .addOption("desk-lamp", tr("opt.lightSource.desk-lamp"))
          .addOption("moonlight", tr("opt.lightSource.moonlight"))
          .setValue(p.lighting.getLightSource())
          .onChange(async (v) => {
            await p.lighting.setLightSource(v);
          });
      });

    new Setting(lightingSec)
      .setName(tr("setting.lightIntensity.name"))
      .setDesc(tr("setting.lightIntensity.desc"))
      .addSlider((sl) => {
        this.lightIntensitySlider = sl;
        sl.setLimits(10, 100, 1)
          .setValue(p.lighting ? p.lighting.getIntensity() : s.lightIntensity)
          .setDynamicTooltip()
          .onChange(async (v) => {
            await p.lighting.setIntensity(v);
          });
      });

    new Setting(lightingSec)
      .setName(tr("setting.braunLightSet.name"))
      .setDesc(tr("setting.braunLightSet.desc"))
      .addDropdown((d) =>
        d
          .addOption("auto", tr("opt.lightSet.auto"))
          .addOption("braun", tr("opt.lightSet.braun"))
          .addOption("classic", tr("opt.lightSet.classic"))
          .setValue(s.braunLightSet || "auto")
          .onChange(async (v) => {
            s.braunLightSet = v;
            const useBraun =
              v === "braun" ||
              (v === "auto" && (s.machineStyle || "classic") === "braun");
            const b = ["braun-cobalt", "braun-mercury", "braun-amber-orange"];
            const cl = ["paper-and-ink", "midnight-study", "moonlit-poetry"];
            if (useBraun && !b.includes(s.room)) s.room = b[2];
            else if (!useBraun && !cl.includes(s.room)) s.room = cl[0];
            await save();
            this.display();
          }),
      );

    new Setting(lightingSec)
      .setName(tr("setting.room.name"))
      .setDesc(tr("setting.room.desc"))
      .addDropdown((d) => {
        this.roomDropdown = d;
        for (const [k, v] of Object.entries(ROOMS)) {
          d.addOption(k, tr("opt.room." + k, null, v.name));
        }
        d.setValue(s.room).onChange(async (v) => {
          await p.lighting.setRoom(v);
        });
      });

    new Setting(lightingSec)
      .setName(tr("setting.dust.name"))
      .setDesc(tr("setting.dust.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.dust).onChange(async (v) => {
          s.dust = v;
          await save();
        }),
      );

    // 4. 机械音效与电报（默认展开，可折叠）
    const audioSec = this.createCollapsibleSection(
      c,
      "audio",
      tr("section.audio"),
      tr("section.audioHint"),
    );
    new Setting(audioSec)
      .setName(tr("setting.sound.name"))
      .setDesc(tr("setting.sound.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.sound).onChange(async (v) => {
          s.sound = v;
          if (v) p.audio.unlock();
          else p.audio.stopTelegraph();
          await p.saveData(s);
        }),
      );

    new Setting(audioSec)
      .setName(tr("setting.voice.name"))
      .setDesc(tr("setting.voice.desc"))
      .addDropdown((d) =>
        d
          .addOption("standard", tr("opt.voice.standard"))
          .addOption("braun", tr("opt.voice.braun"))
          .addOption("hermes", tr("opt.voice.hermes"))
          .addOption("telegraph", tr("opt.voice.telegraph"))
          .setValue(
            ["standard", "braun", "hermes", "telegraph"].includes(s.voice)
              ? s.voice
              : "standard",
          )
          .onChange(async (v) => {
            s.voice = v;
            if (v !== "telegraph") p.audio.stopTelegraph();
            await p.saveData(s);
          }),
      );

    new Setting(audioSec)
      .setName(tr("setting.volume.name"))
      .setDesc(tr("setting.volume.desc"))
      .addSlider((sl) =>
        sl
          .setLimits(0, 100, 1)
          .setValue(s.volume)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.volume = v;
            await p.saveData(s);
          }),
      );

    new Setting(audioSec)
      .setName(tr("setting.marginBell.name"))
      .setDesc(tr("setting.marginBell.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.marginBell !== false).onChange(async (v) => {
          s.marginBell = v;
          if (!v) p.resetMarginBellState();
          await p.saveData(s);
        }),
      );

    new Setting(audioSec)
      .setName(tr("setting.telegraphWpm.name"))
      .setDesc(tr("setting.telegraphWpm.desc"))
      .addSlider((sl) =>
        sl
          .setLimits(12, 40, 1)
          .setValue(s.telegraphWpm)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.telegraphWpm = v;
            await p.saveData(s);
          }),
      );

    new Setting(audioSec)
      .setName(tr("setting.telegraphInterrupt.name"))
      .setDesc(tr("setting.telegraphInterrupt.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.telegraphInterrupt).onChange(async (v) => {
          s.telegraphInterrupt = v;
          if (v) p.audio.stopTelegraph();
          await p.saveData(s);
        }),
      );

    // 5. 动效与微调（无下拉框，可折叠）
    const motionSec = this.createCollapsibleSection(
      c,
      "motion",
      tr("section.motion"),
      tr("section.motionHint"),
    );
    new Setting(motionSec)
      .setName(tr("setting.headMotionIntensity.name"))
      .setDesc(tr("setting.headMotionIntensity.desc"))
      .addSlider((sl) =>
        sl
          .setLimits(0, 100, 1)
          .setValue(s.headMotionIntensity ?? 35)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.headMotionIntensity = v;
            await p.saveData(s);
            for (const st of p.stages.values()) st.renderRail();
          }),
      );

    new Setting(motionSec)
      .setName(tr("setting.braunLedBreath.name"))
      .setDesc(tr("setting.braunLedBreath.desc"))
      .addSlider((sl) =>
        sl
          .setLimits(0, 100, 1)
          .setValue(s.braunLedBreath ?? 30)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.braunLedBreath = v;
            await p.saveData(s);
            for (const st of p.stages.values()) st.renderRail();
          }),
      );

    new Setting(motionSec)
      .setName(tr("setting.reducedMotion.name"))
      .setDesc(tr("setting.reducedMotion.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.reducedMotion).onChange(async (v) => {
          s.reducedMotion = v;
          await save();
        }),
      );

    // 6. 实验性功能（默认收起，可折叠，Beta 锁定关闭）
    const betaSec = this.createCollapsibleSection(
      c,
      "beta",
      tr("section.beta"),
      tr("section.betaHint"),
      { beta: true },
    );
    const bgSetting = new Setting(betaSec)
      .setName(tr("setting.renderBackground.name"))
      .setDesc(tr("setting.renderBackground.desc"))
      .addToggle((toggle) => {
        toggle.setValue(false).setDisabled(true);
      });
    this.addBetaBadgeToSetting(bgSetting);
    bgSetting.settingEl.addClass("tn-setting-locked");

    const curtainSetting = new Setting(betaSec)
      .setName(tr("setting.theaterCurtain.name"))
      .setDesc(tr("setting.theaterCurtain.desc"))
      .addDropdown((d) => {
        for (const [k, v] of Object.entries(CURTAIN_PALETTES)) {
          d.addOption(k, tr("opt.curtain." + k, null, v.name));
        }
        d.setValue(s.theaterCurtain || "burgundy").setDisabled(true);
      });
    this.addBetaBadgeToSetting(curtainSetting);
    curtainSetting.settingEl.addClass("tn-setting-locked");

    // 7. 交互命令（无下拉框，可折叠）
    const cmdSec = this.createCollapsibleSection(
      c,
      "commands",
      tr("section.commands"),
      tr("section.commandsHint"),
    );
    const ul = cmdSec.createEl("ul", { cls: "tn-commands-list" });
    [
      tr("cmd.toggleMode"),
      tr("cmd.toggleLamp"),
      tr("cmd.toggleSound"),
      tr("cmd.toggleBackground"),
      tr("cmd.recenterCursor"),
      tr("cmd.repairInk"),
      tr("cmd.cycleInk"),
    ].forEach((x) => ul.createEl("li", { text: x }));
    cmdSec.createEl("p", {
      text: tr("commands.footnote"),
      cls: "tn-settings-footnote",
    });

    // 底部还原默认配置
    new Setting(c)
      .setName(tr("setting.reset.name"))
      .setDesc(tr("setting.reset.desc"))
      .addButton((b) =>
        b
          .setButtonText(tr("setting.reset.btn"))
          .setWarning()
          .onClick(async () => {
            await p.resetSettings();
          }),
      );
  }
}

module.exports = TypewriterNocturnePlugin;
