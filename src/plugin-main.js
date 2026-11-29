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
  if (typeof setIcon === "function" && !svg.parentElement) setIcon(el, "type");
}
const { createMachine, createBraunMachine } = require("../machine-bundle.js");
const { ambientFloor, buildRig, toUnit } = require("./light-model.js");
const { GlowLayer } = require("./glow-layer.js");
const { PaperLight } = require("./paper-light.js");
const { PaperBackdropLayer } = require("./paper-backdrop.js");
const { renderBraunOfflineSound, playBraunLive } = require("./braun-audio.js");
const { VictorianDeskLamp } = require("./desk-lamp.js");
const {
  LightingController,
  ReadingFocusTracker,
} = require("./light-controller.js");

const DEFAULT_SETTINGS = {
  printheadStyle: "standard-block",
  enabled: true,
  cursorPosition: 72,
  paper: "laid",
  filterStyle: "clean",
  filterStrength: 299,
  syncFilterWithLamp: false,
  lampOffFilterStrength: 152,
  machineStyle: "braun",
  braunDialBacklight: "cool",
  headMotionIntensity: 15,
  braunLedBreath: 20,
  braunLightSet: "auto",
  room: "braun-amber-orange",
  sound: true,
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
  paperBackdrop: "cyberpunk",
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
      age: 0.75,
    },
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

function machineLayout(width, height, readingMode = false) {
  const machineHeight = readingMode ? 0 : clamp(height * 0.3, 160, 300);
  const margins = width < 720 ? 40 : 2 * clamp(width * 0.04, 18, 64);
  const narrowest = Math.round(Math.max(160, Math.min(width - margins, 1240)));
  const margin = Math.round((width - narrowest) / 2);
  const reach = Math.min(margin * 0.45, 90);
  const platen = { left: margin - reach, right: margin + narrowest + reach };
  const sheetWidth = narrowest + 2 * reach;
  const sheetX = platen.left;
  const machineTop = height - machineHeight;
  const platenRadius = machineHeight * 0.12;
  const platenY = readingMode ? height : machineTop + machineHeight * 0.24;
  const bailY = readingMode ? height : machineTop + machineHeight * 0.08;
  return {
    width,
    height,
    machine: !readingMode,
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
      height: readingMode ? height : Math.max(80, Math.round(bailY - 16)),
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
    body: 140,
    bodyGain: 0.9,
    click: 2600,
    clickGain: 0.75,
    ring: 3300,
    ringGain: 0.16,
    level: 1,
  },
  portable: {
    body: 190,
    bodyGain: 0.5,
    click: 3600,
    clickGain: 0.9,
    ring: 4300,
    ringGain: 0.22,
    level: 0.9,
  },
  electric: {
    body: 105,
    bodyGain: 0.75,
    click: 1700,
    clickGain: 0.4,
    ring: 2500,
    ringGain: 0.06,
    level: 0.85,
  },
  whisper: {
    body: 160,
    bodyGain: 0.3,
    click: 3000,
    clickGain: 0.3,
    ring: 3700,
    ringGain: 0.04,
    level: 0.6,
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
  output.gain.value = voice.level;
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
    if (savedSettings && Number(savedSettings.cursorPosition) === 44) {
      this.settings.cursorPosition = DEFAULT_SETTINGS.cursorPosition;
    }
    this.stages = new Map();
    this.stageCache = new Map();
    this.lampButtons = new Map();
    this.deskLampMemory = null;
    this.modeToggleButtons = new Map();
    this.frames = new Set();
    this.alignmentScheduled = false;
    this.pendingCaretRecenter = false;
    this.currentLeaf = null;
    this.audio = new TypewriterAudio(() => this.settings);
    this.lighting = new LightingController(this);
    this.lighting.normalizeSettings();
    if (!document.getElementById("tn-physical-paper-feed-style")) {
      const feedStyle = document.createElement("style");
      feedStyle.id = "tn-physical-paper-feed-style";
      feedStyle.textContent = [
        ".tn-nocturne-active:not(.tn-reading-mode) .cm-sizer{padding-bottom:var(--tn-paper-feed-pad-bottom,0px)!important;}",
        ".tn-nocturne-active.tn-physical-feed:not(.tn-reading-mode) .cm-sizer{padding-top:var(--tn-paper-feed-pad-top,0px)!important;}",
        ".tn-backdrop-layer{position:absolute;pointer-events:none;display:none;}",
      ].join("");
      document.head.appendChild(feedStyle);
    }

    this.addRibbonIcon("type", "切换 Typewriter Prelude", () =>
      this.toggleMode(),
    );
    this.addCommand({
      id: "toggle-typewriter-nocturne",
      name: "切换打字机写作模式",
      callback: () => this.toggleMode(),
    });
    this.addCommand({
      id: "toggle-nocturne-lamp",
      name: "切换滑轨动态灯光",
      callback: () => this.toggleLamp(),
    });
    this.addCommand({
      id: "toggle-nocturne-sound",
      name: "切换机械打字音效",
      callback: () => this.toggleSound(),
    });
    this.addCommand({
      id: "nocturne-recenter-cursor",
      name: "将光标移回打字机位置",
      callback: () => this.scheduleCursorSync(true),
    });
    this.settingTab = new TypewriterSettingTab(this.app, this);
    this.addSettingTab(this.settingTab);

    this.status = this.addStatusBarItem();
    this.status.addClass("tn-status-clickable");
    this.status.setAttr("aria-label", "切换打字机写作模式");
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
          if (cm && cm.hasFocus) this.scheduleCursorSync(true);
        }
      },
      true,
    );
    this.registerDomEvent(
      document,
      "compositionstart",
      (e) => {
        if (this.isInsideActiveEditor(e)) this.isComposingText = true;
      },
      true,
    );
    this.registerDomEvent(
      document,
      "compositionend",
      (e) => {
        if (this.isInsideActiveEditor(e)) {
          this.isComposingText = false;
          this.activeStage()?.strike(0.45);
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
    document
      .querySelectorAll(".tn-view-active")
      .forEach((el) => el.classList.remove("tn-view-active"));
    for (const btn of this.lampButtons.values()) btn.remove();
    for (const btn of this.modeToggleButtons.values()) btn.remove();
    this.modeToggleButtons.clear();
    this.lampButtons.clear();
    this.audio.destroy();
    const feedStyleEl = document.getElementById("tn-physical-paper-feed-style");
    if (feedStyleEl) feedStyleEl.remove();
    document
      .querySelectorAll(".tn-nocturne-active")
      .forEach((el) => el.classList.remove("tn-nocturne-active"));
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

  updateStatus() {
    if (!this.status) return;
    this.status.setText(
      this.settings.enabled ? "✦ 打字机：开启" : "打字机：关闭",
    );
    this.status.toggleClass("is-active", this.settings.enabled);
  }

  async resetSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS);
    this.audio.stopTelegraph();
    await this.saveSettings();
    if (
      this.settingTab &&
      this.settingTab.containerEl &&
      this.settingTab.containerEl.isConnected
    ) {
      this.settingTab.display();
    }
    new Notice("Typewriter Prelude 已还原默认配置");
  }

  async toggleMode() {
    this.settings.enabled = !this.settings.enabled;
    if (!this.settings.enabled) this.audio.stopTelegraph();
    await this.saveSettings();
    new Notice(
      this.settings.enabled
        ? "Typewriter Prelude 已开启"
        : "Typewriter Prelude 已关闭",
    );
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
    s.room = firstRoom;

    if (wasLit && mode === "carriage") {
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
      new Notice(
        "已切换打字机：" + (next === "braun" ? "博朗电器" : "复古机械"),
      );
    }
  }

  async cycleMachineStyle() {
    const s = this.settings;
    const next =
      (s.machineStyle || "classic") === "braun" ? "classic" : "braun";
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
      if (s.voice !== "braun") this._lastClassicVoice = s.voice;
      s.voice = "braun";
    } else if (s.voice === "braun") {
      s.voice = this._lastClassicVoice || "whisper";
    }
  }

  getExistingSixPresets() {
    if (typeof ROOMS === "undefined" || !ROOMS) return [];
    return Object.entries(ROOMS)
      .slice(0, 6)
      .map(([id, cfg]) => ({
        id,
        name: (cfg && cfg.name) || id,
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
        title: "文字聚焦",
        svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l1 4H8z"/><path d="M8 8l-4 11h16L16 8" fill="currentColor" fill-opacity="0.16"/><line x1="12" y1="11" x2="12" y2="17"/></svg>',
      },
      {
        id: "desk-lamp",
        title: "复古台灯",
        svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11h14l-1.5-4h-11z"/><path d="M12 7V4h5v16"/><path d="M13 20h7"/></svg>',
      },
      {
        id: "moonlight",
        title: "窗格日影",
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
    sunIcon.title = "灯光亮度";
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
    range.setAttribute("aria-label", "灯光亮度");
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
            ? "复古台灯（当前拟真复古台灯已隐藏，点击恢复显示）"
            : "复古台灯（点击隐藏拟真复古台灯，保留灯光）"
          : "切换到复古台灯模式";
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
      window.addEventListener(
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
    await this.saveSettings();
    new Notice(
      this.settings.sound ? "机械打字音效已开启" : "机械打字音效已关闭",
    );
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
      btn = leaf.view.addAction("type", "切换打字机样式", () =>
        this.cycleMachineStyle(),
      );
      btn.addClass("tn-machine-style-action");
      applyTypewriterOutlineIcon(btn);
      this.modeToggleButtons.set(leaf, btn);
    } else if (!btn.querySelector("svg")) {
      applyTypewriterOutlineIcon(btn);
    }
    const show = !!this.settings.enabled && !isReading;
    const isBraun = (this.settings.machineStyle || "classic") === "braun";
    btn.style.display = show ? "" : "none";
    btn.toggleClass("is-active", show && isBraun);
    btn.setAttr(
      "aria-label",
      isBraun ? "切换为复古机械打字机" : "切换为博朗电器打字机",
    );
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
      btn.setAttr("aria-label", "开启灯光");
    }
    btn.style.display = this.settings.enabled ? "" : "none";
  }

  refreshViews() {
    const leaves = this.getMarkdownLeaves();
    const alive = new Set(leaves);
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
      if (pair[otherKey]) pair[otherKey].setActive(false);
      const source = isReading
        ? host.querySelector(".markdown-reading-view")
        : host.querySelector(".markdown-source-view");
      const editor = isReading
        ? source && source.querySelector(".markdown-preview-view")
        : source && source.querySelector(".cm-editor");
      if (!source || !editor) continue;
      let stage = pair[modeKey];
      if (
        !stage ||
        stage.destroyed ||
        stage.source !== source ||
        stage.editor !== editor
      ) {
        if (stage) stage.destroy();
        stage = new NocturneStage(this, leaf, source, editor, isReading);
        pair[modeKey] = stage;
      }
      stage.setActive(true);
      this.stages.set(leaf, stage);
      stage.update(this.settings);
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
    const stage = this.activeStage();
    if (!stage) return;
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
      }
    } else if (isImeTextKey && !modified) {
      this.audio.play("key", event.repeat, stage.pan(), char);
      stage.strike(1);
      const cm = this.getCM(this.getActiveView());
      try {
        const pos = cm.state.selection.main.head,
          rect = cm.coordsAtPos(pos),
          box = cm.dom.getBoundingClientRect();
        const line = cm.state.doc.lineAt(pos).number;
        if (
          rect &&
          (rect.left - box.left) / Math.max(1, box.width) > 0.93 &&
          this.lastMarginBellLine !== line
        ) {
          this.audio.play("bell", false, stage.pan());
          this.lastMarginBellLine = line;
        }
      } catch (_) {}
    }
    this.scheduleCursorSync(true);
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
    try {
      const sel = cm.state.selection.main;
      const pos = sel.head;
      const assoc = sel.assoc || 1;
      const initialCaret = cm.coordsAtPos(pos, assoc);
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
      const caret = cm.coordsAtPos(pos, assoc) || initialCaret;
      const x = (caret.left + caret.right) * 0.5 - editorRect.left;
      const caretBottom = caret.bottom - editorRect.top;
      stage.setCursor(x, caretBottom, Math.max(1, caret.bottom - caret.top));
    } catch (_) {
      /* Obsidian/CodeMirror may be between editor transactions. */
    }
  }
}

class NocturneStage {
  constructor(plugin, leaf, source, editor, isReading = false) {
    this.plugin = plugin;
    this.leaf = leaf;
    this.source = source;
    this.editor = editor;
    this.isReading = isReading;
    this.active = true;
    this.destroyed = false;
    this.backdropCanvas = document.createElement("canvas");
    this.backdropCanvas.className = "tn-backdrop-layer";
    this.paperCanvas = document.createElement("canvas");
    this.paperCanvas.className = "tn-paper-layer";
    this.lightCanvas = document.createElement("canvas");
    this.lightCanvas.className = "tn-light-layer";
    this.railCanvas = document.createElement("canvas");
    this.railCanvas.className = "tn-rail-layer";
    this.machineCanvas = document.createElement("canvas");
    this.machineCanvas.className = "tn-machine-layer";
    this.machineCanvas.style.visibility = "hidden";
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
    this.source.append(
      this.backdropCanvas,
      this.paperCanvas,
      this.lightCanvas,
      this.railCanvas,
      this.machineCanvas,
    );
    this.paperBackdrop = new PaperBackdropLayer(this.backdropCanvas);
    this.paperLight = PaperLight.create(this.paperCanvas, () => {
      if (!this.destroyed) this.renderLight();
    });
    this.glowLayer = new GlowLayer(this.lightCanvas);
    this.source.classList.add("tn-nocturne-active");
    this.source.classList.toggle("tn-reading-mode", this.isReading);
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
            if (!this.destroyed && this.active) this.renderLight();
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
        this.isInMachineInteractionZone &&
        this.isInMachineInteractionZone(e.clientX, e.clientY)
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
      this.resize();
    });
    this.resizeObserver.observe(this.editor);
    this._suppressInitialResize = true;
    requestAnimationFrame(() => {
      if (this.destroyed) return;
      this._suppressInitialResize = false;
      this.resize();
      this.update(plugin.settings);
    });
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
      !this.machineReady
    )
      return;
    if (
      this.plugin &&
      this.plugin.settings &&
      this.plugin.settings.reducedMotion
    ) {
      this.clearModeAnimTimers();
      this._modeTransitioning = false;
      this.restoreMachineCanvasHost();
      return;
    }

    const canvas = this.machineCanvas;
    const overlayHost = this._getExitOverlayHost();
    const overlayRect = this._exitOverlayRect;
    const dropDistance = this._resolveMachineDropDistance(canvas);
    const exitMs = 500;

    this.clearModeAnimTimers();
    this._modeTransitioning = true;

    // 关键修复：Obsidian 切入阅读视图时会先将 .markdown-source-view 设为 display:none
    // 将 machineCanvas 临时提升至常驻可见的 .view-content，确保 500ms 下撤完整渲染
    if (
      overlayHost &&
      overlayRect &&
      overlayRect.width > 10 &&
      overlayRect.height > 10
    ) {
      if (!this._exitSavedStyle) {
        this._exitSavedStyle = {
          position: canvas.style.position,
          left: canvas.style.left,
          top: canvas.style.top,
          right: canvas.style.right,
          bottom: canvas.style.bottom,
          width: canvas.style.width,
          height: canvas.style.height,
          zIndex: canvas.style.zIndex,
          pointerEvents: canvas.style.pointerEvents,
        };
      }
      if (canvas.parentElement !== overlayHost) {
        overlayHost.appendChild(canvas);
        this._machineCanvasReparented = true;
      }
      canvas.style.position = "absolute";
      canvas.style.left = `${overlayRect.left}px`;
      canvas.style.top = `${overlayRect.top}px`;
      canvas.style.right = "auto";
      canvas.style.bottom = "auto";
      canvas.style.width = `${overlayRect.width}px`;
      canvas.style.height = `${overlayRect.height}px`;
      canvas.style.zIndex = "25";
      canvas.style.pointerEvents = "none";
      canvas.style.visibility = "visible";
    }

    canvas.style.willChange = "transform";
    canvas.style.transition = "none";
    canvas.style.transform = "translate3d(0, 0, 0)";

    // DOM 迁移后立即补刷一帧 WebGL，避免默认 preserveDrawingBuffer:false 清空缓冲
    try {
      this.renderMachine();
    } catch (_) {}

    this._modeAnimRaf1 = requestAnimationFrame(() => {
      this._modeAnimRaf1 = 0;
      if (this.destroyed || this.machineCanvas !== canvas) return;
      try {
        this.renderMachine();
      } catch (_) {}
      void canvas.offsetHeight;
      this._modeAnimRaf2 = requestAnimationFrame(() => {
        this._modeAnimRaf2 = 0;
        if (this.destroyed || this.machineCanvas !== canvas) return;
        canvas.style.transition = `transform ${exitMs}ms cubic-bezier(0.22, 0.61, 0.36, 1)`;
        canvas.style.transform = `translate3d(0, ${dropDistance}px, 0)`;
      });
    });

    this._modeExitTimer = setTimeout(() => {
      this._modeExitTimer = null;
      this._modeTransitioning = false;
      if (this.destroyed || this.active || this.machineCanvas !== canvas)
        return;
      this.restoreMachineCanvasHost();
    }, exitMs + 60);
  }

  animateMachineEnter() {
    if (this.destroyed || this.isReading || !this.machineCanvas) return;
    this.clearModeAnimTimers();
    this.restoreMachineCanvasHost();
    if (
      this.plugin &&
      this.plugin.settings &&
      this.plugin.settings.reducedMotion
    )
      return;
    const canvas = this.machineCanvas;
    const dropDistance = this._resolveMachineDropDistance(canvas);
    const enterMs = 500;
    this._modeTransitioning = true;
    canvas.style.willChange = "transform";
    canvas.style.transition = "none";
    canvas.style.transform = `translate3d(0, ${dropDistance}px, 0)`;
    this._modeAnimRaf1 = requestAnimationFrame(() => {
      this._modeAnimRaf1 = 0;
      if (this.destroyed || !this.active || this.machineCanvas !== canvas)
        return;
      void canvas.offsetHeight;
      canvas.style.transition = `transform ${enterMs}ms cubic-bezier(0.18, 0.9, 0.28, 1)`;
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
      if (wasActive && this._hasMountedOnce && !this.isReading) {
        this.animateMachineExit();
      } else {
        this.clearModeAnimTimers();
        this._modeTransitioning = false;
        this.restoreMachineCanvasHost();
      }
    } else {
      if (this._machineCanvasReparented) this.restoreMachineCanvasHost();
      if (!wasActive && this._hasMountedOnce && !this.isReading) {
        this.animateMachineEnter();
      }
    }
    this._hasMountedOnce = true;
  }

  update(settings) {
    if (this.destroyed) return;
    this.source.classList.toggle("tn-mode-off", !settings.enabled);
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
    this.source.classList.toggle(
      "tn-paper-dark",
      "tn-physical-feed",
      paper.dark,
    );
    this.source.dataset.paper = settings.paper;
    this.source.dataset.room = settings.room;
    setPaperFilterStyle(this.source, settings.filterStyle);
    this.resize();
    this.syncDustAnimation();
  }

  resize() {
    if (this.destroyed || !this.active) return;
    const rect = this.editor.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const sourceRect = this.source.getBoundingClientRect();
    const offsetX = rect.left - sourceRect.left;
    const offsetY = rect.top - sourceRect.top;
    const dpr = window.devicePixelRatio || 1;
    const ratio = Math.min(2, dpr);
    const w = Math.max(1, Math.floor(rect.width * ratio));
    const h = Math.max(1, Math.floor(rect.height * ratio));
    this.renderRatio = ratio;
    for (const canvas of [
      this.paperCanvas,
      this.lightCanvas,
      this.railCanvas,
    ]) {
      if (canvas !== this.paperCanvas || !this.paperLight) {
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
      }
      canvas.style.left = `${offsetX}px`;
      canvas.style.top = `${offsetY}px`;
      canvas.style.right = "auto";
      canvas.style.bottom = "auto";
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    }
    this.machineCanvas.style.left = `${offsetX}px`;
    this.machineCanvas.style.top = `${offsetY}px`;
    this.machineCanvas.style.right = "auto";
    this.machineCanvas.style.bottom = "auto";
    this.machineCanvas.style.width = `${rect.width}px`;
    this.machineCanvas.style.height = `${rect.height}px`;
    this._cacheExitOverlayRect(rect);
    this.machineLayout = machineLayout(rect.width, rect.height, this.isReading);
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
    if (this.backdropCanvas && this.paperBackdrop) {
      this.backdropCanvas.style.left = offsetX + "px";
      this.backdropCanvas.style.top = offsetY + "px";
      this.backdropCanvas.style.right = "auto";
      this.backdropCanvas.style.bottom = "auto";
      this.backdropCanvas.style.width = rect.width + "px";
      this.backdropCanvas.style.height = rect.height + "px";
      try {
        const pz = getComputedStyle(this.paperCanvas).zIndex;
        if (pz && pz !== "auto") this.backdropCanvas.style.zIndex = pz;
      } catch (_) {}
      this.paperBackdrop.resize(rect.width, rect.height, ratio);
    }
    this.glowLayer.resize(rect.width, rect.height, ratio);
    this.configureMachine();
    if (this.deskLamp) this.deskLamp.resize();
    if (this.focusTracker)
      this.focusTracker.updateBounds(
        this.editor,
        rect,
        this.machineLayout.sheet,
      );
    this.renderPaperSurface();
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
      !this.machineLayout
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

  configureMachine() {
    if (this.isReading || !this.plugin.settings.enabled || !this.machineLayout)
      return;
    const desiredStyle = this.plugin.settings.machineStyle || "classic";
    const settings = this.plugin.settings;
    const paper = PAPERS[settings.paper] || PAPERS.onionskin;
    const cm = this.plugin.getCM(this.leaf.view);
    const rect = this.editor.getBoundingClientRect();
    let cellWidth = 9;
    let gridLeft = this.machineLayout.margin;
    let gridRight =
      this.machineLayout.sheet.x + this.machineLayout.sheet.width - 12;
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
          const innerL = cRect.left + padL - rect.left;
          const innerR = cRect.right - padR - rect.left;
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
      this.machineLayout.sheet.x + 8,
      this.machineLayout.sheet.x +
        this.machineLayout.sheet.width -
        cellWidth * 2,
    );
    gridRight = clamp(
      gridRight,
      gridLeft + cellWidth * 2,
      this.machineLayout.sheet.x + this.machineLayout.sheet.width - 8,
    );
    const columns = Math.max(1, Math.floor((gridRight - gridLeft) / cellWidth));
    this.machineGrid = { left: gridLeft, right: gridRight };
    let serif = "serif";
    try {
      serif = getComputedStyle(this.editor).fontFamily || serif;
    } catch (_) {
      /* The browser may not have computed editor styles yet. */
    }
    const isBraun = desiredStyle === "braun";
    const spec = {
      layout: this.machineLayout,
      pixelRatio: this.renderRatio || 1,
      quality: "high",
      grid: { left: gridLeft, right: gridRight, cols: columns, cellWidth },
      theme: {
        room: isBraun ? "#1a1c20" : "#0b0907",
        light: "#ffd29a",
        source: "carriage",
        trim: isBraun ? "#d5d9de" : "#c9a35c",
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

  ensureMachineRenderer() {
    if (
      this.isReading ||
      this.machineAttempted ||
      !this.plugin.settings.enabled
    )
      return;
    this.machineAttempted = true;
    const style = this.plugin.settings.machineStyle || "classic";
    this.machineStyleKey = style;
    const factory =
      style === "braun" && typeof createBraunMachine === "function"
        ? createBraunMachine
        : createMachine;
    try {
      this.machineRenderer = factory(this.machineCanvas, () => {
        if (this.destroyed) return;
        this.machineReady = true;
        this.renderRail();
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
      width,
      height,
      spec.pixelRatio,
      paper.surface,
      rect,
    ]);
    if (key === this.paperSurfaceKey) return;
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
      settings.physicalPaperFeed !== false;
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
    const grid = this.machineGrid || {
      left: this.machineLayout.platen.left,
      right: this.machineLayout.platen.right,
    };
    let textLeft = grid.left;
    let textRight = grid.right;
    const cm = this.plugin.getCM(this.leaf.view);
    if (cm && cm.contentDOM) {
      try {
        const eRect = this.editor.getBoundingClientRect();
        const cRect = cm.contentDOM.getBoundingClientRect();
        const cStyle = getComputedStyle(cm.contentDOM);
        const innerL =
          cRect.left + (parseFloat(cStyle.paddingLeft) || 0) - eRect.left;
        const innerR =
          cRect.right - (parseFloat(cStyle.paddingRight) || 0) - eRect.left;
        if (innerR - innerL > 40) {
          textLeft = innerL;
          textRight = innerR;
        }
      } catch (_) {}
    }
    const headX = clamp(this.cursorX(), textLeft, textRight);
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
      dialBacklight: settings.braunDialBacklight || "amber",
      activeRoom: settings.room,
      activeKeySlot: this.resolveRoomForMachine().activeList.indexOf(
        settings.room,
      ),
      roomColor: room.room,
      lightColor: room.lamp,
      trimColor: room.trim,
      lightSource: source,
      leverKick: this.leverKick || 0,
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
      !this.machineReady ||
      !this.machineRenderer ||
      typeof this.machineRenderer.hitTest !== "function" ||
      !this.machineLayout
    )
      return null;
    const rect = this.machineCanvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (
      x < 0 ||
      x > rect.width ||
      y < this.machineLayout.machineTop ||
      y > rect.height
    )
      return null;
    return this.machineRenderer.hitTest(x, y);
  }

  isInMachineInteractionZone(clientX, clientY) {
    if (this.isReading || !this.plugin.settings.enabled || !this.machineLayout)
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
    if (!this.isInMachineInteractionZone(e.clientX, e.clientY)) {
      if (this.machineHovering) {
        this.source.style.cursor = "";
        this.machineHovering = false;
      }
      return;
    }
    const hit = this.hitTestMachine(e.clientX, e.clientY);
    this.source.style.cursor = hit ? "pointer" : "default";
    this.machineHovering = true;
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
          "灯光切换：" + (ROOMS[s.room]?.name || s.room) + "（已开启）",
        );
      } else if (curIdx < list.length - 1) {
        s.room = list[curIdx + 1];
        new Notice("灯光切换：" + (ROOMS[s.room]?.name || s.room));
      } else {
        s.lighting = false;
        new Notice("打字机灯光：已关闭");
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
    } else if (hit === "dial-backlight") {
      const order = ["amber", "cool", "off"];
      const cur = order.includes(s.braunDialBacklight)
        ? s.braunDialBacklight
        : "amber";
      const next = order[(order.indexOf(cur) + 1) % order.length];
      s.braunDialBacklight = next;
      const labels = { amber: "暖琥珀", cool: "冷白", off: "关闭" };
      new Notice("刻度背光：" + labels[next]);
      for (const st of this.plugin.stages.values()) st.renderRail();
      this.plugin.saveData(s);
    } else if (hit.startsWith("braun-key:")) {
      const slot = Number(hit.slice(10));
      const targetRoom = this.resolveRoomForMachine().activeList[slot];
      if (targetRoom && ROOMS[targetRoom]) {
        if (s.room === targetRoom && s.lighting) {
          s.lighting = false;
          new Notice("打字机灯光：已关闭");
        } else {
          s.room = targetRoom;
          s.lighting = true;
          new Notice("打字机灯光：" + ROOMS[targetRoom].name + "（已开启）");
        }
        this.plugin.saveSettings();
      }
    } else if (hit.startsWith("room:")) {
      const roomKey = hit.slice(5);
      if (ROOMS[roomKey] && s.room !== roomKey) {
        s.room = roomKey;
        this.plugin.saveSettings();
        new Notice("灯光主题：" + ROOMS[roomKey].name);
      }
    }
  }

  renderRail() {
    const ctx = this.railCanvas.getContext("2d");
    if (!ctx) return;
    const width = this.machineLayout
      ? this.machineLayout.width
      : this.editor.clientWidth;
    const height = this.machineLayout
      ? this.machineLayout.height
      : this.editor.clientHeight;
    const ratio = this.renderRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.railCanvas.width, this.railCanvas.height);
    if (
      this.isReading ||
      !this.plugin.settings.enabled ||
      width < 80 ||
      height < 40
    ) {
      this.machineCanvas.style.visibility = "hidden";
      return;
    }
    if (this.machineRenderer && this.machineReady) {
      const rendered = this.renderMachine();
      this.machineCanvas.style.visibility = rendered ? "visible" : "hidden";
      if (rendered) return;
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
    const carriageX = clamp(this.cursorX(), left + 34, right - 34);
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
    this.clearModeAnimTimers();
    this.restoreMachineCanvasHost();
    if (this.source) {
      this.source.style.transition = "";
      this.source.style.opacity = "";
    }
    if (this.pendingMachine) {
      try {
        this.pendingMachine.renderer && this.pendingMachine.renderer.dispose();
      } catch (_) {}
      if (this.pendingMachine.canvas) this.pendingMachine.canvas.remove();
      this.pendingMachine = null;
    }
    if (this.machineRenderer) this.machineRenderer.dispose();
    if (this.paperBackdrop) {
      this.paperBackdrop.destroy();
      this.paperBackdrop = null;
    }
    if (this.paperLight) this.paperLight.dispose();
    for (const el of [
      this.backdropCanvas,
      this.paperCanvas,
      this.lightCanvas,
      this.railCanvas,
      this.machineCanvas,
    ])
      el.remove();
    this.source.classList.remove(
      "tn-nocturne-active",
      "tn-reading-mode",
      "tn-mode-off",
      "tn-paper-dark",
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

class TypewriterAudio {
  constructor(getSettings) {
    this.getSettings = getSettings;
    this.ctx = null;
    this.master = null;
    this.rand = random(Date.now());
    this.buffers = new Map();
    this.preparing = new Map();
    this.offlineWarningShown = false;
    this.telegraphNextAt = 0;
    this.telegraphBus = null;
    this.telegraphNodes = new Set();
    this.telegraphQueue = [];
    this.telegraphTimer = null;
  }
  unlock() {
    if (!this.getSettings().sound) return;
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
        const wet = this.ctx.createGain();
        wet.gain.value = 0.16;
        this.master.connect(con).connect(wet).connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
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
    if (voiceName === "telegraph") return Promise.resolve();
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
      Object.keys(SOUND_DURATIONS).map(async (kind) => {
        const variants = [];
        for (let i = 0; i < 4; i++)
          variants.push(
            voiceName === "braun"
              ? await renderBraunOfflineSound(
                  kind,
                  i * 7919 + kind.length,
                  SOUND_DURATIONS[kind],
                )
              : await renderOfflineSound(
                  kind,
                  SOUND_VOICES[voiceName] || SOUND_VOICES.standard,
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
    const b = this.ctx.createBuffer(
        1,
        Math.ceil(seconds * this.ctx.sampleRate),
        this.ctx.sampleRate,
      ),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = this.rand() * 2 - 1;
    return b;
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
    src.connect(f).connect(g).connect(this.output(dest));
    if (track) {
      track.add(src);
      src.onended = () => track.delete(src);
    }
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
    o.connect(g).connect(this.output());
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
    o.connect(g).connect(this.output());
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
    osc.onended = () => this.telegraphNodes.delete(osc);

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
    const pattern = MORSE[String(char || "").toUpperCase()];
    const wpm = clamp(Number(s.telegraphWpm) || 26, 12, 40);
    const unit = 1.2 / wpm;
    const now = this.ctx.currentTime;
    const start = Math.max(now + 0.01, this.telegraphNextAt || 0);

    this.pan = clamp(pan, -1, 1);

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

      osc.connect(gain).connect(this.output());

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
  play(kind, repeat = false, pan = 0, char = "") {
    const s = this.getSettings();
    if (!s.enabled || !s.sound || s.volume <= 0) return;
    this.unlock();
    if (!this.ctx || !this.master) return;
    this.pan = clamp(pan, -1, 1);
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.volume / 100, now, 0.035);
    if (s.voice === "telegraph") {
      if (kind === "key") {
        this.telegraphCharacter(char, repeat, this.pan);
      } else {
        this.telegraphSpecial(kind, repeat, this.pan);
      }
      return;
    }
    void this.prepare(s.voice);
    const variants = this.buffers.get(`${s.voice}:${kind}`);
    if (variants && variants.length) {
      const source = this.ctx.createBufferSource();
      source.buffer = variants[Math.floor(this.rand() * variants.length)];
      source.playbackRate.value = 1 + (this.rand() - 0.5) * 0.09;
      const level = this.ctx.createGain();
      level.gain.value =
        SOUND_LOUDNESS[kind] *
        (1 + (this.rand() - 0.5) * 0.35) *
        (repeat ? 0.55 : 1);
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = this.pan;
      source.connect(level).connect(panner).connect(this.master);
      source.start();
      return;
    }
    if (s.voice === "braun") {
      playBraunLive(this.ctx, this.master, this.pan, kind, repeat, this.rand);
      return;
    }
    const v =
      s.voice === "portable"
        ? {
            body: 185,
            bodyGain: 0.48,
            click: 3400,
            clickGain: 0.72,
            ring: 4200,
            ringGain: 0.13,
          }
        : s.voice === "electric"
          ? {
              body: 112,
              bodyGain: 0.66,
              click: 1850,
              clickGain: 0.38,
              ring: 2550,
              ringGain: 0.045,
            }
          : s.voice === "whisper"
            ? {
                body: 155,
                bodyGain: 0.28,
                click: 2850,
                clickGain: 0.26,
                ring: 3600,
                ringGain: 0.03,
              }
            : {
                body: 138,
                bodyGain: 0.72,
                click: 2450,
                clickGain: 0.56,
                ring: 3150,
                ringGain: 0.095,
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
    this.stopTelegraph();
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
  }
}

class TypewriterSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const c = this.containerEl;
    c.empty();
    {
      const h = c.createDiv({
        cls: "setting-item tn-title-card",
        attr: {
          style:
            "display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px 24px;margin:0 0 14px;gap:8px;",
        },
      });
      h.createEl("h2", {
        text: "Typewriter Prelude",
        attr: {
          style:
            "margin:0;font-size:1.7em;letter-spacing:0.04em;line-height:1.25;",
        },
      });
      h.createDiv({
        text: "“我在灯下写字，光在纸上呼吸。”",
        attr: { style: "font-size:1.05em;letter-spacing:0.06em;opacity:0.85;" },
      });
    }
    const p = this.plugin,
      s = p.settings,
      save = () => p.saveSettings();
    new Setting(c)
      .setName("启用打字机环境")
      .setDesc("开启纸张背景、光标下方的机械滑轨和动态灯光。")
      .addToggle((t) =>
        t.setValue(s.enabled).onChange(async (v) => {
          s.enabled = v;
          if (!v) p.audio.stopTelegraph();
          await save();
        }),
      );
    new Setting(c)
      .setName("纸张材质")
      .setDesc(
        "羊皮纸为默认暖色纸面；其他材质保留各自的颗粒、纤维、条纹与织纹。",
      )
      .addDropdown((d) => {
        for (const [k, v] of Object.entries(PAPERS)) d.addOption(k, v.name);
        d.setValue(s.paper).onChange(async (v) => {
          s.paper = v;
          await save();
        });
      });
    new Setting(c)
      .setName("纸面滤镜")
      .setDesc(
        "纯净保留中性暖纸色；北海道蓝调为纸面加入冷蓝暮色。滤镜只作用于纸面，不压暗打字机模型。",
      )
      .addDropdown((d) =>
        d
          .addOption("clean", "纯净滤镜")
          .addOption("hokkaido-blue-hour", "北海道蓝调")
          .setValue(s.filterStyle)
          .onChange(async (v) => {
            s.filterStyle = v;
            p.applyPaperFilter();
            await p.saveData(s);
          }),
      );
    new Setting(c)
      .setName("滤镜强度")
      .setDesc(
        "调整开灯模式（及同步开启时）所选纸面滤镜的明暗与色调幅度，可边拖动边预览。",
      )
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
      if (lampOffFilterSlider)
        lampOffFilterSlider.setDisabled(s.syncFilterWithLamp);
      if (lampOffFilterSetting)
        lampOffFilterSetting.settingEl.style.opacity = s.syncFilterWithLamp
          ? "0.5"
          : "";
    };

    new Setting(c)
      .setName("开关灯同步滤镜")
      .setDesc(
        "开启后，关灯模式沿用上方“滤镜强度”；关闭后，关灯模式的阴影滤镜由下方滑动条独立调控。",
      )
      .addToggle((t) =>
        t.setValue(s.syncFilterWithLamp).onChange(async (v) => {
          s.syncFilterWithLamp = v;
          syncLampOffControl();
          p.applyPaperFilter();
          await p.saveData(s);
        }),
      );

    lampOffFilterSetting = new Setting(c)
      .setName("关灯阴影滤镜强度")
      .setDesc(
        "仅在关闭“开关灯同步滤镜”时生效，独立调节关灯模式下的纸面阴影与滤镜幅度。",
      )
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
    new Setting(c)
      .setName("打字机样式")
      .setDesc("切换底部 3D 打字机模型造型与材质风格。")
      .addDropdown((d) =>
        d
          .addOption("classic", "复古机械")
          .addOption("braun", "博朗电器")
          .setValue(s.machineStyle || "classic")
          .onChange(async (v) => {
            await p.applyMachineStyleChange(v, { showNotice: false });
          }),
      );
    new Setting(c)
      .setName("打字针头零件")
      .setDesc("切换博朗打字机的 3D 击打针头零件，支持实时热插拔更换。")
      .addDropdown((d) =>
        d
          .addOption("precision-needle", "精密撞针")
          .addOption("standard-block", "标准仪器")
          .setValue(s.printheadStyle || "standard-block")
          .onChange(async (v) => {
            s.printheadStyle = v;
            await save();
            for (const st of p.stages.values()) st.renderRail();
          }),
      );
    new Setting(c)
      .setName("配套灯效组")
      .setDesc(
        "选择三色按键与灯光效果配套的灯效组（自动模式：原版默认经典灯组，博朗默认博朗灯组）。",
      )
      .addDropdown((d) =>
        d
          .addOption("auto", "自动跟随机型")
          .addOption("braun", "博朗工业灯组")
          .addOption("classic", "经典复古灯组")
          .setValue(s.braunLightSet || "auto")
          .onChange(async (v) => {
            s.braunLightSet = v;
            const useBraun =
              v === "braun" ||
              (v === "auto" && (s.machineStyle || "classic") === "braun");
            const b = ["braun-cobalt", "braun-mercury", "braun-amber-orange"],
              cl = ["paper-and-ink", "midnight-study", "moonlit-poetry"];
            if (useBraun && !b.includes(s.room)) s.room = b[2];
            else if (!useBraun && !cl.includes(s.room)) s.room = cl[0];
            await save();
            this.display();
          }),
      );
    new Setting(c)
      .setName("灯光效果")
      .setDesc("决定纸面光色和金属滑轨色调，与灯泡弹窗实时同步。")
      .addDropdown((d) => {
        this.roomDropdown = d;
        for (const [k, v] of Object.entries(ROOMS)) d.addOption(k, v.name);
        d.setValue(s.room).onChange(async (v) => {
          await p.lighting.setRoom(v);
        });
      });
    new Setting(c)
      .setName("光标固定高度")
      .setDesc("调节光标高度；默认贴近纸面打字线，且不会进入机器遮挡区。")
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
    new Setting(c)
      .setName("物理出纸模式")
      .setDesc(
        "编辑视图下模拟打字机从滚筒向上出纸，纸张顶边与纸面纹理随滚动同步上移，并自动补齐底部防遮挡留白。",
      )
      .addToggle((t) =>
        t.setValue(s.physicalPaperFeed !== false).onChange(async (v) => {
          s.physicalPaperFeed = v;
          await save();
        }),
      );
    new Setting(c)
      .setName("顶部留白背景")
      .setDesc(
        "物理出纸模式下，纸张顶边上方露出的动态场景背景（纸张上升时自然遮挡，满屏自动休眠）。",
      )
      .addDropdown((d) =>
        d
          .addOption("aquarium", "夜晚的潜水艇")
          .addOption("cyberpunk", "赛博朋克 2077")
          .addOption("none", "关闭（纯色留白）")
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
    new Setting(c)
      .setName("复古台灯与纸面光照")
      .setDesc("开启随光标或鼠标移动的聚光束、纸面渐晕及滑轨局部高光。")
      .addToggle((t) => {
        this.lightingToggle = t;
        t.setValue(s.lighting).onChange(async (v) => {
          await p.lighting.setLighting(v);
        });
      });
    new Setting(c)
      .setName("灯光模式")
      .setDesc(
        "编辑与阅读视图统一调控（阅读视图下文字聚焦自动绑定鼠标指针），与灯泡弹窗实时同步。",
      )
      .addDropdown((d) => {
        this.lightSourceDropdown = d;
        d.addOption("carriage", "文字聚焦")
          .addOption("desk-lamp", "复古台灯")
          .addOption("moonlight", "窗格日影")
          .setValue(p.lighting.getLightSource())
          .onChange(async (v) => {
            await p.lighting.setLightSource(v);
          });
      });
    new Setting(c)
      .setName("灯光亮度")
      .setDesc(
        "全局统一调控编辑与阅读视图下所有灯光模式的亮度，与灯泡弹窗实时同步。",
      )
      .addSlider((sl) => {
        this.lightIntensitySlider = sl;
        sl.setLimits(10, 100, 1)
          .setValue(p.lighting ? p.lighting.getIntensity() : s.lightIntensity)
          .setDynamicTooltip()
          .onChange(async (v) => {
            await p.lighting.setIntensity(v);
          });
      });
    new Setting(c)
      .setName("浮尘粒子")
      .setDesc("在光束中显示轻微漂浮的尘埃。")
      .addToggle((t) =>
        t.setValue(s.dust).onChange(async (v) => {
          s.dust = v;
          await save();
        }),
      );
    new Setting(c)
      .setName("机械打字音效")
      .setDesc("离线合成键杆敲击、滚筒回车、擒纵机构、边铃和灯光开关声。")
      .addToggle((t) =>
        t.setValue(s.sound).onChange(async (v) => {
          s.sound = v;
          if (v) p.audio.unlock();
          else p.audio.stopTelegraph();
          await save();
        }),
      );
    new Setting(c).setName("音量").addSlider((sl) =>
      sl
        .setLimits(0, 100, 1)
        .setValue(s.volume)
        .setDynamicTooltip()
        .onChange(async (v) => {
          s.volume = v;
          await save();
        }),
    );
    new Setting(c).setName("打字机音色").addDropdown((d) =>
      d
        .addOption("standard", "标准机械")
        .addOption("whisper", "柔和机械")
        .addOption("braun", "博朗机器")
        .addOption("telegraph", "电报机")
        .addOption("portable", "便携式打字机")
        .addOption("electric", "电动打字机")
        .setValue(s.voice)
        .onChange(async (v) => {
          s.voice = v;
          if (v !== "telegraph") p.audio.stopTelegraph();
          await save();
        }),
    );
    new Setting(c)
      .setName("电报码速（WPM）")
      .setDesc("仅在“打字机音色”选择“电报机”时生效（12–40 WPM）。")
      .addSlider((sl) =>
        sl
          .setLimits(12, 40, 1)
          .setValue(s.telegraphWpm)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.telegraphWpm = v;
            await save();
          }),
      );
    new Setting(c)
      .setName("连续输入打断电报音")
      .setDesc(
        "开启后，按下新按键会立即中止尚未播完的莫尔斯电码并播报当前按键；关闭则按顺序严格排队播放。",
      )
      .addToggle((t) =>
        t.setValue(s.telegraphInterrupt).onChange(async (v) => {
          s.telegraphInterrupt = v;
          if (v) p.audio.stopTelegraph();
          await save();
        }),
      );
    new Setting(c)
      .setName("打字针动画强度")
      .setDesc(
        "调节打字时字架的晃动与敲击回弹幅度（0 为完全平稳无晃动，100 为原始最大幅度）。",
      )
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
    new Setting(c)
      .setName("指示灯呼吸频率")
      .setDesc(
        "调节博朗机身指示灯的呼吸节奏（0 为常亮不呼吸，数值越大呼吸越快）。",
      )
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
    new Setting(c)
      .setName("减少动画")
      .setDesc("关闭滑块脉冲和浮尘动画，保留静态滑轨与声音。")
      .addToggle((t) =>
        t.setValue(s.reducedMotion).onChange(async (v) => {
          s.reducedMotion = v;
          await save();
        }),
      );
    new Setting(c)
      .setName("还原默认配置")
      .setDesc("将纸张、滤镜、灯光、音效与光标高度等全部设置恢复为初始默认值。")
      .addButton((b) =>
        b
          .setButtonText("一键还原")
          .setWarning()
          .onClick(async () => {
            await p.resetSettings();
          }),
      );
    c.createEl("h3", { text: "交互命令" });
    const ul = c.createEl("ul");
    [
      "切换打字机写作模式",
      "切换滑轨动态灯光",
      "切换机械打字音效",
      "将光标移回打字机位置",
    ].forEach((x) => ul.createEl("li", { text: x }));
    c.createEl("p", {
      text: "可以在 Obsidian → 设置 → 快捷键中为上述命令分配快捷键。",
      cls: "tn-settings-footnote",
    });
  }
}

module.exports = TypewriterNocturnePlugin;
