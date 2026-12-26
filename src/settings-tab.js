/* tn-patch:default-settings-data2-and-cleanup-v1 */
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
/* tn-patch:desk-lamp-free-base-and-finishes-v1 */
/* tn-patch:remove-ios-preset-and-fix-standby-wake-v1 */
/* tn-patch:page-turn-ios-preset-v1 */
/* tn-patch:apple-fluid-page-turn-v1 */
/* tn-patch:core-phase3-engine-final-v1 */
/* tn-patch:core-phase2-machine-host-and-full-off-v1 */
/* tn-patch:pure-edit-mode-v1 */
/* tn-patch:typing-feel-and-smooth-ime-v1 */
/* tn-patch:stage3-render-coalesce-and-state-v1 */
/* tn-patch:stage2-modularize-and-css-v1 */
"use strict";

const { PluginSettingTab, Setting } = require("obsidian");
const { PAPERS, ROOMS } = require("./presets.js");
const { CURTAIN_PALETTES } = require("./theater-wings.js");
const { INK_PRESETS } = require("./ink-engine.js");
const { LANGUAGES, normalizeLang } = require("./i18n.js");

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function createChevronSvg() {
  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const poly = document.createElementNS(svgNs, "polyline");
  poly.setAttribute("points", "9 18 15 12 9 6");
  svg.appendChild(poly);
  return svg;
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
      motion: true,
      beta: false,
      commands: false,
    };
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
    chevron.appendChild(createChevronSvg());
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

  async setUiLanguage(lang) {
    const p = this.plugin;
    p.settings.uiLanguage = normalizeLang(lang);
    await p.saveData(p.settings);
    p.onLanguageChanged();
    this.display();
  }

  // 顶部语言按钮：始终同时显示中英文
  renderLanguageSwitch(containerEl) {
    const current = normalizeLang(this.plugin.settings.uiLanguage);
    const bar = containerEl.createDiv({ cls: "tn-lang-switch" });
    bar.createDiv({
      cls: "tn-lang-switch-label",
      text: "界面语言 / Interface language",
    });
    const group = bar.createDiv({ cls: "tn-lang-switch-buttons" });
    for (const { id, label } of LANGUAGES) {
      const button = group.createEl("button", {
        text: label,
        cls: id === current ? "mod-cta" : "",
        attr: { type: "button", "aria-pressed": String(id === current) },
      });
      button.addEventListener("click", async () => {
        await this.setUiLanguage(id);
        const active = containerEl.querySelector(".tn-lang-switch .mod-cta");
        if (active) active.focus();
      });
    }
  }

  display() {
    const c = this.containerEl;
    c.empty();
    c.addClass("tn-settings-root");
    const p = this.plugin;
    const s = p.settings;
    const tr = (key, params, fallback) => p.t(key, params, fallback);
    const save = (channel = "all") => p.applyConfig(null, channel);

    this.renderLanguageSwitch(c);

    // 顶部品牌卡片
    const headerCard = c.createDiv({ cls: "tn-title-card" });
    headerCard.createEl("h2", {
      cls: "tn-title-heading",
      text: "Typewriter Prelude",
    });
    headerCard.createDiv({
      cls: "tn-title-tagline",
      text: tr("brand.tagline"),
    });

    // 顶部常驻基础控制
    new Setting(c)
      .setName(tr("setting.enabled.name"))
      .setDesc(tr("setting.enabled.desc"))
      .addToggle((toggle) =>
        toggle.setValue(!!s.enabled).onChange(async (v) => {
          s.enabled = v;
          if (!v) p.audio.stopTelegraph();
          await save();
          this.display();
        }),
      );

    new Setting(c)
      .setName(tr("setting.displayMode.name"))
      .setDesc(tr("setting.displayMode.desc"))
      .addDropdown((d) =>
        d
          .addOption("native", tr("opt.displayMode.native"))
          .addOption("paper", tr("opt.displayMode.paper"))
          .addOption("kindle", tr("opt.displayMode.kindle"))
          .setValue(
            s.displayMode === "native" || s.displayMode === "kindle"
              ? s.displayMode
              : "paper",
          )
          .onChange(async (v) => {
            s.displayMode = v;
            if (v === "paper" || v === "kindle") {
              s.lastActiveDisplayMode = v;
            }
            await save();
            this.display();
          }),
      );

    new Setting(c)
      .setName(tr("setting.pureEditMode.name"))
      .setDesc(tr("setting.pureEditMode.desc"))
      .addToggle((toggle) =>
        toggle.setValue(!!s.pureEditMode).onChange(async (v) => {
          s.pureEditMode = v;
          if (v && p.standby) {
            p.standby.onSettingChanged(false);
          } else if (!v && s.renderMachine !== false) {
            for (const pair of p.stageCache.values()) {
              if (pair.edit && !pair.edit.destroyed) {
                pair.edit.markMachineAnimateOnReady();
              }
            }
          }
          await save();
        }),
      );

    new Setting(c)
      .setName(tr("setting.uiLanguage.name"))
      .setDesc(tr("setting.uiLanguage.desc"))
      .addDropdown((d) => {
        for (const { id, option } of LANGUAGES) d.addOption(id, option);
        d.setValue(normalizeLang(s.uiLanguage)).onChange((v) =>
          this.setUiLanguage(v),
        );
      });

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
      .setName(tr("setting.letterpressInk.name"))
      .setDesc(tr("setting.letterpressInk.desc"))
      .addToggle((toggle) =>
        toggle.setValue(!!s.letterpressInk).onChange(async (v) => {
          s.letterpressInk = v;
          await save();
        }),
      );
    let boldInkColorSetting, boldInkColorDropdown;
    const syncBoldInkControl = () => {
      if (boldInkColorDropdown) {
        boldInkColorDropdown.setDisabled(!s.boldInkOverride);
      }
      if (boldInkColorSetting) {
        boldInkColorSetting.settingEl.classList.toggle(
          "tn-setting-disabled",
          !s.boldInkOverride,
        );
      }
    };

    new Setting(paperSec)
      .setName(tr("setting.boldInkOverride.name"))
      .setDesc(tr("setting.boldInkOverride.desc"))
      .addToggle((toggle) =>
        toggle.setValue(!!s.boldInkOverride).onChange(async (v) => {
          s.boldInkOverride = v;
          syncBoldInkControl();
          await save("bold-ink");
        }),
      );

    boldInkColorSetting = new Setting(paperSec)
      .setName(tr("setting.boldInkColor.name"))
      .setDesc(tr("setting.boldInkColor.desc"))
      .addDropdown((d) => {
        boldInkColorDropdown = d;
        d.addOption(
          "victorian-red",
          tr("opt.ink.victorian-red", null, INK_PRESETS["victorian-red"].name),
        )
          .addOption(
            "klein-blue",
            tr("opt.ink.klein-blue", null, INK_PRESETS["klein-blue"].name),
          )
          .setValue(
            s.boldInkColor === "klein-blue" ? "klein-blue" : "victorian-red",
          )
          .onChange(async (v) => {
            s.boldInkColor = v === "klein-blue" ? "klein-blue" : "victorian-red";
            await save("bold-ink");
          });
      });
    syncBoldInkControl();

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
            await save("filter");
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
            await save("filter");
          }),
      );

    new Setting(paperSec)
      .setName(tr("setting.lampOffPaperStyle.name"))
      .setDesc(tr("setting.lampOffPaperStyle.desc"))
      .addDropdown((d) =>
        d
          .addOption("enhanced", tr("opt.lampOffPaperStyle.enhanced"))
          .addOption("original", tr("opt.lampOffPaperStyle.original"))
          .setValue(
            s.lampOffPaperStyle === "original" ? "original" : "enhanced",
          )
          .onChange(async (v) => {
            s.lampOffPaperStyle = v === "original" ? "original" : "enhanced";
            await save("filter");
          }),
      );
    new Setting(paperSec)
      .setName(tr("setting.lampOffPaperBrightness.name"))
      .setDesc(tr("setting.lampOffPaperBrightness.desc"))
      .addSlider((sl) =>
        sl
          .setLimits(55, 100, 1)
          .setValue(clamp(Number(s.lampOffPaperBrightness ?? 100), 55, 100))
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.lampOffPaperBrightness = clamp(Math.round(v), 55, 100);
            await save("filter");
          }),
      );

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
                pair.edit.markMachineAnimateOnReady();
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
          .addOption("elden-ring", tr("opt.backdrop.elden-ring"))
          .addOption("starry-night", tr("opt.backdrop.starry-night"))
          .addOption("pentiment", tr("opt.backdrop.pentiment"))
          .addOption("coastal-town", tr("opt.backdrop.coastal-town"))
          .addOption("none", tr("opt.backdrop.none"))
          .setValue(
            s.paperBackdrop === "none" ||
              s.paperBackdrop === "coastal-town" ||
              s.paperBackdrop === "cyberpunk" ||
              s.paperBackdrop === "elden-ring" ||
              s.paperBackdrop === "starry-night" ||
              s.paperBackdrop === "pentiment"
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
    if (s.displayMode === "kindle") {
      this.lightSourceDropdown = null;
      this.deskLampFinishDropdown = null;
      this.lightIntensitySlider = null;
      this.lightQualityDropdown = null;
      this.roomDropdown = null;
      new Setting(lightingSec)
        .setName(tr("setting.kindleLighting.name"))
        .setDesc(tr("setting.kindleLighting.desc"))
        .addToggle((toggle) => {
          this.lightingToggle = toggle;
          toggle.setValue(!!s.lighting).onChange(async (v) => {
            await p.lighting.setLighting(v);
          });
        });
      new Setting(lightingSec)
        .setName(tr("setting.kindleDarkMode.name"))
        .setDesc(tr("setting.kindleDarkMode.desc"))
        .addToggle((toggle) => {
          this.kindleDarkToggle = toggle;
          toggle.setValue(!!s.kindleDarkMode).onChange(async (v) => {
            await p.lighting.setKindleDarkMode(v);
            if (this.kindleBrightnessSlider && p.lighting) {
              this.kindleBrightnessSlider.setValue(p.lighting.getKindleBrightness());
            }
          });
        });
      new Setting(lightingSec)
        .setName(tr("setting.kindleBrightness.name"))
        .setDesc(tr("setting.kindleBrightness.desc"))
        .addSlider((sl) => {
          this.kindleBrightnessSlider = sl;
          sl.setLimits(0, 24, 1)
            .setValue(p.lighting ? p.lighting.getKindleBrightness() : (s.kindleDarkMode ? 10 : 9))
            .setDynamicTooltip()
            .onChange(async (v) => {
              await p.lighting.setKindleBrightness(v);
            });
        });
      new Setting(lightingSec)
        .setName(tr("setting.kindleWarmth.name"))
        .setDesc(tr("setting.kindleWarmth.desc"))
        .addSlider((sl) => {
          this.kindleWarmthSlider = sl;
          sl.setLimits(0, 24, 1)
            .setValue(p.lighting ? p.lighting.getKindleWarmth() : 24)
            .setDynamicTooltip()
            .onChange(async (v) => {
              await p.lighting.setKindleWarmth(v);
            });
        });
    } else {
      this.kindleDarkToggle = null;
      this.kindleBrightnessSlider = null;
      this.kindleWarmthSlider = null;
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
      .setName(tr("setting.deskLampFinish.name"))
      .setDesc(tr("setting.deskLampFinish.desc"))
      .addDropdown((d) => {
        this.deskLampFinishDropdown = d;
        d.addOption("auto", tr("opt.deskLampFinish.auto"))
          .addOption("matte-black", tr("opt.deskLampFinish.matte-black"))
          .addOption("braun-white", tr("opt.deskLampFinish.braun-white"))
          .addOption("hermes-seafoam", tr("opt.deskLampFinish.hermes-seafoam"))
          .addOption("brass", tr("opt.deskLampFinish.brass"))
          .setValue(s.deskLampFinish || "auto")
          .onChange(async (v) => {
            s.deskLampFinish = v;
            await save();
            if (p.lampPopover) p.lampPopover.refreshState();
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
      .setName(tr("setting.lightQuality.name"))
      .setDesc(tr("setting.lightQuality.desc"))
      .addDropdown((d) => {
        this.lightQualityDropdown = d;
        d.addOption("eyecare-hd", tr("opt.lightQuality.eyecare-hd"))
          .addOption("classic", tr("opt.lightQuality.classic"))
          .setValue(
            p.lighting && typeof p.lighting.getLightQuality === "function"
              ? p.lighting.getLightQuality()
              : s.lightQuality === "classic"
                ? "classic"
                : "eyecare-hd",
          )
          .onChange(async (v) => {
            if (p.lighting && typeof p.lighting.setLightQuality === "function") {
              await p.lighting.setLightQuality(v);
            } else {
              s.lightQuality = v === "classic" ? "classic" : "eyecare-hd";
              await save();
            }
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
            await p.lighting.setBraunLightSet(v);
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
    }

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
      .setName(tr("setting.pageTurnSound.name"))
      .setDesc(tr("setting.pageTurnSound.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.pageTurnSound !== false).onChange(async (v) => {
          s.pageTurnSound = v;
          await save("persist");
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
      .setName(tr("setting.typingFeel.name"))
      .setDesc(tr("setting.typingFeel.desc"))
      .addDropdown((d) =>
        d
          .addOption("native", tr("opt.typingFeel.native"))
          .addOption("damped", tr("opt.typingFeel.damped"))
          .addOption("silky", tr("opt.typingFeel.silky"))
          .setValue(
            ["native", "damped", "silky"].includes(s.typingFeel)
              ? s.typingFeel
              : "silky",
          )
          .onChange(async (v) => {
            await p.applyConfig({ typingFeel: v }, "feel");
          }),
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
            await save("rail");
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
            await save("rail");
          }),
      );

    new Setting(motionSec)
      .setName(tr("setting.pageTurnAnimation.name"))
      .setDesc(tr("setting.pageTurnAnimation.desc"))
      .addToggle((toggle) =>
        toggle.setValue(s.pageTurnAnimation !== false).onChange(async (v) => {
          s.pageTurnAnimation = v;
          if (!v && p.core && typeof p.core.cancelPageTransition === "function") {
            p.core.cancelPageTransition();
          }
          await save("persist");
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
      tr("cmd.togglePureEditMode"),
      tr("cmd.toggleLamp"),
      tr("cmd.toggleSound"),
      tr("cmd.toggleBackground"),
      tr("cmd.recenterCursor"),
      tr("cmd.repairInk"),
      tr("cmd.cycleInk"),
      tr("cmd.cycleTypingFeel"),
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

module.exports = { TypewriterSettingTab };
