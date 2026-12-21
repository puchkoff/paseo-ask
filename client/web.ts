import { Platform } from "react-native";

// The only DOM access in the plugin; on native every export is a no-op or returns the fallback.
declare const localStorage: { getItem(key: string): string | null; setItem(key: string, value: string): void };
type DomFile = { name: string; type: string };
type DomInput = { type: string; multiple: boolean; files: DomFile[] | null; onchange: (() => void) | null; click(): void };
type PasteEvent = { clipboardData: { files: DomFile[] } | null; preventDefault(): void };
type DomRect = { left: number; right: number; top: number; bottom: number; width: number; height: number };
type DomEl = {
  id: string;
  value?: string;
  focus?(): void;
  setSelectionRange?(start: number, end: number): void;
  isContentEditable?: boolean;
  tagName: string;
  parentElement: DomEl | null;
  closest(selector: string): DomEl | null;
  querySelector(selector: string): DomEl | null;
};
type DomButton = {
  textContent: string;
  offsetWidth: number;
  offsetHeight: number;
  style: Record<string, string>;
  setAttribute(name: string, value: string): void;
  addEventListener(type: "mousedown" | "click" | "mouseenter" | "mouseleave", fn: (e: { preventDefault(): void; stopPropagation(): void }) => void): void;
  getBoundingClientRect(): DomRect;
  remove(): void;
};
type DomBox = { id: string; style: Record<string, string>; appendChild(el: DomButton | DomTextarea | DomBox): void; contains(node: unknown): boolean; remove(): void };
type DomTextarea = {
  value: string;
  placeholder: string;
  rows: number;
  style: Record<string, string>;
  focus(): void;
};
type DomSelection = {
  rangeCount: number;
  isCollapsed: boolean;
  toString(): string;
  getRangeAt(i: number): { getBoundingClientRect(): DomRect; getClientRects(): ArrayLike<DomRect>; commonAncestorContainer: { parentElement: DomEl | null } & Partial<DomEl> };
  removeAllRanges(): void;
};
type DocEvent = "mousedown" | "paste" | "mouseup" | "keyup" | "keydown" | "scroll" | "selectionchange" | "focusin";
declare const document: {
  getElementById(id: string): { style: Record<string, string>; scrollHeight: number; focus(): void; remove(): void } | null;
  execCommand(command: "insertText", showUi: boolean, value: string): boolean;
  createElement(tag: "input"): DomInput;
  createElement(tag: "button"): DomButton;
  createElement(tag: "div"): DomBox;
  createElement(tag: "textarea"): DomTextarea;
  createElement(tag: "style"): { id: string; textContent: string };
  head: { appendChild(el: { id: string; textContent: string }): void };
  body: { appendChild(el: DomButton | DomBox): void; style: Record<string, string> };
  addEventListener(type: DocEvent, fn: (e: any) => void, capture?: boolean): void;
  removeEventListener(type: DocEvent, fn: (e: any) => void, capture?: boolean): void;
};
declare function getSelection(): DomSelection | null;
declare function getComputedStyle(el: unknown): { overflowY: string };
declare const CSS: { highlights?: { set(name: string, h: unknown): void; delete(name: string): void } } | undefined;
declare class Highlight {
  constructor(range: unknown);
}
declare function confirm(message: string): boolean;
declare class FileReader {
  result: string | null;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  readAsDataURL(file: DomFile): void;
}
type PointerLike = { clientX: number; clientY: number };
type KeyLike = { key: string; target: unknown; shiftKey: boolean; isComposing?: boolean; preventDefault(): void; stopPropagation(): void };
declare const innerWidth: number;
declare const innerHeight: number;
declare const window: {
  addEventListener(type: "pointermove" | "pointerup", fn: (e: PointerLike) => void): void;
  removeEventListener(type: "pointermove" | "pointerup", fn: (e: PointerLike) => void): void;
  addEventListener(type: "keydown", fn: (e: KeyLike) => void, capture: boolean): void;
  removeEventListener(type: "keydown", fn: (e: KeyLike) => void, capture: boolean): void;
};

const isWeb = Platform.OS === "web";

// Native has no dialog, so it says yes.
export const confirmed = (message: string) => !isWeb || confirm(message);

export function load<T extends object>(key: string, fallback: T): T {
  if (!isWeb) return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<T>) } : fallback;
  } catch {
    return fallback;
  }
}

// false: storage full or blocked, so the value isn't remembered.
export function save(key: string, value: object): boolean {
  if (!isWeb) return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// Scales an element's text; host Markdown takes no font size.
export function setZoom(nativeID: string, factor: number): void {
  const el = isWeb ? document.getElementById(nativeID) : null;
  if (el) el.style.zoom = String(factor);
}

// Follows the mouse on window, not on the element: RN responder moves get lost inside a Modal on desktop.
// Text selection is off meanwhile, or dragging past the window's edge selects the page under it.
export function followPointer(start: PointerLike, onMove: (dx: number, dy: number) => void, onEnd: () => void): void {
  if (!isWeb) return;
  const { style } = document.body;
  const prev = style.userSelect;
  style.userSelect = "none";
  getSelection()?.removeAllRanges();
  const move = (e: PointerLike) => onMove(e.clientX - start.clientX, e.clientY - start.clientY);
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    style.userSelect = prev;
    onEnd();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
}

// data is base64 without the "data:...;base64," prefix; dataUrl is kept for image previews.
export type PickedFile = { name: string; type: string; data: string; dataUrl: string };

function read(file: DomFile): Promise<PickedFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result ?? "";
      resolve({ name: file.name || "pasted", type: file.type, data: dataUrl.slice(dataUrl.indexOf(",") + 1), dataUrl });
    };
    reader.onerror = () => reject(new Error(`could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function pickFiles(onFiles: (files: Promise<PickedFile[]>) => void): void {
  if (!isWeb) return;
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.onchange = () => onFiles(Promise.all(Array.from(input.files ?? []).map(read)));
  input.click();
}

// Files on the clipboard (a pasted screenshot) are taken; plain text pastes go through untouched.
export function onPasteFiles(onFiles: (files: Promise<PickedFile[]>) => void): () => void {
  if (!isWeb) return () => {};
  const handler = (e: PasteEvent) => {
    const files = Array.from(e.clipboardData?.files ?? []);
    if (!files.length) return;
    e.preventDefault();
    onFiles(Promise.all(files.map(read)));
  };
  document.addEventListener("paste", handler);
  return () => document.removeEventListener("paste", handler);
}

export type SelectionColors = { background: string; foreground: string; border: string };

// The agent's composer: the nearest textarea above its paseo-ask-pill-<id> marker.
function composerOf(marker: DomEl | null): DomEl | null {
  for (let n = marker; n; n = n.parentElement) {
    const t = n.querySelector("textarea");
    if (t) return t;
  }
  return null;
}

// Appends to the composer as typed text: React sees the change and Ctrl+Z undoes it.
function insertInto(input: DomEl, text: string): void {
  const end = input.value?.length ?? 0;
  input.focus?.();
  input.setSelectionRange?.(end, end);
  document.execCommand("insertText", false, (end && !input.value?.endsWith("\n") ? "\n" : "") + text);
}

// Focus in a popup clears the page selection; a CSS highlight keeps the selected text marked while a popup is open.
const HELD = "paseo-ask-held";
export function holdSelection(): void {
  const sel = getSelection();
  if (!isWeb || !sel?.rangeCount || !CSS?.highlights || typeof Highlight === "undefined") return;
  if (!document.getElementById("paseo-ask-held-style")) {
    const style = document.createElement("style");
    style.id = "paseo-ask-held-style";
    style.textContent = `::highlight(${HELD}) { background-color: Highlight; color: HighlightText; }`;
    document.head.appendChild(style);
  }
  CSS.highlights.set(HELD, new Highlight(sel.getRangeAt(0)));
}
export const releaseSelection = () => void (isWeb && CSS?.highlights?.delete(HELD));

// A small box under the selection for a note: Go (or Enter) sends, Insert only fills the composer; Escape or a click outside drops it.
function notePopup(colors: SelectionColors, at: { center: number; top: number }, onGo: (note: string) => void, onInsert: (note: string) => void): void {
  document.getElementById("paseo-ask-quote")?.remove();
  const box = document.createElement("div");
  box.id = "paseo-ask-quote";
  Object.assign(box.style, {
    position: "fixed",
    zIndex: "2147483647",
    left: `${Math.max(8, Math.min(at.center - 280, innerWidth - 568))}px`,
    top: `${Math.max(8, Math.min(at.top, innerHeight - 260))}px`,
    width: "560px",
    padding: "14px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    borderRadius: "14px",
    border: `1px solid ${colors.border}`,
    background: colors.background,
    boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
  });
  const input = document.createElement("textarea");
  input.placeholder = "Your text after the quote";
  input.rows = 5;
  Object.assign(input.style, {
    resize: "vertical",
    border: `1px solid ${colors.border}`,
    borderRadius: "8px",
    padding: "10px 12px",
    background: "transparent",
    color: colors.foreground,
    font: "17px system-ui, sans-serif",
    outline: "none",
  });
  const button = (label: string, title: string, onClick: (note: string) => void) => {
  const go = document.createElement("button");
  go.textContent = label;
  go.setAttribute("title", title);
  go.addEventListener("click", () => submit(onClick));
  Object.assign(go.style, {
    padding: "9px 22px",
    borderRadius: "999px",
    border: `1px solid ${colors.border}`,
    background: colors.background,
    color: colors.foreground,
    font: "500 17px system-ui, sans-serif",
    cursor: "pointer",
  });
  return go;
  };
  const close = () => {
    releaseSelection();
    box.remove();
    document.removeEventListener("mousedown", outside, true);
    window.removeEventListener("keydown", onKey, true);
  };
  const outside = (e: { target: unknown }) => {
    if (!box.contains(e.target)) close();
  };
  const submit = (then: (note: string) => void) => {
    const note = input.value.trim();
    close();
    then(note);
  };
  // Window capture runs before the app's own key handlers, which otherwise swallow Enter.
  const onKey = (e: KeyLike) => {
    if (e.target !== input) return;
    if (e.key === "Escape") close();
    else if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      submit(onGo);
    }
  };
  window.addEventListener("keydown", onKey, true);
  box.appendChild(input);
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", justifyContent: "flex-end", gap: "8px" });
  row.appendChild(button("Insert", "Put the quote and note into the message box without sending", onInsert));
  row.appendChild(button("Go", "Send the quote and note to the agent now", onGo));
  box.appendChild(row);
  document.body.appendChild(box);
  document.addEventListener("mousedown", outside, true);
  input.focus();
}

// A 💬 marker right of quoted source text jumps to the newest chat message carrying that quote;
// a ⤴ marker right of that message jumps back. The page's DOM types are hand-declared above, so this block goes through any.
type QuoteMark = { range: any; text: string; icon: any; back: any; target: any; searched: number };
const marks: QuoteMark[] = [];
let markTimer: ReturnType<typeof setInterval> | null = null;
const dom = () => document as any;

function scrollerOf(el: any): any {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

// Shows icon at the right of block, level with row, only while row is inside its scroll view.
function pin(icon: any, block: any, row: DomRect | undefined): void {
  const scroller = scrollerOf(block);
  const view = scroller?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight, right: innerWidth };
  // A hidden panel keeps its nodes connected but reports all-zero rects, which would park the icon at the window corner.
  const hidden = !row || (!row.width && !row.height) || !block.getClientRects().length;
  if (hidden || row.top < view.top || row.bottom > view.bottom) {
    icon.style.display = "none";
    return;
  }
  icon.style.display = "flex";
  // In the right margin like a footnote: past a whole table, not the cell, so it never covers the next column.
  const right = (block.closest("table") ?? block).getBoundingClientRect().right;
  icon.style.left = `${Math.min(right + 8, view.right - 48, innerWidth - 48)}px`;
  // Raised above the line like a footnote mark, so it covers less text.
  icon.style.top = `${row.top - 18}px`;
}

function findQuote(mark: QuoteMark): any {
  const lines = mark.text.split("\n").map((l) => l.trim()).filter(Boolean);
  const probe = (lines[0] ?? "").slice(0, 80);
  if (!probe) return null;
  const src = mark.range.commonAncestorContainer;
  const hits = (Array.from(dom().querySelectorAll("blockquote")) as any[]).filter(
    (q) => q.textContent?.includes(probe) && !q.contains(src) && !q.closest("#paseo-ask-window"),
  );
  // User messages may show "> text" as plain text, not a blockquote: then the innermost element holding it.
  const plain = (Array.from(dom().querySelectorAll("p, span, div")) as any[]).filter(
    (el) => el.textContent?.includes(`> ${probe}`) && !el.contains(src) && !el.closest("#paseo-ask-window, #paseo-ask-quote") &&
      !Array.from(el.children as ArrayLike<any>).some((c) => c.textContent?.includes(`> ${probe}`)),
  );
  return hits[hits.length - 1] ?? plain[plain.length - 1] ?? null;
}

// The target is cached; a lost one is searched again at most every 2 s, since the search walks the page.
function targetOf(mark: QuoteMark, force = false): any {
  if (mark.target?.isConnected) return mark.target;
  if (!force && Date.now() - mark.searched < 2000) return null;
  mark.searched = Date.now();
  return (mark.target = findQuote(mark));
}

function flash(el: any): void {
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  const prev = el.style.outline;
  el.style.outline = "2px solid #f59e0b";
  el.style.outlineOffset = "2px";
  setTimeout(() => (el.style.outline = prev), 1500);
}

function placeMarks(): void {
  for (const mark of marks) {
    const start = mark.range.startContainer;
    if (start?.isConnected) {
      const host = (start.nodeType === 1 ? start : start.parentElement) as any;
      const block = host.closest("p, li, pre, blockquote, td, h1, h2, h3, h4, h5, h6, div") ?? host;
      pin(mark.icon, block, Array.from(mark.range.getClientRects() as ArrayLike<DomRect>).find((x) => x.width || x.height));
    } else mark.icon.style.display = "none";
    const t = targetOf(mark);
    if (t) pin(mark.back, t, t.getBoundingClientRect());
    else mark.back.style.display = "none";
  }
}

function goToQuote(mark: QuoteMark): void {
  const t = targetOf(mark, true);
  if (t) flash(t);
}

function goToSource(mark: QuoteMark): void {
  const start = mark.range.startContainer;
  if (!start?.isConnected) return;
  const host = (start.nodeType === 1 ? start : start.parentElement) as any;
  flash(host.closest("p, li, pre, blockquote, td, h1, h2, h3, h4, h5, h6") ?? host);
}

function markIcon(label: string, title: string): any {
  const icon = dom().createElement("button");
  icon.textContent = label;
  icon.setAttribute("title", title);
  Object.assign(icon.style, {
    position: "fixed",
    zIndex: "2147483646",
    width: "40px",
    height: "40px",
    padding: "0",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "8px",
    border: "1.5px solid #f97316",
    background: "#fff",
    color: "#ea580c",
    boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
    font: "22px system-ui, sans-serif",
    cursor: "pointer",
  });
  icon.addEventListener("mousedown", (e: any) => e.preventDefault());
  dom().body.appendChild(icon);
  return icon;
}

function addQuoteMark(range: any, text: string): void {
  const mark: QuoteMark = {
    range: range.cloneRange(),
    text,
    icon: markIcon("💬", "Go to the quote in the chat (right-click to remove)"),
    back: markIcon("⤴", "Back to where this was quoted from (right-click to remove)"),
    target: null,
    searched: 0,
  };
  mark.icon.addEventListener("click", () => goToQuote(mark));
  mark.back.addEventListener("click", () => goToSource(mark));
  const remove = (e: any) => {
    e.preventDefault();
    mark.icon.remove();
    mark.back.remove();
    marks.splice(marks.indexOf(mark), 1);
  };
  mark.icon.addEventListener("contextmenu", remove);
  mark.back.addEventListener("contextmenu", remove);
  marks.push(mark);
  placeMarks();
  if (!markTimer) {
    dom().addEventListener("scroll", placeMarks, true);
    markTimer = setInterval(placeMarks, 400);
  }
}

// Ask, Ask in side panel, Quote, Tell me more and Ask in new chat icon buttons under text selected anywhere in the app (not in inputs or the Ask window).
// agentId comes from the paseo-ask-pill-<id> marker the composer pill renders in the same agent panel;
// "Ask in new chat" and "Quote" show only there; Quote asks for a note in a small box, then puts the quoted
// selection and the note into that agent's composer.
export function watchSelection(
  colors: SelectionColors,
  quote: (text: string) => string,
  onAsk: (text: string, agentId: string | null) => void,
  onNewChat: (text: string, agentId: string) => void,
  onMore: (text: string, agentId: string | null) => void,
  onSend: (message: string, agentId: string) => void,
  onSide: (text: string, agentId: string) => void,
): () => void {
  if (!isWeb) return () => {};
  let buttons: DomButton[] = [];
  // Electron shows no native title tooltip, so hover draws its own label under the button.
  let tip: DomBox | null = null;
  const hideTip = () => (tip?.remove(), (tip = null));
  const showTip = (b: DomButton, text: string) => {
    hideTip();
    const t = document.createElement("div");
    t.id = "paseo-ask-tip";
    (t as unknown as { textContent: string }).textContent = text;
    const r = b.getBoundingClientRect();
    Object.assign(t.style, {
      position: "fixed",
      zIndex: "2147483647",
      left: `${Math.max(8, Math.min(r.left, innerWidth - 268))}px`,
      top: `${r.bottom + 6}px`,
      maxWidth: "260px",
      padding: "5px 9px",
      borderRadius: "6px",
      background: colors.foreground,
      color: colors.background,
      font: "13px system-ui, sans-serif",
      pointerEvents: "none",
    });
    document.body.appendChild(t);
    tip = t;
  };
  const hide = () => {
    hideTip();
    for (const b of buttons) b.remove();
    buttons = [];
  };
  const markerOf = (el: DomEl | null): DomEl | null => {
    for (let n = el; n; n = n.parentElement) {
      const marker = n.querySelector('[id^="paseo-ask-pill-"]');
      if (marker) return marker;
    }
    return null;
  };
  const show = () => {
    hide();
    if (getSelection()?.isCollapsed === false) releaseSelection();
    const sel = getSelection();
    const text = sel && !sel.isCollapsed ? sel.toString().trim() : "";
    if (!sel || !text || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const node = range.commonAncestorContainer;
    const el = (node.tagName ? node : node.parentElement) as DomEl | null;
    if (!el || el.closest("input, textarea, [contenteditable=true], #paseo-ask-window, #paseo-ask-quote")) return;
    // Last line box = where the selection ends; the buttons sit just below its right end.
    const rects = Array.from(range.getClientRects()).filter((x) => x.width || x.height);
    const r = rects[rects.length - 1] ?? range.getBoundingClientRect();
    if (!r.width && !r.height) return;
    const marker = markerOf(el);
    const agentId = marker ? marker.id.slice("paseo-ask-pill-".length) : null;
    const composer = composerOf(marker);
    // Icon-only round buttons; the tooltip names each one.
    const add = (icon: string, aria: string, onClick: () => void) => {
      const b = document.createElement("button");
      b.textContent = icon;
      b.setAttribute("aria-label", aria);
      b.addEventListener("mouseenter", () => showTip(b, aria));
      b.addEventListener("mouseleave", hideTip);
      Object.assign(b.style, {
        position: "fixed",
        zIndex: "2147483647",
        width: "42px",
        height: "42px",
        padding: "0",
        borderRadius: "999px",
        border: `1px solid ${colors.border}`,
        background: colors.background,
        color: colors.foreground,
        font: "500 21px system-ui, sans-serif",
        boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        cursor: "pointer",
      });
      // mousedown would clear the selection before click reads it.
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        hide();
        holdSelection();
        getSelection()?.removeAllRanges();
        onClick();
      });
      document.body.appendChild(b);
      buttons.push(b);
    };
    add("?", "Ask about the selection", () => onAsk(text, agentId));
    if (composer)
      add("❝", "Quote the selection in the agent's message", () =>
        notePopup(
          colors,
          // Centered under the whole selection, not its last line's start, so it doesn't drift right.
          { center: (({ left, right }) => (left + right) / 2)(range.getBoundingClientRect()), top: r.bottom + 4 },
          (note) => (addQuoteMark(range, text), agentId ? onSend(quote(text) + note, agentId) : insertInto(composer, quote(text) + note)),
          (note) => (addQuoteMark(range, text), insertInto(composer, quote(text) + note)),
        ),
      );
    add("⋯", "Tell me more: send the quoted selection with Tell me more to the agent", () => (releaseSelection(), onMore(text, agentId)));
    if (agentId) add("⑂", "Ask in new chat: ask about the selection in a new chat forked from this agent", () => onNewChat(text, agentId));
    if (agentId) add("◧", "Ask about the selection in the side panel", () => onSide(text, agentId));
    // Keep them on screen: pull in from the right edge, and put them above the end when there's no room below.
    const gap = 6;
    const width = buttons.reduce((w, b) => w + b.offsetWidth, gap * (buttons.length - 1));
    const height = buttons[0].offsetHeight;
    let left = Math.max(8, Math.min(r.right + 2, innerWidth - width - 8));
    const top = r.bottom + 4 + height > innerHeight - 8 ? Math.max(8, r.top - height - 4) : r.bottom + 4;
    for (const b of buttons) {
      b.style.left = `${left}px`;
      b.style.top = `${top}px`;
      left += b.offsetWidth + gap;
    }
  };
  // After mouseup the selection is final; defer one tick so a click that clears it is seen.
  const onUp = () => setTimeout(show, 0);
  const onKey = (e: { key: string }) => (e.key === "Escape" ? hide() : e.key.startsWith("Shift") || e.key.startsWith("Arrow") ? setTimeout(show, 0) : undefined);
  const onChange = () => {
    if (getSelection()?.isCollapsed) hide();
  };
  document.addEventListener("mouseup", onUp);
  document.addEventListener("keyup", onKey);
  document.addEventListener("selectionchange", onChange);
  document.addEventListener("scroll", hide, true);
  return () => {
    hide();
    document.removeEventListener("mouseup", onUp);
    document.removeEventListener("keyup", onKey);
    document.removeEventListener("selectionchange", onChange);
    document.removeEventListener("scroll", hide, true);
  };
}

// Web textareas don't grow with their text: size to content, capped at max, scrolling beyond it.
// Native multiline inputs grow on their own and only need the maxHeight style.
export function autoGrow(nativeID: string, max: number): void {
  const el = isWeb ? document.getElementById(nativeID) : null;
  if (!el) return;
  el.style.height = "auto";
  const h = Math.min(el.scrollHeight, max);
  el.style.height = `${h}px`;
  el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
}

// Paseo's own composer settings (Settings → General), so Ask sends like the main window.
// Web keeps them in localStorage; native gets the app defaults.
export type SendSettings = { sendBehavior: "steer" | "interrupt" | "queue"; sendShortcut: "enter" | "mod-enter" };
export function sendSettings(): SendSettings {
  const fallback: SendSettings = { sendBehavior: "steer", sendShortcut: "enter" };
  const s = load<Partial<SendSettings>>("@paseo:app-settings", {});
  return {
    sendBehavior: s.sendBehavior === "queue" || s.sendBehavior === "interrupt" ? s.sendBehavior : fallback.sendBehavior,
    sendShortcut: s.sendShortcut === "mod-enter" ? "mod-enter" : fallback.sendShortcut,
  };
}

export const focusById = (id: string) => void (isWeb && document.getElementById(id)?.focus());

// Focus with the caret after the text: a focused textarea otherwise puts it at the start.
export function focusEnd(id: string): void {
  const el = isWeb ? (document.getElementById(id) as unknown as DomEl | null) : null;
  const end = el?.value?.length ?? 0;
  el?.focus?.();
  el?.setSelectionRange?.(end, end);
}

// The Modal focus trap (react-native-web ModalFocusTrap) sends focus that left the window, e.g. to the
// app's composer, to the modal's first focusable: the backdrop. Moves it on to the input.
export function keepFocus(backdropId: string, inputId: string): () => void {
  if (!isWeb) return () => {};
  const handler = (e: { target: { id?: string } | null }) => {
    if (e.target?.id === backdropId) focusById(inputId);
  };
  document.addEventListener("focusin", handler, true);
  return () => document.removeEventListener("focusin", handler, true);
}
