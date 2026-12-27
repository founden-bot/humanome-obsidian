import { MarkdownRenderChild, MarkdownView, Notice, Plugin, PluginSettingTab, TFile, TFolder, debounce, type App, type Editor, type SettingDefinitionItem } from "obsidian";
import { Body, appLanguage } from "./body";
import { markRead, marksOf, type Marks } from "./marks";
import names from "./names.json";
import { LANGUAGES, Reader, ownWords, type Found, type Names } from "./reader";
import { countOf, roundOf } from "./round";
import { BodyView, VIEW_TYPE } from "./view";
import { fill, wordsFor, type Words } from "./words";

interface Settings {
  /** "auto": the language Obsidian is set to. */
  language: string;
  underline: boolean;
}
const DEFAULTS: Settings = { language: "auto", underline: true };

/** One number for one note, so that what a student pressed in the panel stays while the note is open. */
const numberOf = (path: string) => [...path].reduce((n, c) => (n * 31 + (c.codePointAt(0) ?? 0)) >>> 0, 7) || 1;

export default class Humanome extends Plugin {
  settings: Settings = DEFAULTS;
  words: Words = wordsFor("en");
  reader!: Reader;
  readonly editors = new Set<Marks>();
  private at: { id: string; path: string | null } | null = null;
  /** Shows the note in hand, once however much happened at the same moment. */
  readonly changed = debounce(() => void this.show(), 60, true);

  async onload(): Promise<void> {
    this.words = wordsFor(appLanguage());
    this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<Settings> | null) };
    this.reader = new Reader(names as unknown as Names, this.language);
    const { words } = this, { workspace, vault } = this.app;

    this.registerView(VIEW_TYPE, (leaf) => new BodyView(leaf, this));
    this.addSettingTab(new Tab(this.app, this));
    this.addRibbonIcon("person-standing", words.open, () => void this.open());
    this.addCommand({ id: "open", name: words.open, callback: () => void this.open() });
    this.addCommand({ id: "quiz-note", name: words.quizNote, checkCallback: (checking) => {
      const file = workspace.getActiveFile();
      if (file?.extension !== "md") return false;
      if (!checking) void this.quiz([file], "note");
      return true;
    } });

    this.registerEditorExtension(marksOf(this));
    this.registerMarkdownPostProcessor((el) => markRead(el, this));
    this.registerMarkdownCodeBlockProcessor("3d-anatomy", (source, el, context) => {
      const found = this.reader.note(source);
      if (!found.length) return void el.createEl("p", { text: words.nothing, cls: "humanome-said" });
      context.addChild(new Block(el.createDiv({ cls: "humanome-block" }), this, found));
    });
    // The window of the notes, whichever window is in front (the settings have one of their own), and every note taken out into its own.
    this.addWindow(workspace.containerEl.doc);
    this.registerEvent(workspace.on("window-open", (_, win) => this.addWindow(win.document)));
    this.registerEvent(workspace.on("window-close", (_, win) => void this.windows.delete(win.document)));
    this.registerEvent(workspace.on("editor-menu", (menu, editor, context) => {
      const found = this.chosen(editor);
      if (found) menu.addItem((item) => item.setTitle(fill(words.show, found.name)).setIcon("person-standing").onClick(() => void this.open().then(() => this.point(found.id, context.file))));
    }));
    this.registerEvent(workspace.on("file-menu", (menu, file) => {
      if (file instanceof TFolder) menu.addItem((item) => item.setTitle(words.quizFolder).setIcon("person-standing").onClick(() => void this.quiz(notesIn(file), "folder")));
      else if (file instanceof TFile && file.extension === "md") menu.addItem((item) => item.setTitle(words.quizNote).setIcon("person-standing").onClick(() => void this.quiz([file], "note")));
    }));

    this.registerEvent(workspace.on("active-leaf-change", this.changed));
    this.registerEvent(workspace.on("file-open", this.changed));
    this.registerEvent(workspace.on("editor-change", debounce(this.changed, 400, true)));
    this.registerEvent(workspace.on("css-change", this.changed));
    this.registerEvent(vault.on("modify", this.changed));
    // The marks come and go with the panel.
    this.registerEvent(workspace.on("layout-change", () => this.mark()));
    workspace.onLayoutReady(() => this.mark());
  }

  get language(): string {
    return this.settings.language === "auto" ? appLanguage() : this.settings.language;
  }

  private get panels(): BodyView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap(({ view }) => (view instanceof BodyView ? [view] : []));
  }

  get isOpen(): boolean {
    return this.panels.length > 0;
  }

  private readonly windows = new Set<Document>();
  private addWindow(doc: Document): void {
    this.windows.add(doc);
    doc.body.toggleClass("humanome-open", this.isOpen && this.settings.underline);
    this.registerDomEvent(doc, "click", (event) => {
      const mark = (event.target as Element | null)?.closest<HTMLElement>(".humanome-name[data-structure]");
      if (mark?.dataset.structure && this.isOpen) this.point(mark.dataset.structure, this.app.workspace.getActiveFile());
    });
  }

  onunload(): void {
    for (const doc of this.windows) doc.body.removeClass("humanome-open");
  }

  private marked: boolean | null = null;
  /** Underlines the names, or takes the lines away, when the panel has opened or closed. */
  private mark(again = false): void {
    const on = this.isOpen;
    if (on === this.marked && !again) return;
    this.marked = on;
    for (const doc of this.windows) doc.body.toggleClass("humanome-open", on && this.settings.underline);
    for (const marks of this.editors) marks.later(0);
  }

  async change(some: Partial<Settings>): Promise<void> {
    this.settings = { ...this.settings, ...some };
    this.reader.use(this.language);
    this.mark(true);
    this.changed();
    await this.saveData(this.settings);
  }

  /** The structure a note stands at: the cursor came to it, or its name was pressed. */
  point(id: string, file: TFile | null): void {
    this.at = { id, path: file?.path ?? null };
    this.changed();
  }

  private async open(): Promise<void> {
    const { workspace } = this.app, leaf = workspace.getLeavesOfType(VIEW_TYPE)[0] ?? workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_TYPE, active: false });
    await workspace.revealLeaf(leaf);
    this.mark();
  }

  /** What is selected, or the name the cursor stands in. */
  private chosen(editor: Editor): Found | undefined {
    const selected = editor.getSelection();
    if (selected.trim()) return this.reader.note(selected)[0];
    const cursor = editor.getCursor();
    return this.reader.every(editor.getLine(cursor.line)).find((f) => f.from <= cursor.ch && cursor.ch <= f.to);
  }

  /** A note as it stands on the screen, saved or not. */
  private async textOf(file: TFile): Promise<string> {
    for (const { view } of this.app.workspace.getLeavesOfType("markdown")) if (view instanceof MarkdownView && view.file === file) return view.getViewData();
    return this.app.vault.cachedRead(file);
  }

  private async show(): Promise<void> {
    if (!this.isOpen) return;
    const file = this.app.workspace.getActiveFile(), note = file?.extension === "md" ? file : null;
    const found = note ? this.reader.note(ownWords(await this.textOf(note))) : [];
    const at = this.at?.path === note?.path ? this.at?.id : undefined;
    for (const panel of this.panels) panel.show({ card: note ? numberOf(note.path) : 0, found, at, lang: this.language, round: roundOf(found, "note") });
  }

  private async quiz(files: TFile[], campaign: string): Promise<void> {
    const found: Found[] = [];
    for (const file of files) found.push(...this.reader.note(await this.textOf(file)));
    const round = roundOf(found, campaign);
    if (round) window.open(round.url);
    else new Notice(fill(this.words.few, countOf(found)));
  }
}

const notesIn = (folder: TFolder): TFile[] => folder.children.flatMap((one) => (one instanceof TFolder ? notesIn(one) : one instanceof TFile && one.extension === "md" ? [one] : []));

/** The body placed in a note by a block of its own. */
class Block extends MarkdownRenderChild {
  constructor(el: HTMLElement, private plugin: Humanome, private found: Found[]) {
    super(el);
  }

  onload(): void {
    const body = this.addChild(new Body(this.containerEl, this.plugin.words));
    const show = () => body.show({ card: 1, found: this.found, lang: this.plugin.language, round: roundOf(this.found, "block") });
    this.registerEvent(this.plugin.app.workspace.on("css-change", show));
    show();
  }
}

class Tab extends PluginSettingTab {
  constructor(app: App, private humanome: Humanome) {
    super(app, humanome);
  }

  getControlValue(key: string): unknown {
    return this.humanome.settings[key as keyof Settings];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    await this.humanome.change({ [key]: value });
  }

  getSettingDefinitions(): SettingDefinitionItem<keyof Settings>[] {
    const { words } = this.humanome;
    return [
      { name: words.underline, desc: words.underlineWhy, control: { type: "toggle", key: "underline" } },
      { name: words.language, desc: words.languageWhy, control: { type: "dropdown", key: "language", options: { auto: words.auto, ...LANGUAGES } } },
    ];
  }
}
