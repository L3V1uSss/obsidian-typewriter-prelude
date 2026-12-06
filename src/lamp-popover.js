/* tn-patch:default-settings-data2-and-cleanup-v1 */
/* tn-patch:kpw2026-display-modes-v1 */
/* tn-patch:eyecare-hd-lighting-v1 */
/* tn-patch:desk-lamp-free-base-and-finishes-v1 */
/* tn-patch:pure-edit-mode-v1 */
/* tn-patch:stage2-modularize-and-css-v1 */
"use strict";

const { ROOMS, ALL_ROOMS } = require("./presets.js");

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function createSvgElement(width, height, strokeWidth, specs) {
  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", String(strokeWidth));
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  for (const [tag, attrs] of specs) {
    const node = document.createElementNS(svgNs, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    svg.appendChild(node);
  }
  return svg;
}

class LampHoverPopover {
  constructor(plugin) {
    this.plugin = plugin;
    this.el = null;
    this.modeBtns = null;
    this.row1 = null;
    this.row2 = null;
    this.row3 = null;
    this.kindleBox = null;
    this.kindleThemeBtn = null;
    this.kindleBrightInput = null;
    this.kindleBrightVal = null;
    this.kindleWarmInput = null;
    this.kindleWarmVal = null;
    this.qualityBtn = null;
    this.presetBtns = null;
    this.brightnessInput = null;
    this.brightnessVal = null;
    this.finishRow = null;
    this.finishBtns = null;
    this.activeLeaf = null;
    this.hoveredBtn = null;
    this.hoveredLeaf = null;
    this.hoverTimer = null;
    this.openDelayTimer = null;
    this.clickSyncTimers = new Set();
    this.pointerTrackBound = false;
    this.lastPointerPos = null;
  }

  getPresets() {
    return Object.entries(ROOMS)
      .slice(0, 6)
      .map(([id, cfg]) => ({
        id,
        name: this.plugin.trRoomName(id),
        lamp: (cfg && cfg.lamp) || "#ffd29a",
      }));
  }

  ensureElement() {
    if (this.el && this.el.isConnected) return this.el;
    const p = this.plugin;
    const bar = document.createElement("div");
    bar.className = "tn-lamp-hover-toolbar";

    const row1 = document.createElement("div");
    row1.className = "tn-lamp-hover-row";

    const row2 = document.createElement("div");
    row2.className = "tn-lamp-hover-row";

    const makeModeBtn = (title, iconSpecs) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tn-lamp-mode-btn";
      b.title = title;
      b.setAttribute("aria-label", title);
      b.appendChild(createSvgElement(16, 16, "1.8", iconSpecs));
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      return b;
    };

    const modeDefs = [
      {
        id: "carriage",
        title: p.t("opt.lightSource.carriage"),
        svg: [
          ["path", { d: "M9 4h6l1 4H8z" }],
          ["path", { d: "M8 8l-4 11h16L16 8", fill: "currentColor", "fill-opacity": "0.16" }],
          ["line", { x1: "12", y1: "11", x2: "12", y2: "17" }],
        ],
      },
      {
        id: "desk-lamp",
        title: p.t("opt.lightSource.desk-lamp"),
        svg: [
          ["path", { d: "M5 11h14l-1.5-4h-11z" }],
          ["path", { d: "M12 7V4h5v16" }],
          ["path", { d: "M13 20h7" }],
        ],
      },
      {
        id: "moonlight",
        title: p.t("opt.lightSource.moonlight"),
        svg: [
          ["rect", { x: "4", y: "4", width: "16", height: "16", rx: "2" }],
          ["line", { x1: "12", y1: "4", x2: "12", y2: "20" }],
          ["line", { x1: "4", y1: "12", x2: "20", y2: "12" }],
        ],
      },
    ];

    this.modeBtns = new Map();
    for (const item of modeDefs) {
      const b = makeModeBtn(item.title, item.svg);
      b.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isReadingCtx = this.isReadingContext();
        if (
          item.id === "carriage" &&
          !isReadingCtx &&
          p.isPureEditActive &&
          p.isPureEditActive()
        ) {
          return;
        }
        await p.lighting.setLightSource(item.id, {
          toggleRealisticLamp: true,
          playSound: true,
          isReading: isReadingCtx,
        });
      });
      this.modeBtns.set(item.id, b);
      row1.append(b);
    }

    const qBtn = document.createElement("button");
    qBtn.type = "button";
    qBtn.className = "tn-lamp-quality-btn";
    qBtn.appendChild(
      createSvgElement(13, 13, "1.9", [
        ["path", { d: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" }],
        ["circle", { cx: "12", cy: "12", r: "2.6" }],
      ]),
    );
    const qText = document.createElement("span");
    qText.className = "tn-lamp-quality-label";
    qBtn.appendChild(qText);
    qBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    qBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const cur =
        p.lighting && typeof p.lighting.getLightQuality === "function"
          ? p.lighting.getLightQuality()
          : p.settings && p.settings.lightQuality === "classic"
            ? "classic"
            : "eyecare-hd";
      const nextQuality = cur === "classic" ? "eyecare-hd" : "classic";
      if (p.lighting && typeof p.lighting.setLightQuality === "function") {
        await p.lighting.setLightQuality(nextQuality, { playSound: true });
      } else {
        await p.applyConfig({ lightQuality: nextQuality }, "all");
      }
      this.refreshState();
    });
    this.qualityBtn = qBtn;
    row1.append(qBtn);
    this.presetBtns = new Map();
    for (const preset of this.getPresets()) {
      const pb = document.createElement("button");
      pb.type = "button";
      pb.className = "tn-lamp-preset-btn";
      pb.title = preset.name;
      pb.setAttribute("aria-label", preset.name);
      pb.style.setProperty("--tn-preset-color", preset.lamp);
      const swatch = document.createElement("span");
      swatch.className = "tn-lamp-preset-swatch";
      pb.appendChild(swatch);
      pb.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      pb.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await p.lighting.setRoom(preset.id, { playSound: true });
      });
      this.presetBtns.set(preset.id, pb);
      row2.append(pb);
    }

    const row3 = document.createElement("div");
    row3.className = "tn-lamp-hover-row tn-lamp-hover-row--brightness";

    const sunIcon = document.createElement("span");
    sunIcon.className = "tn-lamp-brightness-icon";
    sunIcon.title = p.t("lamp.brightness");
    sunIcon.appendChild(
      createSvgElement(13, 13, "2", [
        ["circle", { cx: "12", cy: "12", r: "4" }],
        ["path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" }],
      ]),
    );

    const range = document.createElement("input");
    range.type = "range";
    range.min = "10";
    range.max = "100";
    range.step = "1";
    range.className = "tn-lamp-brightness-range";
    range.setAttribute("aria-label", p.t("lamp.brightness"));
    const initVal = p.lighting
      ? p.lighting.getIntensity()
      : clamp(Math.round(Number(p.settings?.lightIntensity ?? 80)), 10, 100);
    range.value = String(initVal);
    range.style.setProperty("--tn-pct", ((initVal - 10) / 90) * 100 + "%");

    const valLabel = document.createElement("span");
    valLabel.className = "tn-lamp-brightness-val";
    valLabel.textContent = initVal + "%";

    range.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
    });
    range.addEventListener("input", async (e) => {
      e.stopPropagation();
      const v = Number(range.value);
      range.style.setProperty("--tn-pct", ((v - 10) / 90) * 100 + "%");
      valLabel.textContent = v + "%";
      if (p.lighting) {
        await p.lighting.setIntensity(v);
      }
    });

    this.brightnessInput = range;
    this.brightnessVal = valLabel;
    row3.append(sunIcon, range, valLabel);

    const row4 = document.createElement("div");
    row4.className = "tn-lamp-hover-row tn-lamp-hover-row--finish";
    const finishDefs = [
      {
        id: "auto",
        color: "#8fa796",
        bg: "conic-gradient(from 30deg, #25272b 0deg 120deg, #ecebe5 120deg 240deg, #9ab09e 240deg 360deg)",
      },
      {
        id: "matte-black",
        color: "#222428",
        bg: "linear-gradient(135deg, #3c3f45 0%, #1c1e22 55%, #111316 100%)",
      },
      {
        id: "braun-white",
        color: "#ecebe5",
        bg: "linear-gradient(135deg, #fbfaf7 0%, #e4e2da 60%, #c8c5bc 100%)",
      },
      {
        id: "hermes-seafoam",
        color: "#9ab09e",
        bg: "linear-gradient(135deg, #c2d7c5 0%, #9ab09e 55%, #6e8473 100%)",
      },
      {
        id: "brass",
        color: "#c79e4e",
        bg: "linear-gradient(135deg, #f0d793 0%, #b78a3b 48%, #187a4c 52%, #0c472b 100%)",
      },
    ];
    this.finishBtns = new Map();
    for (const fin of finishDefs) {
      const fb = document.createElement("button");
      fb.type = "button";
      fb.className = "tn-lamp-preset-btn tn-lamp-finish-btn";
      const finName = p.t("opt.deskLampFinish." + fin.id);
      const finLabel = p.t("lamp.finishLabel", { name: finName }, finName);
      fb.title = finLabel;
      fb.setAttribute("aria-label", finLabel);
      fb.style.setProperty("--tn-preset-color", fin.color);
      const sw = document.createElement("span");
      sw.className = "tn-lamp-preset-swatch";
      sw.style.background = fin.bg;
      fb.appendChild(sw);
      fb.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      fb.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await p.applyConfig({ deskLampFinish: fin.id }, "all");
        if (p.settingTab && p.settingTab.deskLampFinishDropdown) {
          try { p.settingTab.deskLampFinishDropdown.setValue(fin.id); } catch (_) {}
        }
        this.refreshState();
      });
      this.finishBtns.set(fin.id, fb);
      row4.append(fb);
    }
    this.finishRow = row4;

        this.row1 = row1;
    this.row2 = row2;
    this.row3 = row3;

    const kindleBox = document.createElement("div");
    kindleBox.className = "tn-lamp-kindle-box";
    kindleBox.style.display = "none";

    const kHead = document.createElement("div");
    kHead.className = "tn-lamp-kindle-header";
    const kBadge = document.createElement("span");
    kBadge.className = "tn-lamp-kindle-badge";
    kBadge.textContent = p.t("lamp.kindleTitle");
    const kThemeBtn = document.createElement("button");
    kThemeBtn.type = "button";
    kThemeBtn.className = "tn-lamp-kindle-theme-btn";
    kThemeBtn.title = p.t("lamp.kindleToggleTheme");
    kThemeBtn.setAttribute("aria-label", p.t("lamp.kindleToggleTheme"));
    kThemeBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    kThemeBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nextDark = !(p.settings && p.settings.kindleDarkMode);
      if (p.lighting && typeof p.lighting.setKindleDarkMode === "function") {
        await p.lighting.setKindleDarkMode(nextDark, { playSound: true });
      }
      this.refreshState();
    });
    kHead.append(kBadge, kThemeBtn);

    const kRowBright = document.createElement("div");
    kRowBright.className = "tn-lamp-hover-row tn-lamp-hover-row--brightness";
    const kSun = document.createElement("span");
    kSun.className = "tn-lamp-brightness-icon";
    kSun.title = p.t("lamp.kindleBrightness");
    kSun.appendChild(
      createSvgElement(13, 13, "2", [
        ["circle", { cx: "12", cy: "12", r: "4" }],
        ["path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" }],
      ]),
    );
    const kBright = document.createElement("input");
    kBright.type = "range";
    kBright.min = "0";
    kBright.max = "24";
    kBright.step = "1";
    kBright.className = "tn-lamp-brightness-range";
    kBright.setAttribute("aria-label", p.t("lamp.kindleBrightness"));
    const kBrightVal = document.createElement("span");
    kBrightVal.className = "tn-lamp-brightness-val";
    kBright.addEventListener("pointerdown", (e) => e.stopPropagation());
    kBright.addEventListener("input", async (e) => {
      e.stopPropagation();
      const v = Number(kBright.value);
      kBright.style.setProperty("--tn-pct", (v / 24) * 100 + "%");
      kBrightVal.textContent = String(v);
      if (p.lighting && typeof p.lighting.setKindleBrightness === "function") {
        await p.lighting.setKindleBrightness(v);
      }
    });
    kRowBright.append(kSun, kBright, kBrightVal);

    const kRowWarm = document.createElement("div");
    kRowWarm.className = "tn-lamp-hover-row tn-lamp-hover-row--brightness";
    const kWarmIcon = document.createElement("span");
    kWarmIcon.className = "tn-lamp-brightness-icon tn-lamp-warmth-icon";
    kWarmIcon.title = p.t("lamp.kindleWarmth");
    kWarmIcon.appendChild(
      createSvgElement(13, 13, "2", [
        ["path", { d: "M12 3c2.8 3.2 5 6.1 5 9.2A5 5 0 1 1 7 12.2C7 9.1 9.2 6.2 12 3z" }],
      ]),
    );
    const kWarm = document.createElement("input");
    kWarm.type = "range";
    kWarm.min = "0";
    kWarm.max = "24";
    kWarm.step = "1";
    kWarm.className = "tn-lamp-brightness-range tn-lamp-warmth-range";
    kWarm.setAttribute("aria-label", p.t("lamp.kindleWarmth"));
    const kWarmVal = document.createElement("span");
    kWarmVal.className = "tn-lamp-brightness-val";
    kWarm.addEventListener("pointerdown", (e) => e.stopPropagation());
    kWarm.addEventListener("input", async (e) => {
      e.stopPropagation();
      const v = Number(kWarm.value);
      kWarm.style.setProperty("--tn-pct", (v / 24) * 100 + "%");
      kWarmVal.textContent = String(v);
      if (p.lighting && typeof p.lighting.setKindleWarmth === "function") {
        await p.lighting.setKindleWarmth(v);
      }
    });
    kRowWarm.append(kWarmIcon, kWarm, kWarmVal);

    kindleBox.append(kHead, kRowBright, kRowWarm);
    this.kindleBox = kindleBox;
    this.kindleThemeBtn = kThemeBtn;
    this.kindleBrightInput = kBright;
    this.kindleBrightVal = kBrightVal;
    this.kindleWarmInput = kWarm;
    this.kindleWarmVal = kWarmVal;

    bar.append(row1, row2, row3, row4);
    bar.append(kindleBox);
    bar.addEventListener("pointerenter", () => {
      this.clearTimers();
    });
    bar.addEventListener("pointerleave", () => {
      this.scheduleHide();
    });

    document.body.append(bar);
    this.el = bar;
    return bar;
  }

  isReadingContext() {
    const p = this.plugin;
    const anchorLeaf =
      this.activeLeaf || this.hoveredLeaf || p.getActiveMarkdownLeaf();
    const anchorStage = anchorLeaf ? p.stages.get(anchorLeaf) : null;
    return anchorStage
      ? !!anchorStage.isReading
      : !!(
          anchorLeaf &&
          anchorLeaf.view &&
          typeof anchorLeaf.view.getMode === "function" &&
          anchorLeaf.view.getMode() === "preview"
        );
  }

  refreshState() {
    if (!this.modeBtns) return;
    const p = this.plugin;
    const isKindle = !!(p.isKindleMode && p.isKindleMode());
    if (this.row1) this.row1.style.display = isKindle ? "none" : "";
    if (this.row2) this.row2.style.display = isKindle ? "none" : "";
    if (this.row3) this.row3.style.display = isKindle ? "none" : "";
    if (this.finishRow && isKindle) this.finishRow.style.display = "none";
    if (this.kindleBox) this.kindleBox.style.display = isKindle ? "flex" : "none";
    if (isKindle) {
      const isDark = !!(p.settings && p.settings.kindleDarkMode);
      if (this.kindleThemeBtn) {
        this.kindleThemeBtn.classList.toggle("is-dark", isDark);
        this.kindleThemeBtn.textContent = isDark ? p.t("lamp.kindleDark") : p.t("lamp.kindleLight");
      }
      if (this.kindleBrightInput) {
        const bVal = p.lighting && typeof p.lighting.getKindleBrightness === "function" ? p.lighting.getKindleBrightness() : (isDark ? 10 : 9);
        this.kindleBrightInput.value = String(bVal);
        this.kindleBrightInput.style.setProperty("--tn-pct", (bVal / 24) * 100 + "%");
        if (this.kindleBrightVal) this.kindleBrightVal.textContent = String(bVal);
      }
      if (this.kindleWarmInput) {
        const wVal = p.lighting && typeof p.lighting.getKindleWarmth === "function" ? p.lighting.getKindleWarmth() : 24;
        this.kindleWarmInput.value = String(wVal);
        this.kindleWarmInput.style.setProperty("--tn-pct", (wVal / 24) * 100 + "%");
        if (this.kindleWarmVal) this.kindleWarmVal.textContent = String(wVal);
      }
      return;
    }
    const isReadingCtx = this.isReadingContext();
    const isPureEditCtx =
      !isReadingCtx && !!(p.isPureEditActive && p.isPureEditActive());
    const currentMode =
      p.lighting && typeof p.lighting.getEffectiveLightSource === "function"
        ? p.lighting.getEffectiveLightSource(isReadingCtx)
        : p.getActiveLampMode();
    const isLampHidden = p.settings && p.settings.realisticDeskLamp === false;

    for (const [id, b] of this.modeBtns.entries()) {
      const disabled = id === "carriage" && isPureEditCtx;
      const selected = !disabled && id === currentMode;
      if (id === "carriage") {
        b.setAttribute("aria-disabled", disabled ? "true" : "false");
        b.classList.toggle("is-disabled", disabled);
        b.title = disabled
          ? p.t("lamp.carriageDisabledInPureEdit")
          : p.t("opt.lightSource.carriage");
        b.setAttribute("aria-label", b.title);
      } else if (id === "desk-lamp") {
        b.title = selected
          ? isLampHidden
            ? p.t("lamp.deskLampHidden")
            : p.t("lamp.deskLampVisible")
          : p.t("lamp.switchToDeskLamp");
        b.setAttribute("aria-label", b.title);
        b.classList.toggle("is-lamp-hidden", selected && isLampHidden);
      }
      b.classList.toggle("is-selected", selected);
    }

    if (this.qualityBtn) {
      const curQuality =
        p.lighting && typeof p.lighting.getLightQuality === "function"
          ? p.lighting.getLightQuality()
          : p.settings && p.settings.lightQuality === "classic"
            ? "classic"
            : "eyecare-hd";
      const isHd = curQuality !== "classic";
      this.qualityBtn.classList.toggle("is-eyecare", isHd);
      const tip = p.t(isHd ? "lamp.qualityEyecare" : "lamp.qualityClassic");
      this.qualityBtn.title = tip;
      this.qualityBtn.setAttribute("aria-label", tip);
      const lbl = this.qualityBtn.querySelector(".tn-lamp-quality-label");
      if (lbl) {
        lbl.textContent = p.t(
          isHd ? "lamp.qualityBadgeHd" : "lamp.qualityBadgeClassic",
        );
      }
    }
    if (this.presetBtns) {
      const curRoom = p.settings && p.settings.room;
      const allowedIds = p.lighting
        ? p.lighting.getAllowedRoomIds(isReadingCtx)
        : ALL_ROOMS;
      const allowedSet = new Set(allowedIds);

      for (const [id, pb] of this.presetBtns.entries()) {
        const visible = allowedSet.has(id);
        pb.classList.toggle("is-hidden", !visible);
        if (!visible) continue;
        pb.classList.toggle("is-selected", id === curRoom);
      }
    }

    if (this.brightnessInput) {
      const curIntensity = p.lighting
        ? p.lighting.getIntensity()
        : clamp(Math.round(Number(p.settings?.lightIntensity ?? 80)), 10, 100);
      this.brightnessInput.value = String(curIntensity);
      this.brightnessInput.style.setProperty(
        "--tn-pct",
        ((curIntensity - 10) / 90) * 100 + "%",
      );
      if (this.brightnessVal) this.brightnessVal.textContent = curIntensity + "%";
    }

    if (this.finishRow && this.finishBtns) {
      const showFinishes = currentMode === "desk-lamp";
      this.finishRow.style.display = showFinishes ? "" : "none";
      if (showFinishes) {
        const curFinish = (p.settings && p.settings.deskLampFinish) || "auto";
        for (const [id, fb] of this.finishBtns.entries()) {
          fb.classList.toggle("is-selected", id === curFinish);
        }
      }
    }
  }

  clearTimers() {
    if (this.hoverTimer) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
    if (this.openDelayTimer) {
      clearTimeout(this.openDelayTimer);
      this.openDelayTimer = null;
    }
  }

  hideNow() {
    this.clearTimers();
    document.body.classList.remove("tn-lamp-popover-open");
    if (this.el) this.el.classList.remove("is-open");
  }

  isPointerOnButton(btn) {
    if (!btn || !btn.isConnected) return false;
    try {
      if (typeof btn.matches === "function" && btn.matches(":hover")) return true;
    } catch (_) {}
    const pt = this.lastPointerPos;
    if (!pt) return false;
    const r = btn.getBoundingClientRect();
    return (
      pt.x >= r.left - 2 &&
      pt.x <= r.right + 2 &&
      pt.y >= r.top - 2 &&
      pt.y <= r.bottom + 2
    );
  }

  openImmediately(anchorBtn, leaf) {
    if (!anchorBtn || !anchorBtn.isConnected) return;
    const s = this.plugin.settings;
    if (!s || !s.enabled || !s.lighting) {
      this.hideNow();
      return;
    }
    this.activeLeaf = leaf || null;
    this.clearTimers();
    const bar = this.ensureElement();
    this.refreshState();
    document.body.classList.add("tn-lamp-popover-open");
    bar.classList.add("is-open");
    const r = anchorBtn.getBoundingClientRect();
    const bw = bar.offsetWidth || 226;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - bw - 8, r.left + r.width * 0.5 - bw * 0.5),
    );
    const top = Math.min(window.innerHeight - 154, r.bottom + 6);
    bar.style.left = Math.round(left) + "px";
    bar.style.top = Math.round(top) + "px";
  }

  scheduleOpen(anchorBtn, leaf) {
    if (!anchorBtn || !anchorBtn.isConnected) return;
    this.hoveredBtn = anchorBtn;
    this.hoveredLeaf = leaf || null;
    const s = this.plugin.settings;
    if (!s || !s.enabled || !s.lighting) {
      this.hideNow();
      return;
    }
    this.clearTimers();
    this.openDelayTimer = setTimeout(() => {
      this.openDelayTimer = null;
      const cur = this.plugin.settings;
      if (!cur || !cur.enabled || !cur.lighting) return;
      if (!anchorBtn.isConnected || !this.isPointerOnButton(anchorBtn)) return;
      this.openImmediately(anchorBtn, leaf);
    }, 500);
  }

  syncWhenLightStateChanges() {
    const p = this.plugin;
    if (!p.settings || !p.settings.enabled || !p.settings.lighting) {
      this.hideNow();
      return;
    }
    let targetBtn = this.hoveredBtn;
    let targetLeaf = this.hoveredLeaf;
    if (
      !targetBtn ||
      !targetBtn.isConnected ||
      !this.isPointerOnButton(targetBtn)
    ) {
      targetBtn = null;
      targetLeaf = null;
      if (p.lampButtons) {
        for (const [lf, b] of p.lampButtons.entries()) {
          if (b && b.isConnected && this.isPointerOnButton(b)) {
            targetBtn = b;
            targetLeaf = lf;
            break;
          }
        }
      }
    }
    if (targetBtn) {
      this.hoveredBtn = targetBtn;
      this.hoveredLeaf = targetLeaf;
      this.scheduleOpen(targetBtn, targetLeaf);
    }
  }

  scheduleHide() {
    this.clearTimers();
    this.hoverTimer = setTimeout(() => {
      this.hoverTimer = null;
      document.body.classList.remove("tn-lamp-popover-open");
      if (this.el) this.el.classList.remove("is-open");
    }, 120);
  }

  bindButton(btn, leaf) {
    const p = this.plugin;
    if (!this.pointerTrackBound) {
      this.pointerTrackBound = true;
      p.registerDomEvent(
        window,
        "pointermove",
        (e) => {
          this.lastPointerPos = { x: e.clientX, y: e.clientY };
        },
        { passive: true },
      );
    }
    if (!btn || btn.dataset.tnHoverBound === "1") return;
    btn.dataset.tnHoverBound = "1";
    btn.removeAttribute("aria-label");
    btn.removeAttribute("title");
    const blockNativeTooltip = (e) => {
      if (p.settings && p.settings.enabled && p.settings.lighting) {
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") {
          e.stopImmediatePropagation();
        }
      }
    };
    btn.addEventListener("mouseover", blockNativeTooltip, true);
    btn.addEventListener("mouseenter", blockNativeTooltip, true);
    btn.addEventListener("pointerenter", (e) => {
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      this.scheduleOpen(btn, leaf);
    });
    btn.addEventListener("pointerleave", () => {
      if (this.hoveredBtn === btn) {
        this.hoveredBtn = null;
        this.hoveredLeaf = null;
      }
      this.scheduleHide();
    });
    btn.addEventListener("click", () => {
      const tid = setTimeout(() => {
        this.clickSyncTimers.delete(tid);
        this.syncWhenLightStateChanges();
      }, 0);
      this.clickSyncTimers.add(tid);
    });
  }

  destroy() {
    this.clearTimers();
    for (const tid of this.clickSyncTimers) clearTimeout(tid);
    this.clickSyncTimers.clear();
    document.body.classList.remove("tn-lamp-popover-open");
    this.hoveredBtn = null;
    this.hoveredLeaf = null;
    this.activeLeaf = null;
    if (this.el) {
      this.el.remove();
      this.el = null;
      this.modeBtns = null;
      this.row1 = null;
      this.row2 = null;
      this.row3 = null;
      this.kindleBox = null;
      this.kindleThemeBtn = null;
      this.kindleBrightInput = null;
      this.kindleBrightVal = null;
      this.kindleWarmInput = null;
      this.kindleWarmVal = null;
      this.qualityBtn = null;
      this.presetBtns = null;
      this.brightnessInput = null;
      this.brightnessVal = null;
      this.finishRow = null;
      this.finishBtns = null;
    }
  }
}

module.exports = { LampHoverPopover };
