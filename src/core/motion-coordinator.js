/* tn-patch:arch-phase1-motion-coordinator-v1 */
"use strict";

// 轻量动效状态协调器：统一仲裁换页相位与机身升降相位，消除模块间散落探测与互斥误杀
class MotionCoordinator {
  constructor(core) {
    this.core = core;
    this.destroyed = false;
    this.pageState = {
      phase: "idle", // "idle" | "page-holding" | "page-animating"
      leaf: null,
      group: null,
      kind: "",
      mode: "",
      expectedPath: "",
    };
    this.machinePhases = new Map(); // key(leaf or tabGroup) -> "sliding" | "swapping"
    this.listeners = new Map();
  }

  on(eventName, handler) {
    if (this.destroyed || typeof handler !== "function") return () => {};
    let set = this.listeners.get(eventName);
    if (!set) {
      set = new Set();
      this.listeners.set(eventName, set);
    }
    set.add(handler);
    return () => {
      const cur = this.listeners.get(eventName);
      if (cur) cur.delete(handler);
    };
  }

  _emit(eventName, payload) {
    const set = this.listeners.get(eventName);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try {
        fn(payload);
      } catch (err) {
        console.warn("Typewriter Prelude: MotionCoordinator listener error (" + eventName + ")", err);
      }
    }
  }

  setPagePhase(phase, info = {}) {
    if (this.destroyed) return;
    const prev = this.pageState;
    const nextLeaf = phase === "idle" ? null : info.leaf || null;
    const nextGroup = phase === "idle" ? null : info.group || (nextLeaf && nextLeaf.parent) || null;
    this.pageState = {
      phase,
      leaf: nextLeaf,
      group: nextGroup,
      kind: phase === "idle" ? "" : info.kind || prev.kind || "",
      mode: phase === "idle" ? "" : info.mode || prev.mode || "",
      expectedPath: phase === "idle" ? "" : info.expectedPath || prev.expectedPath || "",
    };

    if (phase === "page-holding") {
      this._emit("page:hold", { ...this.pageState });
    } else if (phase === "page-animating") {
      this._emit("page:slide", { ...this.pageState });
    } else if (phase === "idle" && prev.phase !== "idle") {
      const payload = {
        leaf: info.leaf || prev.leaf || null,
        group: info.group || prev.group || null,
        kind: prev.kind,
        mode: prev.mode,
        settled: !!info.settled,
      };
      this._emit(info.settled ? "page:settle" : "page:cancel", payload);
      this._emit("page:idle", payload);
    }
  }

  getPagePhase(leaf = null) {
    if (this.pageState.phase === "idle") return "idle";
    if (leaf && this.pageState.leaf !== leaf) return "idle";
    return this.pageState.phase;
  }

  isPageHolding(leaf = null) {
    return this.getPagePhase(leaf) === "page-holding";
  }

  isPageAnimating(leaf = null) {
    return this.getPagePhase(leaf) === "page-animating";
  }

  isPageBusy(leaf = null) {
    return this.getPagePhase(leaf) !== "idle";
  }

  isGroupPageBusy(group = null) {
    if (this.pageState.phase === "idle") return false;
    if (!group) return true;
    return this.pageState.group === group;
  }

  // 换页期间压制同标签组内的多余机身进出场动画，避免与纸页层叠滑移互相打架
  shouldSuppressMachineEntrance(leaf = null) {
    if (this.pageState.phase === "idle") return false;
    if (!leaf) return true;
    if (this.pageState.leaf === leaf) return true;
    if (this.pageState.group && leaf.parent && this.pageState.group === leaf.parent) {
      return true;
    }
    return false;
  }

  setMachinePhase(key, phase) {
    if (this.destroyed || !key) return;
    if (!phase || phase === "idle") {
      this.clearMachinePhase(key);
      return;
    }
    if (this.machinePhases.get(key) === phase) return;
    this.machinePhases.set(key, phase);
    this._emit("machine:phase", { key, phase });
  }

  clearMachinePhase(key) {
    if (!key || !this.machinePhases.has(key)) return;
    this.machinePhases.delete(key);
    this._emit("machine:phase", { key, phase: "idle" });
  }

  isMachineBusy(key = null) {
    if (!key) return this.machinePhases.size > 0;
    return this.machinePhases.has(key);
  }

  reset() {
    const prev = this.pageState;
    this.pageState = {
      phase: "idle",
      leaf: null,
      group: null,
      kind: "",
      mode: "",
      expectedPath: "",
    };
    this.machinePhases.clear();
    if (prev.phase !== "idle") {
      const payload = {
        leaf: prev.leaf,
        group: prev.group,
        kind: prev.kind,
        mode: prev.mode,
        settled: false,
      };
      this._emit("page:cancel", payload);
      this._emit("page:idle", payload);
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.reset();
    this.destroyed = true;
    this.listeners.clear();
  }
}

module.exports = { MotionCoordinator };
