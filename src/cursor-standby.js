/* tn-patch:native-viewport-and-wake-head-v1 */
/* tn-patch:remove-ios-preset-and-fix-standby-wake-v1 */
/* tn-patch:core-phase2-machine-host-and-full-off-v1 */
/* tn-patch:pure-edit-mode-v1 */
/* tn-patch:reading-to-edit-standby-v1 */
"use strict";

// Reading-to-Edit Standby Controller
// 从阅读视图切换至编辑视图后进入静默待机：不拉回旧光标、不播放入场动画、不响应键盘唤醒；
// 仅当用户用鼠标左键重新在编辑区落定光标时正式唤醒打字机并平滑对齐新光标。
class ReadingToEditStandbyController {
  constructor(plugin) {
    this.plugin = plugin;
    this.standbyLeaves = new Map();
    this.pendingPointerDown = null;
    this.ARM_GUARD_MS = 220;
    this.MAX_BLANK_CLICK_DRAG_PX = 8;
    this.eventsBound = false;
    this._wakeToken = 0;
    this._wakeRafs = new Set();
    this._wakeTimers = new Set();
  }

  cancelPendingWake() {
    this._wakeToken += 1;
    for (const id of this._wakeRafs) cancelAnimationFrame(id);
    this._wakeRafs.clear();
    for (const id of this._wakeTimers) clearTimeout(id);
    this._wakeTimers.clear();
  }

  isFeatureEnabled() {
    const s = this.plugin && this.plugin.settings;
    return !!(s && s.enabled && !s.pureEditMode && s.deferEditWakeUntilClick !== false);
  }

  isLeafInStandby(leaf) {
    if (!leaf || !this.isFeatureEnabled()) return false;
    return this.standbyLeaves.has(leaf);
  }

  isStageInStandby(stage) {
    if (!stage || stage.isReading) return false;
    return this.isLeafInStandby(stage.leaf);
  }

  isMachineDeferred(stage) {
    return this.isStageInStandby(stage);
  }

  armLeaf(leaf, now = Date.now()) {
    if (!leaf || !this.isFeatureEnabled()) return false;
    this.standbyLeaves.set(leaf, { armedAt: now });
    return true;
  }

  clearLeaf(leaf) {
    if (!leaf) return false;
    if (this.pendingPointerDown && this.pendingPointerDown.leaf === leaf) {
      this.pendingPointerDown = null;
    }
    return this.standbyLeaves.delete(leaf);
  }

  prune(aliveLeaves) {
    if (!aliveLeaves) return;
    for (const leaf of Array.from(this.standbyLeaves.keys())) {
      if (!aliveLeaves.has(leaf)) this.clearLeaf(leaf);
    }
  }

  bindDomEvents() {
    if (this.eventsBound || !this.plugin || typeof this.plugin.registerDomEvent !== "function") {
      return;
    }
    this.eventsBound = true;
    this.plugin.registerDomEvent(
      document,
      "pointerdown",
      (e) => this.onDocumentPointerDown(e),
      true,
    );
    this.plugin.registerDomEvent(
      document,
      "pointerup",
      (e) => this.onDocumentPointerUp(e),
      true,
    );
    // 唤醒复核窗口内一旦用户主动滚轮或按键，立刻让位不再抢焦点
    this.plugin.registerDomEvent(
      document,
      "wheel",
      () => {
        if (this._wakeRafs.size || this._wakeTimers.size) this.cancelPendingWake();
      },
      { passive: true, capture: true },
    );
    this.plugin.registerDomEvent(
      document,
      "keydown",
      () => {
        if (this._wakeRafs.size || this._wakeTimers.size) this.cancelPendingWake();
      },
      true,
    );
  }

  resolveEditorClickContext(target, clientX) {
    if (!target || !this.standbyLeaves.size) return null;
    for (const leaf of this.standbyLeaves.keys()) {
      if (!leaf || !leaf.view) continue;
      const cm = this.plugin.getCM(leaf.view);
      if (!cm || !cm.scrollDOM) continue;
      if (!cm.scrollDOM.contains(target)) continue;
      if (typeof target.closest === "function" && target.closest(".cm-gutters")) {
        return null;
      }
      // 排除点击在垂直滚动条轨道上的拖拽滚动操作
      const scrollRect = cm.scrollDOM.getBoundingClientRect();
      if (Number.isFinite(clientX) && clientX >= scrollRect.left + cm.scrollDOM.clientWidth) {
        return null;
      }
      const inContent = !!(cm.contentDOM && (cm.contentDOM === target || cm.contentDOM.contains(target)));
      return { leaf, cm, inContent };
    }
    return null;
  }

  onDocumentPointerDown(event) {
    if (this._wakeRafs.size || this._wakeTimers.size) {
      this.cancelPendingWake();
    }
    if (!event || event.button !== 0 || !this.standbyLeaves.size || !this.isFeatureEnabled()) {
      this.pendingPointerDown = null;
      return;
    }
    const ctx = this.resolveEditorClickContext(event.target, event.clientX);
    if (!ctx) {
      this.pendingPointerDown = null;
      return;
    }
    this.pendingPointerDown = {
      leaf: ctx.leaf,
      x: event.clientX,
      y: event.clientY,
      inContent: ctx.inContent,
    };
  }

  onDocumentPointerUp(event) {
    const down = this.pendingPointerDown;
    this.pendingPointerDown = null;
    if (!event || event.button !== 0 || !this.standbyLeaves.size || !this.isFeatureEnabled()) {
      return;
    }
    const ctx = this.resolveEditorClickContext(event.target, event.clientX);
    if (!ctx) return;
    if (down && down.leaf !== ctx.leaf) return;

    const info = this.standbyLeaves.get(ctx.leaf);
    if (!info) return;
    if (Date.now() - info.armedAt < this.ARM_GUARD_MS) return;

    // 若起点与落点均不在正文内容区且位移较大，视为非落光标操作
    if (!ctx.inContent && !(down && down.inContent) && down) {
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      if (moved > this.MAX_BLANK_CLICK_DRAG_PX) return;
    }

    this.wakeLeaf(ctx.leaf, event);
  }

  wakeLeaf(leaf, clickEvent = null) {
    if (!leaf || !this.standbyLeaves.has(leaf)) return false;
    this.standbyLeaves.delete(leaf);
    const stage = this.plugin.stages && this.plugin.stages.get(leaf);
    if (!stage || stage.destroyed || stage.isReading || !stage.active) return false;
    this.applyWakeToStage(stage, clickEvent);
    return true;
  }

  onSettingChanged(enabled) {
    if (enabled) return;
    const leaves = Array.from(this.standbyLeaves.keys());
    this.standbyLeaves.clear();
    this.pendingPointerDown = null;
    for (const leaf of leaves) {
      const stage = this.plugin.stages && this.plugin.stages.get(leaf);
      if (stage && !stage.destroyed && !stage.isReading && stage.active) {
        this.applyWakeToStage(stage);
      }
    }
  }

  scheduleWakeCaretAlignment(stage, cm) {
    if (!stage || stage.destroyed || stage.isReading || !stage.active) return;
    this.cancelPendingWake();
    const token = this._wakeToken;
    const targetLeaf = stage.leaf;

    const isStillValid = () => {
      if (token !== this._wakeToken) return false;
      if (!stage || stage.destroyed || stage.isReading || !stage.active) return false;
      if (this.isStageInStandby(stage)) return false;
      const activeLeaf =
        this.plugin && typeof this.plugin.getActiveMarkdownLeaf === "function"
          ? this.plugin.getActiveMarkdownLeaf()
          : null;
      return !activeLeaf || activeLeaf === targetLeaf;
    };

    let isFirstAlign = true;
    const runAlign = () => {
      if (!isStillValid()) return;
      if (stage.feel && typeof stage.feel.clearUserScrollGuard === "function") {
        stage.feel.clearUserScrollGuard();
      }
      const snapHead = isFirstAlign;
      isFirstAlign = false;
      if (this.plugin && typeof this.plugin.syncCaret === "function") {
        this.plugin.syncCaret(true, { preferSmooth: true, instantCursor: snapHead });
      }
    };

    const measureAndAlign = () => {
      if (!isStillValid()) return;
      const liveCm = cm || (this.plugin && targetLeaf && this.plugin.getCM(targetLeaf.view));
      if (liveCm && typeof liveCm.requestMeasure === "function") {
        try {
          liveCm.requestMeasure({
            read: () => null,
            write: () => runAlign(),
          });
          return;
        } catch (_) {}
      }
      runAlign();
    };

    // 第 1 帧：等原生 pointerup/click 提交选区并完成 CM6 高度表重测后再平滑居中
    const rafId = requestAnimationFrame(() => {
      this._wakeRafs.delete(rafId);
      measureAndAlign();
    });
    this._wakeRafs.add(rafId);

    // 60ms / 150ms 轻量化二次复核：吸收 Live Preview 展开（标题/链接/公式/Callout 折行变化）带来的二次位移
    for (const delay of [60, 150]) {
      const tid = setTimeout(() => {
        this._wakeTimers.delete(tid);
        measureAndAlign();
      }, delay);
      this._wakeTimers.add(tid);
    }
  }

  snapStageHeadToWakeCaret(stage, cm, clickEvent = null) {
    if (!stage || stage.destroyed || stage.isReading || !stage.editor) return;
    try {
      const editorRect = stage.editor.getBoundingClientRect();
      if (!editorRect || editorRect.width < 10 || editorRect.height < 10) return;
      let caret = null;
      if (cm && cm.state && cm.state.selection) {
        const sel = cm.state.selection.main;
        const pos = sel.head;
        const assoc = sel.assoc || 1;
        const nested =
          this.plugin && typeof this.plugin.getNestedEditorCaretRect === "function"
            ? this.plugin.getNestedEditorCaretRect(cm)
            : null;
        caret =
          nested ||
          cm.coordsAtPos(pos, assoc) ||
          cm.coordsAtPos(pos, -assoc) ||
          cm.coordsAtPos(pos);
      }
      const hasClick =
        !!clickEvent &&
        Number.isFinite(clickEvent.clientX) &&
        Number.isFinite(clickEvent.clientY);
      let targetX = null;
      let targetY = null;
      let lineH = (cm && Number.isFinite(cm.defaultLineHeight) && cm.defaultLineHeight) || 20;
      if (caret && Number.isFinite(caret.left) && Number.isFinite(caret.right)) {
        const caretMidY = (caret.top + caret.bottom) * 0.5;
        const caretMatchesClick = !hasClick || Math.abs(caretMidY - clickEvent.clientY) <= 120;
        if (caretMatchesClick) {
          targetX = (caret.left + caret.right) * 0.5 - editorRect.left;
          targetY = caret.bottom - editorRect.top;
          lineH = Math.max(1, caret.bottom - caret.top);
        }
      }
      if (targetX === null && hasClick) {
        targetX = clickEvent.clientX - editorRect.left;
        targetY = clickEvent.clientY - editorRect.top;
      }
      if (targetX !== null && Number.isFinite(targetX)) {
        stage.setCursor(targetX, Number.isFinite(targetY) ? targetY : editorRect.height * 0.5, lineH, {
          instant: true,
        });
      }
    } catch (_) {}
  }

  applyWakeToStage(stage, clickEvent = null) {
    if (!stage || stage.destroyed || stage.isReading) return;
    const s = this.plugin && this.plugin.settings;
    if (s && s.pureEditMode) {
      stage.resize();
      return;
    }
    const cm = this.plugin && stage.leaf ? this.plugin.getCM(stage.leaf.view) : null;
    const scrollDOM = (cm && cm.scrollDOM) || stage.scrollDOM || null;
    const sizer = scrollDOM ? scrollDOM.querySelector(".cm-sizer") : null;
    const prevScrollTop = scrollDOM ? scrollDOM.scrollTop || 0 : 0;
    const prevPadTop = sizer ? parseFloat(getComputedStyle(sizer).paddingTop) || 0 : 0;

    if (stage.feel) {
      if (typeof stage.feel.cancelSmoothScroll === "function") stage.feel.cancelSmoothScroll(0);
      if (typeof stage.feel.clearUserScrollGuard === "function") stage.feel.clearUserScrollGuard();
    }

    const shouldShowMachine = !!(s && s.enabled && s.renderMachine !== false);
    const ready = typeof stage.isMachineReady === "function" ? stage.isMachineReady() : !!stage.machineReady;
    if (shouldShowMachine && !ready) {
      if (typeof stage.markMachineAnimateOnReady === "function") stage.markMachineAnimateOnReady();
    }
    stage.resize();

    // 物理进纸唤醒同帧锚定补偿：抵消 --tn-paper-feed-pad-top 突增，保证被点击行屏幕 Y 坐标 0px 不变、不掉出 CM6 视口
    if (scrollDOM && sizer) {
      const nextPadTop = parseFloat(getComputedStyle(sizer).paddingTop) || 0;
      const padDelta = nextPadTop - prevPadTop;
      if (Math.abs(padDelta) > 0.5) {
        const maxScroll = Math.max(0, scrollDOM.scrollHeight - scrollDOM.clientHeight);
        const compensated = Math.max(0, Math.min(maxScroll, prevScrollTop + padDelta));
        scrollDOM.scrollTop = compensated;
        if (typeof stage.renderLight === "function") {
          try {
            stage.renderLight();
          } catch (_) {}
        }
      }
    }

    this.snapStageHeadToWakeCaret(stage, cm, clickEvent);
    const readyAfter = typeof stage.isMachineReady === "function" ? stage.isMachineReady() : !!stage.machineReady;
    if (shouldShowMachine && readyAfter && stage.active) {
      stage.animateMachineEnter();
    }
    this.scheduleWakeCaretAlignment(stage, cm);
  }

  destroy() {
    this.cancelPendingWake();
    this.standbyLeaves.clear();
    this.pendingPointerDown = null;
  }
}

module.exports = { ReadingToEditStandbyController };
