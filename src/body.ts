import { Component, getLanguage } from "obsidian";
import manifest from "../manifest.json";
import type { Found } from "./reader";
import type { Round } from "./round";
import type { Words } from "./words";

const SITE = "https://humanome.co";
const PATIENCE = 20000;
const MOST = 80;

export interface Shown { card: number; found: Found[]; at?: string; lang: string; round: Round | null }

/**
 * The 3D body: a page of humanome.co in a frame. It is told which structures to draw (their ids and names), never the words of a note.
 * What it shows is the last thing it was told; told before the page is ready, it is told again when it is.
 */
export class Body extends Component {
  private frame: HTMLIFrameElement | null = null;
  private said: HTMLElement | null = null;
  private shown: Shown | null = null;
  private ready = false;
  private timer = 0;

  constructor(private host: HTMLElement, private words: Words) {
    super();
  }

  onload(): void {
    this.registerDomEvent(this.host.win, "message", (event) => {
      if (event.origin !== SITE || event.source !== this.frame?.contentWindow) return;
      if ((event.data as { humanomePanel?: unknown } | null)?.humanomePanel !== "ready") return;
      this.ready = true;
      this.host.win.clearTimeout(this.timer);
      this.say(null);
      this.tell();
    });
    this.start();
  }

  onunload(): void {
    this.host.win.clearTimeout(this.timer);
    this.frame?.remove();
  }

  show(shown: Shown): void {
    this.shown = shown;
    this.tell();
  }

  private start(): void {
    this.frame?.remove();
    this.ready = false;
    this.say(null);
    this.frame = this.host.createEl("iframe", { cls: "humanome-frame", attr: { src: `${SITE}/embed/cards`, title: manifest.name, allow: "fullscreen", loading: "lazy" } });
    this.registerDomEvent(this.frame, "load", () => {
      // The page has arrived or was refused. One that never says it is ready is not the body.
      this.host.win.clearTimeout(this.timer);
      if (!this.ready) this.timer = this.host.win.setTimeout(() => { if (!this.ready) this.say(this.words.offline); }, PATIENCE);
    });
  }

  private say(what: string | null): void {
    this.said?.remove();
    this.said = null;
    this.frame?.toggle(!what);
    if (!what) return;
    this.said = this.host.createDiv({ cls: "humanome-said" });
    this.said.createEl("p", { text: what });
    this.registerDomEvent(this.said.createEl("button", { text: this.words.again }), "click", () => this.start());
  }

  private tell(): void {
    if (!this.ready || !this.shown) return;
    const { card, found, at, lang, round } = this.shown;
    // The panel shows a row of at most this many names. The one the cursor stands at is always among them.
    const names = found.slice(0, MOST), here = found.find((f) => f.id === at);
    if (here && !names.includes(here)) names.splice(-1, 1, here);
    this.frame?.contentWindow?.postMessage({
      humanomeCard: { card, note: true, side: "answer", lang, dark: this.host.doc.body.hasClass("theme-dark"), version: manifest.version, found: names.map(({ id, name }) => ({ id, name })), at, round },
    }, SITE);
  }
}

/** Obsidian's own language as the names and the panel know it. */
export const appLanguage = () => getLanguage().slice(0, 2);
