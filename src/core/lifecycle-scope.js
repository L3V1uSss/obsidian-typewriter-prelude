/* tn-patch:core-phase1-foundation-v1 */
"use strict";

class LifecycleScope {
  constructor(label = "") {
    this.label = label;
    this.disposed = false;
    this._cleanups = new Set();
    this._unlinkParent = null;
  }

  _runSafe(fn, tag) {
    try {
      fn();
    } catch (err) {
      const name = [this.label, tag].filter(Boolean).join(":");
      console.warn(
        "Typewriter Prelude: cleanup failed" + (name ? " (" + name + ")" : ""),
        err,
      );
    }
  }

  add(fn, tag = "") {
    if (typeof fn !== "function") return () => {};
    if (this.disposed) {
      this._runSafe(fn, tag);
      return () => {};
    }
    const entry = { fn, tag };
    this._cleanups.add(entry);
    return () => {
      if (this._cleanups.delete(entry)) {
        this._runSafe(fn, tag);
      }
    };
  }

  listen(target, event, handler, opts) {
    if (!target || typeof target.addEventListener !== "function" || this.disposed) {
      return () => {};
    }
    target.addEventListener(event, handler, opts);
    return this.add(() => {
      target.removeEventListener(event, handler, opts);
    }, "listen:" + event);
  }

  timeout(fn, ms) {
    if (typeof fn !== "function" || this.disposed) return () => {};
    let entry = null;
    const id = setTimeout(() => {
      if (entry) this._cleanups.delete(entry);
      if (!this.disposed) fn();
    }, ms);
    entry = { fn: () => clearTimeout(id), tag: "timeout" };
    this._cleanups.add(entry);
    return () => {
      if (this._cleanups.delete(entry)) clearTimeout(id);
    };
  }

  raf(fn) {
    if (typeof fn !== "function" || this.disposed) return () => {};
    let entry = null;
    const id = requestAnimationFrame((ts) => {
      if (entry) this._cleanups.delete(entry);
      if (!this.disposed) fn(ts);
    });
    entry = { fn: () => cancelAnimationFrame(id), tag: "raf" };
    this._cleanups.add(entry);
    return () => {
      if (this._cleanups.delete(entry)) cancelAnimationFrame(id);
    };
  }

  child(label = "") {
    const sub = new LifecycleScope(label);
    if (this.disposed) {
      sub.disposed = true;
      return sub;
    }
    const entry = { fn: () => sub.dispose(), tag: label || "child" };
    this._cleanups.add(entry);
    sub._unlinkParent = () => this._cleanups.delete(entry);
    return sub;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this._unlinkParent) {
      const unlink = this._unlinkParent;
      this._unlinkParent = null;
      unlink();
    }
    const list = Array.from(this._cleanups);
    this._cleanups.clear();
    for (let i = list.length - 1; i >= 0; i--) {
      this._runSafe(list[i].fn, list[i].tag);
    }
  }
}

module.exports = { LifecycleScope };
