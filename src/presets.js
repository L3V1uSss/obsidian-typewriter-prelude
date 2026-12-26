/* tn-patch:default-settings-data2-and-cleanup-v1 */
/* tn-patch:i18n-eink-concise-v1 */
/* tn-patch:letterpress-ink-toggle-v2 */
/* tn-patch:coastal-town-woodcut-v1 */
/* tn-patch:pentiment-manuscript-v1 */
/* tn-patch:starry-night-backdrop-v1 */
/* tn-patch:clean-rei-and-elden-webgl-v1 */
/* tn-patch:background-shader-and-rei-v1 */
/* tn-patch:elden-ring-backdrop-v1 */
/* tn-patch:lamp-off-paper-style-v1 */
/* tn-patch:native-viewport-and-wake-head-v1 */
/* tn-patch:kpw2026-display-modes-v1 */
/* tn-patch:eyecare-hd-lighting-v1 */
/* tn-patch:lamp-persist-only-v1 */
/* tn-patch:desk-lamp-free-base-and-finishes-v1 */
/* tn-patch:remove-ios-preset-and-fix-standby-wake-v1 */
/* tn-patch:page-turn-ios-preset-v1 */
/* tn-patch:apple-fluid-page-turn-v1 */
/* tn-patch:pure-edit-mode-v1 */
/* tn-patch:typing-feel-and-smooth-ime-v1 */
/* tn-patch:stage3-render-coalesce-and-state-v1 */
/* tn-patch:stage2-modularize-and-css-v1 */
"use strict";

const { normalizeLang } = require("./i18n.js");

const DEFAULT_SETTINGS = {
  printheadStyle: "standard-block",
  enabled: true,
  displayMode: "paper",
  lastActiveDisplayMode: "paper",
  kindleDarkMode: false,
  kindleLightBrightness: 9,
  kindleDarkBrightness: 10,
  kindleWarmth: 24,
  pureEditMode: false,
  /* tn-patch:ui-language-dropdown-v1 */
  uiLanguage: "zh",
  cursorPosition: 72,
  paper: "laid",
  filterStyle: "clean",
  filterStrength: 500,
  lampOffPaperStyle: "enhanced",
  lampOffPaperBrightness: 90,
  letterpressInk: false,
  boldInkOverride: true,
  boldInkColor: "victorian-red",
  machineStyle: "hermes",
  renderMachine: true,
  headMotionIntensity: 15,
  braunLedBreath: 20,
  braunLightSet: "auto",
  room: "paper-and-ink",
  sound: true,
  marginBell: true,
  pageTurnSound: false,
  volume: 30,
  voice: "hermes",
  telegraphWpm: 26,
  telegraphInterrupt: false,
  lighting: true,
  lightSource: "desk-lamp",
  readingLightSource: "desk-lamp",
  lightIntensity: 80,
  lightQuality: "eyecare-hd",
  dust: false,
  typingFeel: "silky",
  pageTurnAnimation: true,
  reducedMotion: false,
  realisticDeskLamp: true,
  deskLampFinish: "auto",
  deskLampMemory: {
    rev: 5702,
    baseU: 0.28134,
    joints: {
      p1: { u: 0.55522, v: 0.01534 },
      p2: { u: 0.3123, v: 0.01534 },
      p3: { u: 0.53539, v: 0.01537 },
    },
    manualAngleDeg: 0.59,
  },
  physicalPaperFeed: true,
  deferEditWakeUntilClick: true,
  /* tn-patch:bg-toggle-moonlight-cleanup-v1 */
  renderBackground: false,
  paperBackdrop: "pentiment",
  theaterCurtain: "emerald",
  /* tn-patch:ink-vault-store-hydrate-fix-v1 */
};

const LEGACY_SETTING_KEYS = [
  "syncFilterWithLamp",
  "lampOffFilterStrength",
  "pageTurnStyle",
  "paperSet",
  "einkDarkMode",
  "einkLightBrightness",
  "einkDarkBrightness",
  "einkWarmth",
  "braunDialBacklight",
  "blockCursor",
];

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

const CLASSIC_ROOMS = ["paper-and-ink", "midnight-study", "moonlit-poetry"];
const BRAUN_ROOMS = ["braun-cobalt", "braun-mercury", "braun-amber-orange"];
const ALL_ROOMS = [...CLASSIC_ROOMS, ...BRAUN_ROOMS];

function resolveRoomGroup(settings, styleOverride = null) {
  const s = settings || {};
  const style = styleOverride || s.machineStyle || "classic";
  const isBraun = style === "braun";
  const setMode = s.braunLightSet || "auto";
  const useBraunSet = setMode === "braun" || (setMode === "auto" && isBraun);
  return {
    useBraunSet,
    braunRooms: BRAUN_ROOMS,
    classicRooms: CLASSIC_ROOMS,
    activeList: useBraunSet ? BRAUN_ROOMS : CLASSIC_ROOMS,
  };
}

const VALID_DESK_LAMP_FINISHES = new Set([
  "auto",
  "matte-black",
  "braun-white",
  "hermes-seafoam",
  "brass",
]);

function resolveDeskLampFinish(settings, styleOverride = null) {
  const s = settings || {};
  const pref = VALID_DESK_LAMP_FINISHES.has(s.deskLampFinish)
    ? s.deskLampFinish
    : "auto";
  if (pref !== "auto") return pref;
  const style = styleOverride || s.machineStyle || "classic";
  if (style === "braun") return "braun-white";
  if (style === "hermes") return "hermes-seafoam";
  return "matte-black";
}

const VALID_DISPLAY_MODES = new Set(["native", "paper", "kindle"]);

const KINDLE_PAPERS = {
  light: {
    id: "kindle-light",
    name: "墨水屏",
    color: "#f7f8f3",
    ink: "#14171a",
    accent: "#48544d",
    dark: false,
    surface: {
      crinkle: 0.03,
      felt: 0,
      laid: 0,
      linen: 0,
      mottle: 0,
      age: 0,
      eink: 1,
    },
  },
  dark: {
    id: "kindle-dark",
    name: "墨水屏（深色）",
    color: "#181b1e",
    ink: "#f2f4f0",
    accent: "#9ab0a3",
    dark: true,
    surface: {
      crinkle: 0.03,
      felt: 0,
      laid: 0,
      linen: 0,
      mottle: 0,
      age: 0,
      eink: 1,
    },
  },
};

function resolveActivePaper(settings) {
  const s = settings || {};
  if (s.displayMode === "kindle") {
    return s.kindleDarkMode ? KINDLE_PAPERS.dark : KINDLE_PAPERS.light;
  }
  return PAPERS[s.paper] || PAPERS.parchment;
}

function resolveActiveRoom(settings) {
  const s = settings || {};
  const base = ROOMS[s.room] || ROOMS["paper-and-ink"];
  if (s.displayMode === "kindle") {
    return Object.assign({}, base, {
      room: s.kindleDarkMode ? "#111315" : "#1c1f22",
    });
  }
  return base;
}

function computeKindleFrontlight(settings) {
  const s = settings || {};
  const isDark = !!s.kindleDarkMode;
  const isLit = !!s.lighting;
  const rawLevel = isDark ? s.kindleDarkBrightness : s.kindleLightBrightness;
  const level = Math.max(0, Math.min(24, Math.round(Number.isFinite(Number(rawLevel)) ? Number(rawLevel) : (isDark ? 10 : 9))));
  const warmth = Math.max(0, Math.min(24, Math.round(Number.isFinite(Number(s.kindleWarmth)) ? Number(s.kindleWarmth) : 24)));
  const b = level / 24;
  const w = warmth / 24;
  const unlitTint = isDark ? [0.965, 0.985, 0.965] : [0.975, 0.992, 0.972];
  const unlitLum = isDark ? 0.72 : 0.86;
  let ambient = unlitLum;
  let ambientTint = unlitTint.slice();
  if (isLit && level > 0) {
    const bCurve = Math.pow(b, 0.85);
    ambient = unlitLum + (1 - unlitLum) * bCurve;
    const cool = [0.976, 0.992, 1.0];
    const warm = isDark ? [1.0, 0.902, 0.758] : [1.0, 0.912, 0.78];
    const warmMix = Math.min(1, b / 0.15);
    ambientTint = [0, 1, 2].map((i) => {
      const led = cool[i] * (1 - w) + warm[i] * w;
      return unlitTint[i] * (1 - warmMix) + led * warmMix;
    });
  }
  return { isDark, isLit, level, warmth, ambient, ambientTint };
}
const clampNum = (v, lo, hi, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, Math.round(n)));
};

const VALID_MACHINES = new Set(["classic", "braun", "hermes"]);
const VALID_PRINTHEADS = new Set(["precision-needle", "standard-block"]);
const VALID_FILTERS = new Set(["clean", "hokkaido-blue-hour"]);
const VALID_LIGHT_SETS = new Set(["auto", "braun", "classic"]);
const VALID_LIGHT_SOURCES = new Set(["carriage", "desk-lamp", "moonlight"]);
const VALID_LIGHT_QUALITIES = new Set(["eyecare-hd", "classic"]);
const VALID_LAMP_OFF_PAPER_STYLES = new Set(["enhanced", "original"]);
const VALID_VOICES = new Set(["standard", "braun", "hermes", "telegraph"]);
const VALID_BACKDROPS = new Set(["aquarium", "cyberpunk", "elden-ring", "starry-night", "pentiment", "coastal-town", "none"]);
const VALID_BOLD_INKS = new Set(["victorian-red", "klein-blue"]);
const VALID_TYPING_FEELS = new Set(["native", "damped", "silky"]);

function normalizeDeskLampMemory(raw) {
  if (!raw || typeof raw !== "object") return null;
  const joints = raw.joints;
  if (!joints || typeof joints !== "object") return null;
  const normPt = (pt) => {
    if (!pt || typeof pt !== "object") return null;
    if (Number.isFinite(Number(pt.u)) && Number.isFinite(Number(pt.v))) {
      return {
        u: Math.round(Math.max(-0.5, Math.min(1.5, Number(pt.u))) * 1e5) / 1e5,
        v: Math.round(Math.max(-0.5, Math.min(1.5, Number(pt.v))) * 1e5) / 1e5,
      };
    }
    if (Number.isFinite(Number(pt.rx)) && Number.isFinite(Number(pt.ry))) {
      return {
        rx: Math.round(Math.max(-0.5, Math.min(1.5, Number(pt.rx))) * 1e5) / 1e5,
        ry: Math.round(Math.max(-0.5, Math.min(1.5, Number(pt.ry))) * 1e5) / 1e5,
      };
    }
    return null;
  };
  const p1 = normPt(joints.p1);
  const p2 = normPt(joints.p2);
  const p3 = normPt(joints.p3);
  if (!p1 || !p2 || !p3) return null;
  let baseU = null;
  if (
    raw.baseU !== null &&
    raw.baseU !== undefined &&
    Number.isFinite(Number(raw.baseU))
  ) {
    baseU = Math.round(Math.max(0, Math.min(1, Number(raw.baseU))) * 1e5) / 1e5;
  }
  let manualAngleDeg = null;
  if (
    raw.manualAngleDeg !== null &&
    raw.manualAngleDeg !== undefined &&
    Number.isFinite(Number(raw.manualAngleDeg))
  ) {
    manualAngleDeg =
      Math.round(Math.max(-65, Math.min(65, Number(raw.manualAngleDeg))) * 100) /
      100;
  }
  const revNum = Number(raw.rev);
  const rev = Number.isFinite(revNum) && revNum > 0 ? Math.floor(revNum) : 1;
  return {
    rev,
    baseU,
    joints: { p1, p2, p3 },
    manualAngleDeg,
  };
}
function normalizeSettings(savedSettings) {
  const raw = savedSettings && typeof savedSettings === "object" ? savedSettings : {};
  const s = Object.assign({}, DEFAULT_SETTINGS, raw);

  s.uiLanguage = normalizeLang(s.uiLanguage);
  s.enabled = typeof s.enabled === "boolean" ? s.enabled : DEFAULT_SETTINGS.enabled;
  if (VALID_DISPLAY_MODES.has(raw.displayMode)) {
    s.displayMode = raw.displayMode;
  } else {
    const wasEinkPaper = raw.paper === "eink" || raw.paper === "eink-kpw";
    s.displayMode = wasEinkPaper ? "kindle" : "paper";
  }
  s.lastActiveDisplayMode =
    s.displayMode === "kindle" || s.displayMode === "paper"
      ? s.displayMode
      : raw.lastActiveDisplayMode === "kindle"
        ? "kindle"
        : "paper";
  s.kindleDarkMode = !!s.kindleDarkMode;
  s.kindleLightBrightness = clampNum(s.kindleLightBrightness, 0, 24, DEFAULT_SETTINGS.kindleLightBrightness);
  s.kindleDarkBrightness = clampNum(s.kindleDarkBrightness, 0, 24, DEFAULT_SETTINGS.kindleDarkBrightness);
  s.kindleWarmth = clampNum(s.kindleWarmth, 0, 24, DEFAULT_SETTINGS.kindleWarmth);
  s.pureEditMode = !!s.pureEditMode;
  s.renderBackground = false;

  if (Object.prototype.hasOwnProperty.call(raw, "cursorPosition") && Number(raw.cursorPosition) === 44) {
    s.cursorPosition = DEFAULT_SETTINGS.cursorPosition;
  } else {
    s.cursorPosition = clampNum(s.cursorPosition, 18, 78, DEFAULT_SETTINGS.cursorPosition);
  }

  s.paper = Object.prototype.hasOwnProperty.call(PAPERS, s.paper) ? s.paper : DEFAULT_SETTINGS.paper;
  s.room = Object.prototype.hasOwnProperty.call(ROOMS, s.room) ? s.room : DEFAULT_SETTINGS.room;
  s.machineStyle = VALID_MACHINES.has(s.machineStyle) ? s.machineStyle : DEFAULT_SETTINGS.machineStyle;
  s.printheadStyle = VALID_PRINTHEADS.has(s.printheadStyle) ? s.printheadStyle : DEFAULT_SETTINGS.printheadStyle;
  s.filterStyle = VALID_FILTERS.has(s.filterStyle) ? s.filterStyle : DEFAULT_SETTINGS.filterStyle;
  s.filterStrength = clampNum(s.filterStrength, 0, 500, DEFAULT_SETTINGS.filterStrength);
  s.lampOffPaperStyle = VALID_LAMP_OFF_PAPER_STYLES.has(s.lampOffPaperStyle)
    ? s.lampOffPaperStyle
    : DEFAULT_SETTINGS.lampOffPaperStyle;
  s.lampOffPaperBrightness = clampNum(s.lampOffPaperBrightness, 55, 100, DEFAULT_SETTINGS.lampOffPaperBrightness);
  s.letterpressInk = typeof s.letterpressInk === "boolean" ? s.letterpressInk : DEFAULT_SETTINGS.letterpressInk;
  s.boldInkOverride = typeof s.boldInkOverride === "boolean" ? s.boldInkOverride : DEFAULT_SETTINGS.boldInkOverride;
  s.boldInkColor = VALID_BOLD_INKS.has(s.boldInkColor) ? s.boldInkColor : DEFAULT_SETTINGS.boldInkColor;
  s.renderMachine = s.renderMachine !== false;
  s.headMotionIntensity = clampNum(s.headMotionIntensity, 0, 100, DEFAULT_SETTINGS.headMotionIntensity);
  s.braunLedBreath = clampNum(s.braunLedBreath, 0, 100, DEFAULT_SETTINGS.braunLedBreath);
  s.braunLightSet = VALID_LIGHT_SETS.has(s.braunLightSet) ? s.braunLightSet : DEFAULT_SETTINGS.braunLightSet;

  if (s.voice === "whisper" || s.voice === "portable" || s.voice === "electric") {
    s.voice = "standard";
  } else if (!VALID_VOICES.has(s.voice)) {
    s.voice = DEFAULT_SETTINGS.voice;
  }
  s.sound = typeof s.sound === "boolean" ? s.sound : DEFAULT_SETTINGS.sound;
  s.marginBell = s.marginBell !== false;
  s.pageTurnSound = s.pageTurnSound !== false;
  s.volume = clampNum(s.volume, 0, 100, DEFAULT_SETTINGS.volume);
  s.telegraphWpm = clampNum(s.telegraphWpm, 12, 40, DEFAULT_SETTINGS.telegraphWpm);
  s.telegraphInterrupt = !!s.telegraphInterrupt;

  const rawSource = s.lightSource || s.readingLightSource;
  const unifiedSource = VALID_LIGHT_SOURCES.has(rawSource) ? rawSource : DEFAULT_SETTINGS.lightSource;
  s.lightSource = unifiedSource;
  s.readingLightSource = unifiedSource;
  s.lighting = typeof s.lighting === "boolean" ? s.lighting : DEFAULT_SETTINGS.lighting;
  s.lightIntensity = clampNum(s.lightIntensity, 10, 100, DEFAULT_SETTINGS.lightIntensity);
  s.lightQuality = VALID_LIGHT_QUALITIES.has(s.lightQuality)
    ? s.lightQuality
    : DEFAULT_SETTINGS.lightQuality;
  s.dust = !!s.dust;
  s.typingFeel = VALID_TYPING_FEELS.has(s.typingFeel) ? s.typingFeel : DEFAULT_SETTINGS.typingFeel;
  s.pageTurnAnimation = s.pageTurnAnimation !== false;
  if (Object.prototype.hasOwnProperty.call(s, "pageTurnStyle")) delete s.pageTurnStyle;
  s.reducedMotion = !!s.reducedMotion;
  s.realisticDeskLamp = s.realisticDeskLamp !== false;
  s.deskLampFinish = VALID_DESK_LAMP_FINISHES.has(s.deskLampFinish)
    ? s.deskLampFinish
    : DEFAULT_SETTINGS.deskLampFinish;
  s.deskLampMemory = normalizeDeskLampMemory(s.deskLampMemory);
  s.physicalPaperFeed = s.physicalPaperFeed !== false;
  s.deferEditWakeUntilClick = s.deferEditWakeUntilClick !== false;
  s.paperBackdrop = VALID_BACKDROPS.has(s.paperBackdrop) ? s.paperBackdrop : DEFAULT_SETTINGS.paperBackdrop;
  if (typeof s.theaterCurtain !== "string" || !s.theaterCurtain) {
    s.theaterCurtain = DEFAULT_SETTINGS.theaterCurtain;
  }

  for (const legacyKey of LEGACY_SETTING_KEYS) {
    delete s[legacyKey];
  }
  return s;
}

module.exports = {
  DEFAULT_SETTINGS,
  PAPERS,
  ROOMS,
  CLASSIC_ROOMS,
  BRAUN_ROOMS,
  ALL_ROOMS,
  resolveRoomGroup,
  VALID_DESK_LAMP_FINISHES,
  resolveDeskLampFinish,
  normalizeDeskLampMemory,
  VALID_DISPLAY_MODES,
  KINDLE_PAPERS,
  resolveActivePaper,
  resolveActiveRoom,
  computeKindleFrontlight,
  normalizeSettings,
};
