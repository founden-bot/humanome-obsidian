import { Decoration, ViewPlugin, type DecorationSet, type EditorView, type ViewUpdate } from "@codemirror/view";
import { editorInfoField } from "obsidian";
import type Humanome from "./main";
import { ownWords, type Found } from "./reader";

const MARK = Decoration.mark({ class: "humanome-name" });

/** The names of an editor: where they stand, underlined while the body is open, and the one the cursor is at. */
export class Marks {
  decorations: DecorationSet = Decoration.none;
  private found: Found[] = [];
  private timer = 0;

  constructor(private view: EditorView, private plugin: Humanome) {
    plugin.editors.add(this);
    this.later(0);
  }

  update(update: ViewUpdate): void {
    if (update.docChanged) {
      this.decorations = this.decorations.map(update.changes);
      this.found = [];
      this.later(400);
    } else if (update.selectionSet) this.follow();
  }

  destroy(): void {
    this.view.dom.win.clearTimeout(this.timer);
    this.plugin.editors.delete(this);
  }

  /** Reads the text again, soon: after a pause in the writing. */
  later(wait: number): void {
    const { win } = this.view.dom;
    win.clearTimeout(this.timer);
    this.timer = win.setTimeout(() => this.read(), wait);
  }

  private read(): void {
    const on = this.plugin.isOpen;
    this.found = on ? this.plugin.reader.every(ownWords(this.view.state.doc.toString())) : [];
    this.decorations = on && this.plugin.settings.underline ? Decoration.set(this.found.map((f) => MARK.range(f.from, f.to))) : Decoration.none;
    this.view.dispatch({});
    if (on) this.follow();
  }

  /** The name the cursor stands in, or else the one before it on its line: down a list of muscles, the body goes along. */
  private follow(): void {
    if (!this.found.length || !this.view.hasFocus) return;
    const { state } = this.view, { head } = state.selection.main, line = state.doc.lineAt(head);
    const here = this.found.filter((f) => f.from >= line.from && f.to <= line.to);
    const at = here.find((f) => f.from <= head && head <= f.to) ?? here.filter((f) => f.to < head).pop() ?? here[0];
    if (at) this.plugin.point(at.id, state.field(editorInfoField, false)?.file ?? null);
  }
}

export const marksOf = (plugin: Humanome) => ViewPlugin.define((view) => new Marks(view, plugin), { decorations: (marks) => marks.decorations });

/** The same names in a note that is read, not written: each becomes a word one can press. */
export function markRead(el: HTMLElement, plugin: Humanome): void {
  const texts: { node: Text; from: number }[] = [];
  let all = "", block: Element | null = null;
  const walk = el.doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest("code, pre, .math, .humanome-block, svg, button")) continue;
    // No name runs from one line of the note into the next.
    const line = parent.closest("p, li, td, th, h1, h2, h3, h4, h5, h6, dt, dd, figcaption, blockquote");
    if (line !== block) all += "\n";
    block = line;
    texts.push({ node: node as Text, from: all.length });
    all += node.textContent ?? "";
  }
  if (!all.trim()) return;
  // From the last to the first, so that a text is cut at its end and its start stays where it was.
  for (const found of plugin.reader.every(all).reverse()) {
    const text = texts.find((t) => t.from <= found.from && found.to <= t.from + t.node.length);
    if (!text) continue;
    const name = text.node.splitText(found.from - text.from);
    name.splitText(found.to - found.from);
    const mark = el.doc.createElement("span");
    mark.className = "humanome-name";
    mark.dataset.structure = found.id;
    name.replaceWith(mark);
    mark.append(name);
  }
}
