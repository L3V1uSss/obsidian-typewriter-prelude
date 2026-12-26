/* tn-patch:letterpress-ink-toggle-v2 */
/* tn-patch:lamp-off-paper-style-v1 */
/* tn-patch:native-viewport-and-wake-head-v1 */
/* tn-patch:kpw2026-display-modes-v1 */
/* tn-patch:eyecare-hd-preserve-original-v2 */
/* tn-patch:eyecare-hd-lighting-v1 */
/* tn-patch:cold-start-prepaint-zero-flash-v1 */
/* tn-patch:zero-flicker-paper-init-v1 */
/* tn-patch:machine-swap-smooth-and-paper-reveal-v1 */
/* tn-patch:core-phase1-foundation-v1 */
"use strict";

const { ambientFloor, toUnit } = require("../light-model.js");
const { computeKindleFrontlight } = require("../presets.js");
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const LETTERPRESS_INKS = {
  onionskin: "#1e1915",
  cotton: "#1f1712",
  laid: "#1f1812",
  linen: "#1e1712",
  parchment: "#241b12",
};

const STAGE_CSS_VARS = [
  "--tn-paper",
  "--tn-ink",
  "--tn-accent",
  "--tn-room",
  "--tn-metal",
  "--tn-light-color",
  "--tn-paper-shaded",
  "--tn-machine-height",
  "--tn-editor-paper-left",
  "--tn-editor-paper-right",
  "--tn-paper-text-height",
  "--tn-paper-tail-height",
  "--tn-paper-feed-pad-top",
  "--tn-paper-feed-pad-bottom",
  "--tn-wing-left",
  "--tn-wing-right",
];

const STAGE_CLASSES = [
  "tn-nocturne-active",
  "tn-reading-mode",
  "tn-pure-edit",
  "tn-mode-off",
  "tn-paper-dark",
  "tn-physical-feed",
  "tn-has-left-wing",
  "tn-has-right-wing",
  "tn-machine-sliding",
  "tn-viewport-native",
  "tn-paper-ready",
];

function deriveStageCaps(settings, ctx = {}) {
  const s = settings || {};
  const enabled = !!s.enabled;
  const isReading = !!ctx.isReading;
  const isPureEdit = !isReading && !!s.pureEditMode;
  const isDeferred = !isReading && !isPureEdit && !!ctx.isDeferred;
  const machineDisabled = s.renderMachine === false;
  const hideMachine = isReading || isPureEdit || isDeferred || machineDisabled;
  const canRenderMachine = enabled && !hideMachine;
  const canAutoScroll = enabled && !isReading && !isPureEdit && !isDeferred;
  const canPhysicalFeed = canAutoScroll && s.physicalPaperFeed !== false;
  return {
    enabled,
    isReading,
    isPureEdit,
    isDeferred,
    machineDisabled,
    hideMachine,
    canRenderMachine,
    canAnimateMachine: canRenderMachine,
    canInteractMachine: canRenderMachine,
    canAutoScroll,
    canPhysicalFeed,
    canUseCarriageLight: enabled && (isReading || !isPureEdit),
    allowAllRooms: isReading || isPureEdit,
  };
}

// 宿主内只要还有激活的舞台，就保留 tn-has-stage（编辑视图与阅读视图可能同时存在）
function syncStageHostClass(el) {
  const host = el.closest(".workspace-leaf-content");
  if (host) {
    host.classList.toggle("tn-has-stage", !!host.querySelector(".tn-nocturne-active"));
  }
}

function applyStageThemeAttrs(
  el,
  { settings, room, paper, caps, inkColor = "default", boldInk = "" },
) {
  if (!el || !settings || !room || !paper) return;
  const c = caps || deriveStageCaps(settings);
  el.classList.add("tn-nocturne-active");
  syncStageHostClass(el);
  el.classList.toggle("tn-reading-mode", !!c.isReading);
  el.classList.toggle("tn-pure-edit", !!c.isPureEdit);
  el.classList.toggle("tn-mode-off", !c.enabled);
  const isNativeViewport = settings.displayMode === "native";
  el.classList.toggle("tn-viewport-native", isNativeViewport);
  el.classList.toggle("tn-paper-dark", !isNativeViewport && !!paper.dark);
  el.dataset.displayMode = settings.displayMode || "paper";
  if (isNativeViewport) {
    delete el.dataset.paper;
    delete el.dataset.room;
    delete el.dataset.filterStyle;
  } else {
    el.dataset.paper =
      settings.displayMode === "kindle"
        ? settings.kindleDarkMode
          ? "kindle-dark"
          : "kindle-light"
        : settings.paper;
    el.dataset.room = settings.room;
    el.dataset.filterStyle =
      settings.filterStyle === "hokkaido-blue-hour" ? "hokkaido-blue-hour" : "clean";
  }
  el.dataset.ink = inkColor || "default";
  if (boldInk) el.dataset.boldInk = boldInk;
  else delete el.dataset.boldInk;
  const useLetterpress =
    !isNativeViewport &&
    !paper.dark &&
    settings.displayMode !== "kindle" &&
    !!settings.letterpressInk;
  if (useLetterpress) el.dataset.letterpressInk = "on";
  else delete el.dataset.letterpressInk;
  if (isNativeViewport) {
    for (const v of ["--tn-paper", "--tn-ink", "--tn-accent", "--tn-room", "--tn-metal", "--tn-light-color", "--tn-paper-shaded"]) {
      el.style.removeProperty(v);
    }
  } else {
    const effectiveInk =
      useLetterpress && Object.prototype.hasOwnProperty.call(LETTERPRESS_INKS, settings.paper)
        ? LETTERPRESS_INKS[settings.paper]
        : paper.ink;
    el.style.setProperty("--tn-paper", paper.color);
    el.style.setProperty("--tn-ink", effectiveInk);
    el.style.setProperty("--tn-accent", paper.accent);
    el.style.setProperty("--tn-room", room.room);
    el.style.setProperty("--tn-metal", room.metal);
    el.style.setProperty("--tn-light-color", room.lamp);
  }
}

function projectPaperFeedMetrics(el, { layout, viewHeight, settings, caps }) {
  const topMargin = 56;
  if (!el || !layout || !settings || !caps || !caps.canAutoScroll) {
    if (el) {
      el.classList.remove("tn-physical-feed");
      el.style.removeProperty("--tn-paper-feed-pad-top");
      el.style.removeProperty("--tn-paper-feed-pad-bottom");
    }
    return { feedPadTop: 0, feedTopMargin: topMargin };
  }
  const viewH = viewHeight || layout.height;
  const requestedTargetY =
    viewH * (clamp(Number(settings.cursorPosition ?? 72), 18, 78) / 100);
  const paperLimitY = Math.max(64, layout.text.height - 20);
  const typingLineY = clamp(Math.min(requestedTargetY, paperLimitY), 64, paperLimitY);
  const padBottom = Math.max(
    Math.round((layout.machineHeight || 160) + 48),
    Math.round(viewH - typingLineY + 48),
  );
  el.style.setProperty("--tn-paper-feed-pad-bottom", padBottom + "px");
  if (caps.canPhysicalFeed) {
    const padTop = Math.max(0, Math.round(typingLineY - 96));
    el.style.setProperty("--tn-paper-feed-pad-top", padTop + "px");
    el.classList.add("tn-physical-feed");
    return { feedPadTop: padTop, feedTopMargin: topMargin };
  }
  el.style.setProperty("--tn-paper-feed-pad-top", "0px");
  el.classList.remove("tn-physical-feed");
  return { feedPadTop: 0, feedTopMargin: topMargin };
}

function projectStageLayout(
  el,
  { layout, viewWidth, viewHeight, feedViewHeight, settings, caps },
) {
  const w = viewWidth || (layout && layout.width) || 0;
  const h = viewHeight || (layout && layout.height) || 0;
  if (!el || !layout || w < 10 || h < 10) {
    return {
      paperLeft: 0,
      paperRight: 0,
      textBottom: 0,
      paperBottom: 0,
      feedPadTop: 0,
      feedTopMargin: 56,
    };
  }
  const wingL = Math.max(0, Math.round(layout.leftWing || 0));
  el.style.setProperty("--tn-wing-left", wingL + "px");
  el.classList.toggle("tn-has-left-wing", wingL > 0);
  el.style.removeProperty("--tn-wing-right");
  el.classList.remove("tn-has-right-wing");
  el.style.setProperty("--tn-machine-height", layout.machineHeight + "px");
  const paperLeft = clamp(layout.sheet.x, 0, w);
  const paperRight = clamp(layout.sheet.x + layout.sheet.width, paperLeft, w);
  const textBottom = clamp(layout.text.height, 0, h);
  const paperBottom = clamp(
    layout.sheet.y + layout.sheet.height,
    textBottom,
    h,
  );
  el.style.setProperty("--tn-editor-paper-left", paperLeft + "px");
  el.style.setProperty("--tn-editor-paper-right", paperRight + "px");
  el.style.setProperty("--tn-paper-text-height", textBottom + "px");
  el.style.setProperty("--tn-paper-tail-height", paperBottom - textBottom + "px");
  const feed = projectPaperFeedMetrics(el, {
    layout,
    viewHeight: feedViewHeight || h,
    settings,
    caps,
  });
  return {
    paperLeft,
    paperRight,
    textBottom,
    paperBottom,
    feedPadTop: feed.feedPadTop,
    feedTopMargin: feed.feedTopMargin,
  };
}

function clearStageElementState(el) {
  if (!el) return;
  el.classList.remove(...STAGE_CLASSES);
  syncStageHostClass(el);
  delete el.dataset.paper;
  delete el.dataset.displayMode;
  delete el.dataset.room;
  delete el.dataset.filterStyle;
  delete el.dataset.ink;
  delete el.dataset.boldInk;
  delete el.dataset.letterpressInk;
  for (const v of STAGE_CSS_VARS) {
    el.style.removeProperty(v);
  }
}

function computeAmbientPaperState({ settings, room, paper, source } = {}) {
  const s = settings || {};
  const r = room || { room: "#161412", shade: 0 };
  const p = paper || { color: "#f2f1ea", ink: "#29231d", dark: false };
  if (s.displayMode === "kindle") {
    const kf = computeKindleFrontlight(s);
    const paperUnit = toUnit(p.color);
    const shadedPaper =
      "rgb(" +
      Math.round(clamp(paperUnit[0] * kf.ambientTint[0] * kf.ambient, 0, 1) * 255) +
      ", " +
      Math.round(clamp(paperUnit[1] * kf.ambientTint[1] * kf.ambient, 0, 1) * 255) +
      ", " +
      Math.round(clamp(paperUnit[2] * kf.ambientTint[2] * kf.ambient, 0, 1) * 255) +
      ")";
    return {
      ambient: kf.ambient,
      ambientTint: kf.ambientTint,
      shadedPaper,
      floor: kf.ambient,
      filterAmount: 0,
      strength: 0,
      isKindle: true,
    };
  }
  const isLit = !!s.lighting;
  const strength = isLit ? clamp(Number(s.filterStrength) || 0, 0, 500) : 0;
  const filterAmount =
    isLit && s.filterStyle === "hokkaido-blue-hour" ? strength / 500 : 0;
  const effectiveSource =
    source === "carriage" || source === "moonlight" || source === "desk-lamp"
      ? source
      : s.lightSource === "carriage" || s.lightSource === "moonlight"
        ? s.lightSource
        : "desk-lamp";
  const paperUnit = toUnit(p.color);
  const floor = Math.max(
    ambientFloor(toUnit(p.ink), paperUnit, 4.5),
    p.dark ? 0.62 : 0.55,
  );
  let ambientTint;
  let ambient;
  if (isLit) {
    const roomColor = toUnit(r.room);
    const tintStrength = effectiveSource === "moonlight" ? 0.75 : 0.4;
    ambientTint = roomColor.map(
      (value) => 1 + (0.6 + value * 1.5 - 1) * tintStrength,
    );
    if (filterAmount > 0) {
      const blueShadow = [0.62, 0.73, 0.96];
      for (let i = 0; i < 3; i++) {
        ambientTint[i] =
          ambientTint[i] * (1 - filterAmount) + blueShadow[i] * filterAmount;
      }
    }
    const shade = ((Number(r.shade) || 0) * strength) / 300;
    const shadeIntensity = clamp(Number(s.lightIntensity ?? 78), 0, 100) / 100;
    ambient = clamp(1 - shade * (0.55 + 0.45 * shadeIntensity), floor, 1);
  } else {
    const lampOffBrightness =
      clamp(Number(s.lampOffPaperBrightness ?? 100), 55, 100) / 100;
    const useEnhancedLampOff = s.lampOffPaperStyle !== "original";
    if (useEnhancedLampOff) {
      // 复刻「纸与墨水」受光区均匀温润发色，并将照度封顶留出微浮雕高光余量，全页零暗角均匀呈现
      ambientTint = p.dark ? [1.0, 0.96, 0.91] : [1.0, 0.92, 0.83];
      const maxEnhanced = p.dark ? 0.94 : 0.91;
      const t = (lampOffBrightness - 0.55) / 0.45;
      ambient = clamp(
        floor + t * Math.max(0, maxEnhanced - floor),
        floor,
        maxEnhanced,
      );
    } else {
      ambientTint = [1, 1, 1];
      ambient = clamp(lampOffBrightness, floor, 1);
    }
  }
  const shadedPaper =
    "rgb(" +
    Math.round(clamp(paperUnit[0] * ambientTint[0] * ambient, 0, 1) * 255) +
    ", " +
    Math.round(clamp(paperUnit[1] * ambientTint[1] * ambient, 0, 1) * 255) +
    ", " +
    Math.round(clamp(paperUnit[2] * ambientTint[2] * ambient, 0, 1) * 255) +
    ")";
  return { ambient, ambientTint, shadedPaper, floor, filterAmount, strength };
}

module.exports = {
  STAGE_CSS_VARS,
  STAGE_CLASSES,
  deriveStageCaps,
  applyStageThemeAttrs,
  projectPaperFeedMetrics,
  projectStageLayout,
  clearStageElementState,
  computeAmbientPaperState,
};
