/* tn-patch:core-phase3-engine-final-v1 */
"use strict";

// 分通道配置分发器：按变更粒度精准触达子系统，避免轻量调参误触全工作区重建
class ConfigRouter {
  constructor(core) {
    this.core = core;
    this.plugin = core.plugin;
  }

  _refreshSettingsTab() {
    const tab = this.plugin && this.plugin.settingTab;
    if (tab && tab.containerEl && tab.containerEl.isConnected) {
      tab.display();
    }
  }

  async apply(patch = null, channel = "all", opts = {}) {
    const p = this.plugin;
    const s = p && p.settings;
    if (!p || !s) return;

    if (patch && typeof patch === "object") {
      Object.assign(s, patch);
    }

    const effectiveChannel =
      patch && Object.prototype.hasOwnProperty.call(patch, "enabled")
        ? "all"
        : channel || "all";

    if (effectiveChannel === "persist") {
      await p.saveData(s);
      if (opts.refreshSettingsTab) this._refreshSettingsTab();
      return;
    }

    if (effectiveChannel === "audio") {
      if ((!s.enabled || !s.sound) && p.audio) {
        p.audio.stopTelegraph();
      }
      await p.saveData(s);
      if (opts.refreshSettingsTab) this._refreshSettingsTab();
      return;
    }

    if (effectiveChannel === "feel") {
      for (const st of this.core.stages.values()) {
        if (st && !st.destroyed) {
          if (s.typingFeel === "native" && st.feel) {
            st.feel.snapToTargets();
          }
          st.renderLight();
          st.renderRail();
        }
      }
      await p.saveData(s);
      if (opts.refreshSettingsTab) this._refreshSettingsTab();
      return;
    }

    if (effectiveChannel === "rail") {
      for (const st of this.core.stages.values()) {
        if (st && !st.destroyed) st.renderRail();
      }
      await p.saveData(s);
      if (opts.refreshSettingsTab) this._refreshSettingsTab();
      return;
    }

    if (effectiveChannel === "filter") {
      this.core.applyPaperFilter();
      await p.saveData(s);
      if (opts.refreshSettingsTab) this._refreshSettingsTab();
      return;
    }

    if (effectiveChannel === "bold-ink") {
      this.core.applyBoldInkStyle();
      await p.saveData(s);
      if (opts.refreshSettingsTab) this._refreshSettingsTab();
      return;
    }

    if (effectiveChannel === "light") {
      for (const st of this.core.stages.values()) {
        if (st && !st.destroyed) {
          st.renderLight();
          st.renderRail();
        }
      }
      await p.saveData(s);
      if (p.lighting) p.lighting.syncUI();
      if (opts.refreshSettingsTab) this._refreshSettingsTab();
      return;
    }

    if (effectiveChannel === "paper") {
      await p.saveData(s);
      for (const st of this.core.stages.values()) {
        if (st && !st.destroyed) {
          st.update(s);
        }
      }
      if (p.lighting) p.lighting.syncUI();
      if (opts.refreshSettingsTab) this._refreshSettingsTab();
      return;
    }

    // "machine" | "layout" | "all"
    await p.saveData(s);
    this.core.refreshViews();
    p.updateStatus();
    if (p.lighting) p.lighting.syncUI();
    if (opts.refreshSettingsTab) this._refreshSettingsTab();
  }

  async save(channel = "all", opts = {}) {
    return this.apply(null, channel, opts);
  }
}

module.exports = { ConfigRouter };
