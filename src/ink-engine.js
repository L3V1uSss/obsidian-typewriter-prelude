/* tn-patch:dynamic-ink-engine-reading-v2 */
// Dynamic Typewriter Ink Engine v2 for Typewriter Prelude
// - Decoupled module reusable across Classic, Braun, Hermes and future 3D machines
// - Dynamically colors newly typed text without altering previously written text
// - Non-invasive per-file persistence via plugin sidecar file (ink-marks.json)
// - Precision reading-mode restoration via section offsets + Markdown visible-stream alignment
// - Multi-segment single-pass TextNode splitting (unlimited color switches per paragraph)

const { Notice, MarkdownView } = require("obsidian");

let cmState = null;
let cmView = null;
try {
  cmState = require("@codemirror/state");
  cmView = require("@codemirror/view");
} catch (_) {
  cmState = null;
  cmView = null;
}

/* tn-patch:ink-machine-guard-only-v1 */
const SUPPORTED_INK_MACHINES = new Set(["classic", "braun", "hermes"]);

const INK_PRESETS = {
  default: {
    id: "default",
    name: "经典碳墨",
    enName: "Classic Carbon",
    light: null,
    dark: null,
  },
  "victorian-red": {
    id: "victorian-red",
    name: "维多利亚红墨水",
    enName: "Victorian Crimson",
    light: "#8c1d24",
    dark: "#eb7c82",
  },
  "klein-blue": {
    id: "klein-blue",
    name: "克莱因蓝墨水",
    enName: "International Klein Blue",
    light: "#002fa7",
    dark: "#6694ff",
  },
};

const INK_ORDER = ["default", "victorian-red", "klein-blue"];
const STYLE_ID = "tn-ink-engine-style";
const ANCHOR_LEN = 40;
// 备份文件写入节流：最多每 30 秒保留一代，降低磁盘/同步写入量
const BACKUP_INTERVAL_MS = 30 * 1000;

function normalizeSpans(spans, docLen) {
  if (!Array.isArray(spans) || !spans.length) return [];
  const cleaned = [];
  for (const s of spans) {
    if (!s || !s.ink || s.ink === "default" || !INK_PRESETS[s.ink]) continue;
    const from = Math.max(0, Math.min(docLen, Math.floor(s.from)));
    const to = Math.max(0, Math.min(docLen, Math.floor(s.to)));
    if (to > from) cleaned.push({ from, to, ink: s.ink });
  }
  cleaned.sort((a, b) => a.from - b.from || a.to - b.to);
  const merged = [];
  for (const cur of cleaned) {
    if (!merged.length) {
      merged.push(cur);
      continue;
    }
    const prev = merged[merged.length - 1];
    if (cur.from < prev.to) {
      if (cur.ink === prev.ink) {
        prev.to = Math.max(prev.to, cur.to);
      } else if (cur.to > prev.to) {
        merged.push({ from: prev.to, to: cur.to, ink: cur.ink });
      }
    } else if (cur.from === prev.to && cur.ink === prev.ink) {
      prev.to = cur.to;
    } else {
      merged.push(cur);
    }
  }
  return merged;
}

function carveRange(spans, cutFrom, cutTo) {
  if (cutTo <= cutFrom || !spans.length) return spans;
  const out = [];
  for (const s of spans) {
    if (s.to <= cutFrom || s.from >= cutTo) {
      out.push(s);
      continue;
    }
    if (s.from < cutFrom) {
      out.push({ from: s.from, to: cutFrom, ink: s.ink });
    }
    if (s.to > cutTo) {
      out.push({ from: cutTo, to: s.to, ink: s.ink });
    }
  }
  return out;
}

function commonPrefixLength(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  return i;
}

function commonSuffixLength(a, b, maxPrefix) {
  const max = Math.min(a.length, b.length) - maxPrefix;
  let i = 0;
  while (
    i < max &&
    a.charCodeAt(a.length - 1 - i) === b.charCodeAt(b.length - 1 - i)
  ) {
    i++;
  }
  return i;
}

// 描述一次替换中“真正变化”的中间段，前后未变的文本用于保留墨水
function describeChanges(tr) {
  const startDoc = tr.startState.doc;
  const changes = [];
  tr.changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
    const oldLen = toA - fromA;
    if (oldLen <= 0) {
      changes.push({ fromA, toA, fromB, toB, prefix: 0, suffix: 0, insertion: true });
      return;
    }
    const oldText = startDoc.sliceString(fromA, toA);
    const newText = inserted.toString();
    const prefix = commonPrefixLength(oldText, newText);
    const suffix = commonSuffixLength(oldText, newText, prefix);
    changes.push({ fromA, toA, fromB, toB, prefix, suffix, insertion: false });
  });
  return changes;
}

// 替换类变更用前后缀做细粒度映射，避免 CodeMirror mapPos 把整段区间塌缩成空
function mapPosWithDiff(changes, tr, pos, assoc) {
  for (const c of changes) {
    if (c.insertion) continue;
    if (pos < c.fromA || pos > c.toA) continue;
    if (pos < c.fromA + c.prefix) return c.fromB + (pos - c.fromA);
    if (pos > c.toA - c.suffix) return c.toB - (c.toA - pos);
    return assoc < 0 ? c.fromB + c.prefix : c.toB - c.suffix;
  }
  return tr.changes.mapPos(pos, assoc);
}

// 插入区间应继承的墨色：优先用覆盖它的 span，其次左邻居，再右邻居
function inkAtInterval(spans, from, to) {
  let left = null;
  let right = null;
  for (const s of spans) {
    if (s.from <= from && s.to >= to) return s.ink;
    if (s.to === from) left = s.ink;
    else if (s.from === to) right = s.ink;
  }
  return left || right || null;
}

// mode:
//   "active"   用户输入且当前有墨色 → 新文本用当前墨色
//   "none"     用户输入但当前为默认墨色 → 新文本不上色
//   "inherit"  非用户输入（格式化/插件）→ 新文本继承相邻墨色
//   "mapOnly"  撤销/重做/远端变更 → 只做位置映射，不改墨水
function mapAndUpdateSpans(oldSpans, tr, activeInk, mode) {
  const docLen = tr.newDoc.length;
  const changes = describeChanges(tr);
  let next = [];
  for (const s of oldSpans) {
    const nf = mapPosWithDiff(changes, tr, s.from, 1);
    const nt = mapPosWithDiff(changes, tr, s.to, -1);
    if (nt > nf) next.push({ from: nf, to: nt, ink: s.ink });
  }
  if (mode === "mapOnly") return normalizeSpans(next, docLen);
  for (const c of changes) {
    if (mode === "active") {
      if (c.toB <= c.fromB || !activeInk || activeInk === "default") continue;
      next = carveRange(next, c.fromB, c.toB);
      next.push({ from: c.fromB, to: c.toB, ink: activeInk });
    } else if (mode === "none") {
      if (c.toB <= c.fromB) continue;
      next = carveRange(next, c.fromB, c.toB);
    } else {
      // inherit：只处理真正变化的中间段
      const from = c.fromB + c.prefix;
      const to = c.toB - c.suffix;
      if (to <= from) continue;
      const inherited = inkAtInterval(next, from, to);
      if (!inherited) continue;
      next = carveRange(next, from, to);
      next.push({ from, to, ink: inherited });
    }
  }
  return normalizeSpans(next, docLen);
}

function buildDecorations(spans, docLen) {
  if (!cmView || !cmView.Decoration) return null;
  const builder = [];
  for (const s of spans) {
    const from = Math.max(0, Math.min(docLen, s.from));
    const to = Math.max(0, Math.min(docLen, s.to));
    if (to <= from) continue;
    builder.push(
      cmView.Decoration.mark({
        class: "tn-ink-mark tn-ink-" + s.ink,
      }).range(from, to)
    );
  }
  return cmView.Decoration.set(builder, true);
}

// FNV-1a 32-bit：用于判断文件是否整体变化，命中时可跳过锚点搜索
function hashText(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

// 在 [start, end] 内查找 needle，返回最靠近 near 的一次出现
function nearestOccurrence(text, needle, start, end, near) {
  if (!needle) return -1;
  let best = -1;
  let bestDist = Infinity;
  const lo = Math.max(0, start);
  let idx = text.indexOf(needle, lo);
  let guard = 0;
  while (idx !== -1 && idx <= end && guard < 256) {
    const dist = Math.abs(idx - near);
    if (dist < bestDist) {
      bestDist = dist;
      best = idx;
      if (dist === 0) break;
    }
    idx = text.indexOf(needle, idx + 1);
    guard++;
  }
  return best;
}

// 兼容 v1 [from, to, ink, snippet] 与 v2/v3 [from, to, ink, head, tail, ctxBefore, ctxAfter]
function resolvePersistedSpans(records, docText, docLenHint, docHash) {
  if (!Array.isArray(records) || !records.length) return [];
  const docLen = docText.length;
  const exactDoc = !!(docHash && docHash === hashText(docText));
  const resolved = [];
  const nearDocLen =
    Number.isFinite(docLenHint) && docLenHint > 0
      ? Math.abs(docLen - docLenHint) <= Math.max(64, docLenHint * 0.2)
      : false;

  for (const rec of records) {
    if (!Array.isArray(rec) || rec.length < 3) continue;
    const rawFrom = Math.floor(Number(rec[0]));
    const rawTo = Math.floor(Number(rec[1]));
    const ink = rec[2];
    const head = typeof rec[3] === "string" ? rec[3] : "";
    const tail = typeof rec[4] === "string" ? rec[4] : "";
    const ctxBefore = typeof rec[5] === "string" ? rec[5] : "";
    const ctxAfter = typeof rec[6] === "string" ? rec[6] : "";
    if (!INK_PRESETS[ink] || ink === "default") continue;
    if (!Number.isFinite(rawFrom) || !Number.isFinite(rawTo)) continue;
    const expectedLen = Math.max(0, rawTo - rawFrom);
    if (expectedLen <= 0) continue;

    let from = Math.max(0, Math.min(docLen, rawFrom));
    let to = Math.max(0, Math.min(docLen, from + expectedLen));

    if (exactDoc) {
      if (to > from) resolved.push({ from, to, ink });
      continue;
    }

    const headHit = head && docText.slice(from, Math.min(docLen, from + head.length)) === head;
    if (headHit) {
      // 快路径：头锚点就在原位置，尾锚点只用于修正终点
      if (tail && to - from >= tail.length) {
        const curTail = docText.slice(to - tail.length, to);
        if (curTail !== tail) {
          const tIdx = nearestOccurrence(docText, tail, to - 400, Math.min(docLen, to + 400), to - tail.length);
          if (tIdx !== -1) to = Math.min(docLen, tIdx + tail.length);
        }
      }
    } else if (head) {
      // 在全文范围内找候选，按“尾锚点 + 上下文 + 距离”打分
      let best = null;
      let idx = docText.indexOf(head);
      let guard = 0;
      while (idx !== -1 && guard < 128) {
        const candTo = idx + expectedLen;
        let score = 0;
        if (tail && candTo <= docLen && docText.slice(candTo - tail.length, candTo) === tail) score += 1000;
        if (ctxBefore && idx >= ctxBefore.length && docText.slice(idx - ctxBefore.length, idx) === ctxBefore) score += 300;
        if (ctxAfter && docText.slice(candTo, candTo + ctxAfter.length) === ctxAfter) score += 300;
        score -= Math.min(4000, Math.abs(idx - from)) * 0.1;
        if (!best || score > best.score) best = { idx, score };
        idx = docText.indexOf(head, idx + 1);
        guard++;
      }
      if (best) {
        from = best.idx;
        to = Math.min(docLen, from + expectedLen);
        if (tail) {
          const tIdx = nearestOccurrence(docText, tail, to - 400, Math.min(docLen, to + 400), to - tail.length);
          if (tIdx !== -1) to = Math.min(docLen, tIdx + tail.length);
        }
      } else if (tail) {
        const tIdx = nearestOccurrence(docText, tail, from - 800, Math.min(docLen, from + expectedLen + 800), from);
        if (tIdx !== -1) {
          from = Math.max(0, tIdx - (expectedLen - tail.length));
          to = Math.min(docLen, tIdx + tail.length);
        } else if (nearDocLen) {
          // 锚点全失效但文档长度接近：保守保留原偏移，避免整段墨水丢失
          from = Math.max(0, Math.min(docLen, rawFrom));
          to = Math.min(docLen, from + expectedLen);
        } else {
          continue;
        }
      } else if (nearDocLen) {
        from = Math.max(0, Math.min(docLen, rawFrom));
        to = Math.min(docLen, from + expectedLen);
      } else {
        continue;
      }
    } else if (tail) {
      const tIdx = nearestOccurrence(docText, tail, from - 800, Math.min(docLen, from + expectedLen + 800), from);
      if (tIdx !== -1) {
        from = Math.max(0, tIdx - (expectedLen - tail.length));
        to = Math.min(docLen, tIdx + tail.length);
      } else if (nearDocLen) {
        from = Math.max(0, Math.min(docLen, rawFrom));
        to = Math.min(docLen, from + expectedLen);
      } else {
        continue;
      }
    } else if (!nearDocLen) {
      continue;
    }

    if (to > from) resolved.push({ from, to, ink });
  }
  return normalizeSpans(resolved, docLen);
}

function computeLineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

function findInkAt(rawIdx, spans) {
  if (rawIdx < 0 || !spans.length) return null;
  let lo = 0;
  let hi = spans.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = spans[mid];
    if (rawIdx < s.from) hi = mid - 1;
    else if (rawIdx >= s.to) lo = mid + 1;
    else return s.ink;
  }
  return null;
}

function isCharEquivalent(domCh, srcCh) {
  if (domCh === srcCh) return true;
  if ((domCh === "“" || domCh === "”") && srcCh === "\"") return true;
  if ((domCh === "‘" || domCh === "’") && srcCh === "'") return true;
  if ((domCh === "—" || domCh === "–") && srcCh === "-") return true;
  if (domCh === "…" && srcCh === ".") return true;
  return false;
}

// Strip Markdown structural/inline syntax while keeping exact raw source offsets per visible char
function buildVisibleSourceMap(fullText, secFrom, secTo) {
  const chars = [];
  const rawIndices = [];
  let i = secFrom;
  let lineStart = true;
  let inFence = false;

  while (i < secTo) {
    const ch = fullText[i];

    if (ch === "\r") {
      i++;
      continue;
    }
    if (ch === "\n") {
      chars.push(" ");
      rawIndices.push(-1);
      i++;
      lineStart = true;
      continue;
    }

    if (lineStart) {
      let lineEnd = fullText.indexOf("\n", i);
      if (lineEnd === -1 || lineEnd > secTo) lineEnd = secTo;
      let ws = i;
      while (ws < lineEnd && (fullText[ws] === " " || fullText[ws] === "\t")) ws++;

      // Fenced code blocks (excluded from ink marks)
      if (fullText.startsWith("```", ws) || fullText.startsWith("~~~", ws)) {
        inFence = !inFence;
        i = lineEnd;
        continue;
      }
      if (inFence) {
        i = lineEnd;
        continue;
      }

      // Table delimiter row (| --- | :---: |)
      const lineSlice = fullText.slice(ws, lineEnd);
      if (lineSlice.includes("-") && /^\|?[\s:\-|]+\|?\s*$/.test(lineSlice)) {
        i = lineEnd;
        continue;
      }

      let p = ws;
      let consumed = false;

      // Blockquote prefix (> )
      while (p < lineEnd && fullText[p] === ">") {
        p++;
        if (p < lineEnd && fullText[p] === " ") p++;
        while (p < lineEnd && (fullText[p] === " " || fullText[p] === "\t")) p++;
        consumed = true;
      }

      // Callout header [!type] (skip token, keep custom title if present)
      if (consumed && fullText.startsWith("[!", p)) {
        const closeB = fullText.indexOf("]", p + 2);
        if (closeB !== -1 && closeB < lineEnd) {
          p = closeB + 1;
          if (p < lineEnd && (fullText[p] === "+" || fullText[p] === "-")) p++;
          while (p < lineEnd && (fullText[p] === " " || fullText[p] === "\t")) p++;
        }
      }

      // ATX Heading (# .. ######)
      if (p < lineEnd && fullText[p] === "#") {
        let h = p;
        while (h < lineEnd && fullText[h] === "#" && h - p < 6) h++;
        if (h < lineEnd && (fullText[h] === " " || fullText[h] === "\t")) {
          p = h + 1;
          while (p < lineEnd && (fullText[p] === " " || fullText[p] === "\t")) p++;
          consumed = true;
        }
      }

      // Unordered list (- / * / +) & optional task checkbox ([ ] / [x])
      if (
        p + 1 < lineEnd &&
        (fullText[p] === "-" || fullText[p] === "*" || fullText[p] === "+") &&
        (fullText[p + 1] === " " || fullText[p + 1] === "\t")
      ) {
        p += 2;
        while (p < lineEnd && (fullText[p] === " " || fullText[p] === "\t")) p++;
        if (
          p + 3 < lineEnd &&
          fullText[p] === "[" &&
          fullText[p + 2] === "]" &&
          (fullText[p + 3] === " " || fullText[p + 3] === "\t")
        ) {
          p += 4;
          while (p < lineEnd && (fullText[p] === " " || fullText[p] === "\t")) p++;
        }
        consumed = true;
      } else if (p < lineEnd && fullText[p] >= "0" && fullText[p] <= "9") {
        let d = p;
        while (d < lineEnd && fullText[d] >= "0" && fullText[d] <= "9") d++;
        if (
          d + 1 < lineEnd &&
          (fullText[d] === "." || fullText[d] === ")") &&
          (fullText[d + 1] === " " || fullText[d + 1] === "\t")
        ) {
          p = d + 2;
          while (p < lineEnd && (fullText[p] === " " || fullText[p] === "\t")) p++;
          consumed = true;
        }
      }

      if (consumed) {
        i = p;
        lineStart = false;
        continue;
      }
      if (ws > i) i = ws;
      lineStart = false;
      continue;
    }

    // Backslash escape
    if (ch === "\\" && i + 1 < secTo && fullText[i + 1] !== "\n") {
      chars.push(fullText[i + 1]);
      rawIndices.push(i + 1);
      i += 2;
      continue;
    }

    // Inline code `...` (excluded in TreeWalker, skip here to stay aligned)
    if (ch === "`") {
      let tickLen = 0;
      while (i + tickLen < secTo && fullText[i + tickLen] === "`") tickLen++;
      const closer = "`".repeat(tickLen);
      const endIdx = fullText.indexOf(closer, i + tickLen);
      if (endIdx !== -1 && endIdx < secTo) {
        i = endIdx + tickLen;
        continue;
      }
    }

    // Math $$...$$ or $...$ (excluded in TreeWalker)
    if (ch === "$") {
      if (fullText[i + 1] === "$") {
        const endIdx = fullText.indexOf("$$", i + 2);
        if (endIdx !== -1 && endIdx < secTo) {
          i = endIdx + 2;
          continue;
        }
      } else if (i + 1 < secTo && fullText[i + 1] !== " " && fullText[i + 1] !== "\n") {
        const endIdx = fullText.indexOf("$", i + 1);
        if (endIdx !== -1 && endIdx < secTo && fullText[endIdx - 1] !== " ") {
          i = endIdx + 1;
          continue;
        }
      }
    }

    // HTML comments & inline tags
    if (ch === "<") {
      if (fullText.startsWith("<!--", i)) {
        const endIdx = fullText.indexOf("-->", i + 4);
        if (endIdx !== -1 && endIdx < secTo) {
          i = endIdx + 3;
          continue;
        }
      } else {
        const gt = fullText.indexOf(">", i + 1);
        if (gt !== -1 && gt < secTo && gt - i < 160 && /^<\/?[a-zA-Z!]/.test(fullText.slice(i, gt + 1))) {
          i = gt + 1;
          continue;
        }
      }
    }

    // Obsidian comment %%...%%
    if (ch === "%" && fullText[i + 1] === "%") {
      const endIdx = fullText.indexOf("%%", i + 2);
      if (endIdx !== -1 && endIdx < secTo) {
        i = endIdx + 2;
        continue;
      }
    }

    // Wiki embed ![[...]]
    if (ch === "!" && fullText.startsWith("![[", i)) {
      const endIdx = fullText.indexOf("]]", i + 3);
      if (endIdx !== -1 && endIdx < secTo) {
        i = endIdx + 2;
        continue;
      }
    }

    // Wiki link [[target|alias]] or [[target]]
    if (ch === "[" && fullText[i + 1] === "[") {
      const endIdx = fullText.indexOf("]]", i + 2);
      if (endIdx !== -1 && endIdx < secTo) {
        const pipeIdx = fullText.indexOf("|", i + 2);
        const startText = pipeIdx !== -1 && pipeIdx < endIdx ? pipeIdx + 1 : i + 2;
        for (let k = startText; k < endIdx; k++) {
          chars.push(fullText[k]);
          rawIndices.push(k);
        }
        i = endIdx + 2;
        continue;
      }
    }

    // Markdown image ![alt](url)
    if (ch === "!" && fullText[i + 1] === "[") {
      const closeB = fullText.indexOf("]", i + 2);
      if (closeB !== -1 && closeB + 1 < secTo && fullText[closeB + 1] === "(") {
        const closeP = fullText.indexOf(")", closeB + 2);
        if (closeP !== -1 && closeP < secTo) {
          i = closeP + 1;
          continue;
        }
      }
    }

    // Markdown link [label](url)
    if (ch === "[") {
      const closeB = fullText.indexOf("]", i + 1);
      if (closeB !== -1 && closeB + 1 < secTo && fullText[closeB + 1] === "(") {
        const closeP = fullText.indexOf(")", closeB + 2);
        if (closeP !== -1 && closeP < secTo) {
          for (let k = i + 1; k < closeB; k++) {
            const ic = fullText[k];
            if (ic === "*" || ic === "_" || ic === "~" || ic === "=") continue;
            chars.push(ic);
            rawIndices.push(k);
          }
          i = closeP + 1;
          continue;
        }
      }
    }

    // Double emphasis / strike / highlight
    if ((ch === "*" || ch === "_" || ch === "~" || ch === "=") && fullText[i + 1] === ch) {
      i += 2;
      continue;
    }

    // Single emphasis * or _ (preserve snake_case)
    if (ch === "*") {
      i++;
      continue;
    }
    if (ch === "_") {
      const prevWord = i > secFrom && /[a-zA-Z0-9]/.test(fullText[i - 1]);
      const nextWord = i + 1 < secTo && /[a-zA-Z0-9]/.test(fullText[i + 1]);
      if (!(prevWord && nextWord)) {
        i++;
        continue;
      }
    }

    chars.push(ch);
    rawIndices.push(i);
    i++;
  }

  return { chars: chars.join(""), rawIndices };
}

function collectPaintableTextNodes(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node;
  while ((node = walker.nextNode())) {
    if (!node.nodeValue || !node.nodeValue.length) continue;
    if (
      node.parentElement &&
      node.parentElement.closest(".tn-ink-mark, code, pre, mjx-container, .math, script, style")
    ) {
      continue;
    }
    nodes.push(node);
  }
  return nodes;
}

function replaceTextNodeWithSegments(tNode, val, segments) {
  let hasInk = false;
  for (const seg of segments) {
    if (seg.ink) {
      hasInk = true;
      break;
    }
  }
  if (!hasInk || !tNode.parentNode) return;
  const frag = document.createDocumentFragment();
  for (const seg of segments) {
    const slice = val.slice(seg.start, seg.end);
    if (!slice) continue;
    if (seg.ink) {
      const span = document.createElement("span");
      span.className = "tn-ink-mark tn-ink-" + seg.ink;
      span.textContent = slice;
      frag.appendChild(span);
    } else {
      frag.appendChild(document.createTextNode(slice));
    }
  }
  tNode.parentNode.replaceChild(frag, tNode);
}

function paintElementWithSourceMap(el, visibleMap, sectionSpans) {
  const textNodes = collectPaintableTextNodes(el);
  if (!textNodes.length) return;
  const srcChars = visibleMap.chars;
  const srcRaw = visibleMap.rawIndices;
  const srcLen = srcChars.length;
  let cursor = 0;

  for (const tNode of textNodes) {
    const val = tNode.nodeValue;
    const len = val.length;
    const inkAt = new Array(len).fill(null);
    const matched = new Array(len).fill(false);

    for (let i = 0; i < len; i++) {
      const ch = val[i];
      if (/\s/.test(ch)) {
        while (cursor < srcLen && /\s/.test(srcChars[cursor])) cursor++;
        continue;
      }
      while (cursor < srcLen && /\s/.test(srcChars[cursor])) cursor++;
      if (cursor < srcLen && isCharEquivalent(ch, srcChars[cursor])) {
        const rIdx = srcRaw[cursor];
        inkAt[i] = findInkAt(rIdx, sectionSpans);
        matched[i] = true;
        cursor++;
        continue;
      }
      // Small forward lookahead to gracefully skip table pipes or minor markdown artifacts
      const maxLook = Math.min(srcLen, cursor + 80);
      let hit = -1;
      for (let k = cursor + 1; k < maxLook; k++) {
        if (isCharEquivalent(ch, srcChars[k])) {
          hit = k;
          break;
        }
      }
      if (hit !== -1) {
        const rIdx = srcRaw[hit];
        inkAt[i] = findInkAt(rIdx, sectionSpans);
        matched[i] = true;
        cursor = hit + 1;
      }
    }

    // Bridge tiny whitespace / smart-punctuation gaps inside same-color runs
    for (let i = 0; i < len; i++) {
      if (matched[i]) continue;
      let prevInk = null;
      for (let p = i - 1; p >= 0 && i - p <= 4; p--) {
        if (matched[p]) {
          prevInk = inkAt[p];
          break;
        }
      }
      if (!prevInk) continue;
      let nextInk = null;
      for (let n = i + 1; n < len && n - i <= 4; n++) {
        if (matched[n]) {
          nextInk = inkAt[n];
          break;
        }
      }
      if (nextInk === prevInk) {
        inkAt[i] = prevInk;
      }
    }

    // Group contiguous same-color runs into segments and replace once per TextNode
    const segments = [];
    let segStart = 0;
    let segInk = inkAt[0];
    for (let i = 1; i < len; i++) {
      if (inkAt[i] !== segInk) {
        segments.push({ start: segStart, end: i, ink: segInk });
        segStart = i;
        segInk = inkAt[i];
      }
    }
    segments.push({ start: segStart, end: len, ink: segInk });
    replaceTextNodeWithSegments(tNode, val, segments);
  }
}

// Fallback when ctx.getSectionInfo(el) is unavailable: multi-segment split without early break
function paintElementFallback(el, entry) {
  const targets = [];
  for (const rec of entry.spans) {
    const ink = rec && rec[2];
    if (!INK_PRESETS[ink] || ink === "default") continue;
    for (const rawPiece of [rec[3], rec[4]]) {
      if (typeof rawPiece !== "string" || !rawPiece.trim()) continue;
      const lines = rawPiece.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      for (const seg of lines) targets.push({ ink, text: seg });
    }
  }
  if (!targets.length) return;
  targets.sort((a, b) => b.text.length - a.text.length);
  const textNodes = collectPaintableTextNodes(el);
  for (const tNode of textNodes) {
    const val = tNode.nodeValue;
    const inkAt = new Array(val.length).fill(null);
    let anyMatch = false;
    for (const t of targets) {
      let pos = 0;
      while (pos < val.length) {
        const idx = val.indexOf(t.text, pos);
        if (idx === -1) break;
        let occupied = false;
        for (let k = idx; k < idx + t.text.length; k++) {
          if (inkAt[k] !== null) {
            occupied = true;
            break;
          }
        }
        if (!occupied) {
          for (let k = idx; k < idx + t.text.length; k++) inkAt[k] = t.ink;
          anyMatch = true;
        }
        pos = idx + t.text.length;
      }
    }
    if (!anyMatch) continue;
    const segments = [];
    let segStart = 0;
    let segInk = inkAt[0];
    for (let i = 1; i < val.length; i++) {
      if (inkAt[i] !== segInk) {
        segments.push({ start: segStart, end: i, ink: segInk });
        segStart = i;
        segInk = inkAt[i];
      }
    }
    segments.push({ start: segStart, end: val.length, ink: segInk });
    replaceTextNodeWithSegments(tNode, val, segments);
  }
}

class TypewriterInkEngine {
  constructor(plugin) {
    this.plugin = plugin;
    /* tn-patch:ink-vault-store-hydrate-fix-v1 */
    this.store = { version: 2, activeInk: "default", files: {} };
    this.loaded = false;
    this.dirty = false;
    this.saveTimer = null;
    this.lastUserInputAt = 0;
    this.hydrateEffect = cmState ? cmState.StateEffect.define() : null;
    this.inkField = null;
    this.hydratedViews = new WeakMap();
    this.readingCache = new Map();
    this.lastRenderedReadingVer = new Map();
    this.previewSyncTimers = new Map();
    this.pendingDocs = new Map();
    this.lastWrittenJson = null;
    this.lastBackupAt = 0;
    this.injectStyle();
  }

  getStorePath() {
    const configDir =
      (this.plugin && this.plugin.app && this.plugin.app.vault && this.plugin.app.vault.configDir) ||
      ".obsidian";
    return configDir.replace(/\/+$/, "") + "/typewriter-prelude-ink.json";
  }

  getBackupPath() {
    return this.getStorePath() + ".bak";
  }

  getLegacyStorePath() {
    const dir =
      (this.plugin && this.plugin.manifest && this.plugin.manifest.dir) ||
      ".obsidian/plugins/obsidian-typewriter-prelude-main";
    return dir.replace(/\/+$/, "") + "/ink-marks.json";
  }

  injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    const rules = [
      ".tn-nocturne-active:not(.tn-mode-off) .tn-ink-mark.tn-ink-victorian-red,",
      ".tn-nocturne-active:not(.tn-mode-off) .tn-ink-mark.tn-ink-victorian-red *{color:#8c1d24!important;}",
      ".tn-nocturne-active.tn-paper-dark:not(.tn-mode-off) .tn-ink-mark.tn-ink-victorian-red,",
      ".tn-nocturne-active.tn-paper-dark:not(.tn-mode-off) .tn-ink-mark.tn-ink-victorian-red *{color:#eb7c82!important;}",
      ".tn-nocturne-active:not(.tn-mode-off) .tn-ink-mark.tn-ink-klein-blue,",
      ".tn-nocturne-active:not(.tn-mode-off) .tn-ink-mark.tn-ink-klein-blue *{color:#002fa7!important;}",
      ".tn-nocturne-active.tn-paper-dark:not(.tn-mode-off) .tn-ink-mark.tn-ink-klein-blue,",
      ".tn-nocturne-active.tn-paper-dark:not(.tn-mode-off) .tn-ink-mark.tn-ink-klein-blue *{color:#6694ff!important;}",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"victorian-red\"]{--tn-active-ink:#8c1d24;}",
      ".tn-nocturne-active.tn-paper-dark:not(.tn-mode-off)[data-ink=\"victorian-red\"]{--tn-active-ink:#eb7c82;}",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"klein-blue\"]{--tn-active-ink:#002fa7;}",
      ".tn-nocturne-active.tn-paper-dark:not(.tn-mode-off)[data-ink=\"klein-blue\"]{--tn-active-ink:#6694ff;}",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"victorian-red\"] .cm-content,",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"klein-blue\"] .cm-content{caret-color:var(--tn-active-ink)!important;}",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"victorian-red\"] .cm-cursor,",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"victorian-red\"] .cm-dropCursor,",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"klein-blue\"] .cm-cursor,",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"klein-blue\"] .cm-dropCursor{border-left-color:var(--tn-active-ink)!important;filter:drop-shadow(0 0 2px color-mix(in srgb,var(--tn-active-ink) 48%,transparent))!important;}",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"victorian-red\"] .cm-cursor::after,",
      ".tn-nocturne-active:not(.tn-mode-off)[data-ink=\"klein-blue\"] .cm-cursor::after{background:var(--tn-active-ink)!important;box-shadow:0 0 2px color-mix(in srgb,var(--tn-active-ink) 52%,transparent)!important;}",
    ];
    style.textContent = rules.join("");
    document.head.appendChild(style);
  }

  isMachineSupported(style) {
    const curStyle =
      style ||
      (this.plugin && this.plugin.settings && this.plugin.settings.machineStyle) ||
      "classic";
    return SUPPORTED_INK_MACHINES.has(curStyle);
  }

  getConfiguredInk() {
    const cur = this.store && this.store.activeInk;
    return INK_PRESETS[cur] ? cur : "default";
  }

  getCurrent() {
    if (!this.isMachineSupported()) return "default";
    return this.getConfiguredInk();
  }

  onMachineStyleChange() {
    this.syncCaretDom();
    for (const st of this.plugin.stages.values()) {
      if (st && !st.destroyed) st.renderRail();
    }
    if (
      this.plugin.settingTab &&
      this.plugin.settingTab.containerEl &&
      this.plugin.settingTab.containerEl.isConnected
    ) {
      this.plugin.settingTab.display();
    }
  }

  getPreset(id) {
    return INK_PRESETS[id || this.getCurrent()] || INK_PRESETS.default;
  }

  markUserInput() {
    this.lastUserInputAt = Date.now();
  }

  async setInk(nextId, { showNotice = false, save = true } = {}) {
    const valid = INK_PRESETS[nextId] ? nextId : "default";
    this.store.activeInk = valid;
    this.syncCaretDom();
    for (const st of this.plugin.stages.values()) {
      if (st && !st.destroyed) st.renderRail();
    }
    if (save) {
      this.dirty = true;
      await this.flushStore();
    }
    if (showNotice) {
      new Notice("墨水切换：" + this.getPreset(valid).name);
    }
    if (
      this.plugin.settingTab &&
      this.plugin.settingTab.containerEl &&
      this.plugin.settingTab.containerEl.isConnected
    ) {
      this.plugin.settingTab.display();
    }
    return valid;
  }

  async cycle({ showNotice = true } = {}) {
    if (!this.isMachineSupported()) return "default";
    const cur = this.getConfiguredInk();
    const next = INK_ORDER[(INK_ORDER.indexOf(cur) + 1) % INK_ORDER.length];
    return this.setInk(next, { showNotice, save: true });
  }

  syncCaretDom() {
    const cur = this.getCurrent();
    document.querySelectorAll(".tn-nocturne-active").forEach((el) => {
      el.dataset.ink = cur;
    });
  }

  async loadStore() {
    const legacyInk =
      this.plugin && this.plugin.settings && INK_PRESETS[this.plugin.settings.inkColor]
        ? this.plugin.settings.inkColor
        : "default";
    let migrated = false;
    try {
      const adapter = this.plugin.app.vault.adapter;
      const filePath = this.getStorePath();
      const backupPath = this.getBackupPath();
      const mainExists = await adapter.exists(filePath);
      let parsed = null;
      let usedBackup = false;
      for (const candidate of [filePath, backupPath]) {
        try {
          if (!(await adapter.exists(candidate))) continue;
          const raw = await adapter.read(candidate);
          const data = JSON.parse(raw);
          if (data && typeof data.files === "object" && data.files) {
            parsed = data;
            usedBackup = candidate === backupPath;
            break;
          }
        } catch (err) {
          console.warn("Typewriter Prelude: failed to read ink store " + candidate, err);
        }
      }

      if (parsed) {
        const files = parsed.files;
        const activeInk = INK_PRESETS[parsed.activeInk] ? parsed.activeInk : legacyInk;
        this.store = { version: 2, activeInk, files };
        this.lastWrittenJson = JSON.stringify(this.store);
        if (usedBackup) {
          // 主文件损坏/缺失：用备份恢复并立即写回
          this.dirty = true;
          await this.flushStore();
        }
      } else if (!mainExists) {
        // 首次安装：尝试从旧版 ink-marks.json 迁移
        const legacyPath = this.getLegacyStorePath();
        let files = {};
        if (await adapter.exists(legacyPath)) {
          try {
            const raw = await adapter.read(legacyPath);
            const data = JSON.parse(raw);
            if (data && typeof data.files === "object" && data.files) {
              files = data.files;
              migrated = true;
            }
          } catch (err) {
            console.warn("Typewriter Prelude: failed to read legacy ink-marks.json.", err);
          }
        }
        if (legacyInk !== "default") migrated = true;
        this.store = { version: 2, activeInk: legacyInk, files };
        this.lastWrittenJson = null;
        if (migrated) {
          this.dirty = true;
          await this.flushStore();
        }
      } else {
        // 主文件存在但损坏且无备份：不把旧版数据误当成本次数据
        this.store = { version: 2, activeInk: legacyInk, files: {} };
        this.lastWrittenJson = null;
      }
    } catch (err) {
      console.warn("Typewriter Prelude: failed to load typewriter-prelude-ink.json.", err);
    }
    this.loaded = true;
    this.readingCache.clear();
    this.syncCaretDom();
    this.hydrateAllOpenLeaves();
  }

  scheduleSave() {
    this.dirty = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushStore();
    }, 600);
  }

  applyPendingDocMeta() {
    if (!this.pendingDocs.size) return;
    for (const [filePath, doc] of this.pendingDocs) {
      try {
        const entry = this.store.files[filePath];
        if (entry && doc) {
          entry.docLen = doc.length;
          entry.docHash = hashText(doc.toString());
        }
      } catch (_) {}
    }
    this.pendingDocs.clear();
  }

  async flushStore() {
    if (!this.dirty && !this.pendingDocs.size) return;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.dirty = false;
    this.applyPendingDocMeta();
    const filePath = this.getStorePath();
    const backupPath = this.getBackupPath();
    const tmpPath = filePath + ".tmp";
    try {
      const json = JSON.stringify(this.store);
      const adapter = this.plugin.app.vault.adapter;
      // 保留上一代成功写入的内容，主文件损坏时可用 .bak 恢复；
      // 节流到最多每 30 秒写一次，避免频繁磁盘/同步写入
      const now = Date.now();
      if (
        this.lastWrittenJson &&
        this.lastWrittenJson !== json &&
        now - this.lastBackupAt >= BACKUP_INTERVAL_MS
      ) {
        try {
          await adapter.write(backupPath, this.lastWrittenJson);
          this.lastBackupAt = now;
        } catch (_) {}
      }
      // 先写临时文件再替换，避免写到一半留下损坏的 JSON
      await adapter.write(tmpPath, json);
      try {
        await adapter.rename(tmpPath, filePath);
      } catch (_) {
        await adapter.write(filePath, json);
        try {
          await adapter.remove(tmpPath);
        } catch (_) {}
      }
      this.lastWrittenJson = json;
    } catch (err) {
      console.warn("Typewriter Prelude: failed to save ink-marks.json.", err);
    }
  }

  recordSpansForFile(filePath, spans, doc) {
    if (!filePath) return;
    this.readingCache.delete(filePath);
    if (!spans || !spans.length) {
      const prev = this.store.files[filePath];
      if (prev) {
        // 文档仍有内容时保留空记录，避免一次解析失败把整份墨迹永久删掉
        const docLen = doc && typeof doc.length === "number" ? doc.length : 0;
        if (docLen > 0) {
          this.store.files[filePath] = { updatedAt: Date.now(), spans: [] };
          this.pendingDocs.set(filePath, doc);
        } else {
          delete this.store.files[filePath];
          this.pendingDocs.delete(filePath);
        }
        this.scheduleSave();
      }
      return;
    }
    const serialized = [];
    for (const s of spans) {
      const spanLen = s.to - s.from;
      const head = doc.sliceString(s.from, s.from + Math.min(spanLen, ANCHOR_LEN));
      const tail = spanLen > ANCHOR_LEN ? doc.sliceString(s.to - ANCHOR_LEN, s.to) : "";
      // 前后上下文用于在重复文本中区分同名锚点
      const ctxBefore = doc.sliceString(Math.max(0, s.from - ANCHOR_LEN), s.from);
      const ctxAfter = doc.sliceString(s.to, Math.min(doc.length, s.to + ANCHOR_LEN));
      serialized.push([s.from, s.to, s.ink, head, tail, ctxBefore, ctxAfter]);
    }
    this.store.files[filePath] = {
      updatedAt: Date.now(),
      docLen: doc.length,
      spans: serialized,
    };
    this.pendingDocs.set(filePath, doc);
    this.scheduleSave();
  }

  onFileRename(file, oldPath) {
    if (!oldPath || !file || !file.path) return;
    this.readingCache.delete(oldPath);
    this.lastRenderedReadingVer.delete(oldPath);
    if (this.pendingDocs.has(oldPath)) {
      this.pendingDocs.set(file.path, this.pendingDocs.get(oldPath));
      this.pendingDocs.delete(oldPath);
    }
    if (this.store.files[oldPath]) {
      this.store.files[file.path] = this.store.files[oldPath];
      delete this.store.files[oldPath];
      this.scheduleSave();
    }
  }

  onFileDelete(file) {
    if (!file || !file.path) return;
    this.readingCache.delete(file.path);
    this.lastRenderedReadingVer.delete(file.path);
    this.pendingDocs.delete(file.path);
    if (this.store.files[file.path]) {
      delete this.store.files[file.path];
      this.scheduleSave();
    }
  }

  findLeafForCM(cm) {
    const leaves = this.plugin.getMarkdownLeaves();
    for (const leaf of leaves) {
      if (this.plugin.getCM(leaf.view) === cm) return leaf;
    }
    return null;
  }

  resolveFilePathForCM(cm) {
    const leaf = this.findLeafForCM(cm);
    if (leaf && leaf.view && leaf.view.file) return leaf.view.file.path;
    const active = this.plugin.getActiveView();
    if (active && this.plugin.getCM(active) === cm && active.file) return active.file.path;
    return null;
  }

  classifyTransaction(tr) {
    if (!this.plugin.settings || !this.plugin.settings.enabled) return "mapOnly";
    if (cmState && cmState.Transaction && tr.annotation(cmState.Transaction.remote)) return "mapOnly";
    if (tr.isUserEvent("undo") || tr.isUserEvent("redo")) return "mapOnly";
    const current = this.getCurrent();
    if (tr.isUserEvent("input")) return current === "default" ? "none" : "active";
    const recentKey = Date.now() - this.lastUserInputAt < 900 || !!this.plugin.isComposingText;
    if (recentKey) {
      let insertedTotal = 0;
      let insertedText = "";
      let pureInsertion = true;
      tr.changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
        if (toB > fromB) {
          insertedTotal += toB - fromB;
          insertedText += inserted.toString();
        }
        if (toA > fromA) pureInsertion = false;
      });
      // 未知输入法兜底：纯插入且体量较小、且不是纯空白（排版补空格）才视为用户输入
      if (pureInsertion && insertedTotal > 0 && insertedTotal <= 64 && !/^\s+$/.test(insertedText)) {
        return current === "default" ? "none" : "active";
      }
    }
    // 其余一律视为外部改写：新文本继承相邻墨色
    return "inherit";
  }

  createEditorExtension() {
    if (!cmState || !cmView || !this.hydrateEffect) return [];
    const engine = this;
    const hydrateEffect = this.hydrateEffect;
    const field = cmState.StateField.define({
      create() {
        return {
          spans: [],
          decorations: cmView.Decoration.none,
        };
      },
      update(value, tr) {
        for (const e of tr.effects) {
          if (e.is(hydrateEffect)) {
            const spans = normalizeSpans(e.value || [], tr.newDoc.length);
            return {
              spans,
              decorations: buildDecorations(spans, tr.newDoc.length) || cmView.Decoration.none,
            };
          }
        }
        if (!tr.docChanged) return value;
        const activeInk = engine.getCurrent();
        const mode = engine.classifyTransaction(tr);
        const nextSpans = mapAndUpdateSpans(value.spans, tr, activeInk, mode);
        return {
          spans: nextSpans,
          decorations: buildDecorations(nextSpans, tr.newDoc.length) || cmView.Decoration.none,
        };
      },
      provide: (f) => cmView.EditorView.decorations.from(f, (v) => v.decorations),
    });
    this.inkField = field;

    const syncPlugin = cmView.ViewPlugin.fromClass(
      class {
        constructor(view) {
          queueMicrotask(() => engine.hydrateCMView(view));
        }
        update(update) {
          if (!update.docChanged) return;
          const hasHydrate = update.transactions.some((t) =>
            t.effects.some((e) => e.is(hydrateEffect))
          );
          if (hasHydrate) return;
          if (!engine.loaded) return;
          const filePath = engine.resolveFilePathForCM(update.view);
          if (!filePath) return;
          if (engine.hydratedViews.get(update.view) !== filePath) {
            engine.hydrateCMView(update.view, filePath);
            return;
          }
          const stateVal = update.state.field(field, false);
          if (!stateVal) return;
          engine.recordSpansForFile(filePath, stateVal.spans, update.state.doc);
        }
      }
    );

    return [field, syncPlugin];
  }

  hydrateCMView(cm, explicitPath) {
    if (!this.loaded || !cm || !this.hydrateEffect || !this.inkField) return;
    if (!cm.state || cm.state.field(this.inkField, false) === undefined) return;
    const filePath = explicitPath || this.resolveFilePathForCM(cm);
    if (!filePath) return;
    if (this.hydratedViews.get(cm) === filePath) return;
    this.hydratedViews.set(cm, filePath);
    const entry = this.store.files[filePath];
    const docText = cm.state.doc.toString();
    const hadSpans = !!(entry && Array.isArray(entry.spans) && entry.spans.length);
    const spans = hadSpans ? resolvePersistedSpans(entry.spans, docText, entry.docLen, entry.docHash) : [];
    // 存储里有墨迹但锚点解析失败时，不要用空结果覆盖当前编辑器状态
    if (hadSpans && !spans.length) return;
    try {
      cm.dispatch({ effects: this.hydrateEffect.of(spans) });
    } catch (_) {}
  }

  // 手动修复：合并当前存储与上一代备份中能定位到的墨水，并立即刷新编辑器
  async repairFile(filePath, cm) {
    if (!filePath || !cm || !cm.state || !this.inkField) return 0;
    const docText = cm.state.doc.toString();
    const current = this.store.files[filePath];
    const currentSpans =
      current && Array.isArray(current.spans)
        ? resolvePersistedSpans(current.spans, docText, current.docLen, current.docHash)
        : [];
    let backupSpans = [];
    try {
      const adapter = this.plugin.app.vault.adapter;
      const backupPath = this.getBackupPath();
      if (await adapter.exists(backupPath)) {
        const data = JSON.parse(await adapter.read(backupPath));
        const backupEntry = data && data.files && data.files[filePath];
        if (backupEntry && Array.isArray(backupEntry.spans)) {
          backupSpans = resolvePersistedSpans(
            backupEntry.spans,
            docText,
            backupEntry.docLen,
            backupEntry.docHash
          );
        }
      }
    } catch (_) {}
    const merged = normalizeSpans([...currentSpans, ...backupSpans], docText.length);
    if (!merged.length) return 0;
    this.recordSpansForFile(filePath, merged, cm.state.doc);
    await this.flushStore();
    if (cm.state.field(this.inkField, false) !== undefined) {
      try {
        cm.dispatch({ effects: this.hydrateEffect.of(merged) });
      } catch (_) {}
    }
    return merged.length;
  }

  schedulePreviewSync(leaf, filePath) {
    if (!this.loaded || !leaf || !filePath) return;
    const prevTimer = this.previewSyncTimers.get(leaf);
    if (prevTimer) clearTimeout(prevTimer);
    const timer = setTimeout(() => {
      this.previewSyncTimers.delete(leaf);
      if (!leaf.view || !(leaf.view instanceof MarkdownView)) return;
      if (typeof leaf.view.getMode !== "function" || leaf.view.getMode() !== "preview") return;
      const curPath = leaf.view.file && leaf.view.file.path;
      if (curPath !== filePath) return;
      const entry = this.store.files[filePath];
      const targetVer = entry ? entry.updatedAt || 1 : 0;
      if (this.lastRenderedReadingVer.get(filePath) === targetVer) return;
      const previewEl = leaf.view.containerEl && leaf.view.containerEl.querySelector(".markdown-preview-view");
      const hasExistingMarks = !!(previewEl && previewEl.querySelector(".tn-ink-mark"));
      const hasTargetSpans = !!(entry && Array.isArray(entry.spans) && entry.spans.length > 0);
      if (!hasTargetSpans && !hasExistingMarks) {
        this.lastRenderedReadingVer.set(filePath, targetVer);
        return;
      }
      this.lastRenderedReadingVer.set(filePath, targetVer);
      if (leaf.view.previewMode && typeof leaf.view.previewMode.rerender === "function") {
        try {
          leaf.view.previewMode.rerender(true);
        } catch (_) {}
      }
    }, 80);
    this.previewSyncTimers.set(leaf, timer);
  }

  syncView(leaf) {
    if (!leaf || !leaf.view || !(leaf.view instanceof MarkdownView)) return;
    const filePath = leaf.view.file && leaf.view.file.path;
    if (!filePath) return;
    const isPreview = typeof leaf.view.getMode === "function" && leaf.view.getMode() === "preview";
    if (isPreview) {
      this.schedulePreviewSync(leaf, filePath);
      return;
    }
    const cm = this.plugin.getCM(leaf.view);
    if (cm) {
      this.hydrateCMView(cm, filePath);
    }
  }

  hydrateAllOpenLeaves() {
    for (const leaf of this.plugin.getMarkdownLeaves()) {
      this.syncView(leaf);
    }
  }

  getReadingContext(sourcePath, fullText, entry) {
    const updatedAt = entry.updatedAt || 0;
    const cached = this.readingCache.get(sourcePath);
    if (cached && cached.updatedAt === updatedAt && cached.text === fullText) {
      return cached;
    }
    const next = {
      updatedAt,
      text: fullText,
      lineStarts: computeLineStarts(fullText),
      spans: resolvePersistedSpans(entry.spans, fullText, entry.docLen, entry.docHash),
    };
    this.readingCache.set(sourcePath, next);
    return next;
  }

  // Precision reading-mode restoration via section offsets + Markdown visible-stream alignment
  applyReadingMarks(el, ctx) {
    if (!this.loaded || !el || !ctx || !ctx.sourcePath) return;
    const sourcePath = ctx.sourcePath;
    const entry = this.store.files[sourcePath];
    this.lastRenderedReadingVer.set(sourcePath, entry ? entry.updatedAt || 1 : 0);
    if (!entry || !Array.isArray(entry.spans) || !entry.spans.length) return;

    const info = typeof ctx.getSectionInfo === "function" ? ctx.getSectionInfo(el) : null;
    if (!info || typeof info.text !== "string") {
      paintElementFallback(el, entry);
      return;
    }

    const fullText = info.text;
    const rctx = this.getReadingContext(sourcePath, fullText, entry);
    if (!rctx.spans.length) return;

    const starts = rctx.lineStarts;
    const lineStart = Math.max(0, Math.min(starts.length - 1, info.lineStart));
    const lineEnd = Math.max(lineStart, Math.min(starts.length - 1, info.lineEnd));
    const secFrom = starts[lineStart];
    const secTo = lineEnd + 1 < starts.length ? starts[lineEnd + 1] : fullText.length;
    if (secTo <= secFrom) return;

    const sectionSpans = [];
    for (const s of rctx.spans) {
      if (s.to <= secFrom) continue;
      if (s.from >= secTo) break;
      const cf = Math.max(secFrom, s.from);
      const ct = Math.min(secTo, s.to);
      if (ct > cf) sectionSpans.push({ from: cf, to: ct, ink: s.ink });
    }
    if (!sectionSpans.length) return;

    const visibleMap = buildVisibleSourceMap(fullText, secFrom, secTo);
    if (!visibleMap.chars.length) return;
    paintElementWithSourceMap(el, visibleMap, sectionSpans);
  }

  destroy() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    for (const timer of this.previewSyncTimers.values()) {
      clearTimeout(timer);
    }
    this.previewSyncTimers.clear();
    this.readingCache.clear();
    this.lastRenderedReadingVer.clear();
    if (this.dirty || this.pendingDocs.size) {
      this.flushStore();
    }
    const styleEl = document.getElementById(STYLE_ID);
    if (styleEl) styleEl.remove();
    document.querySelectorAll(".tn-nocturne-active").forEach((el) => {
      delete el.dataset.ink;
    });
  }
}

module.exports = { TypewriterInkEngine, INK_PRESETS, INK_ORDER, SUPPORTED_INK_MACHINES };
