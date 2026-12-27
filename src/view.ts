import { ItemView, type WorkspaceLeaf } from "obsidian";
import { Body, type Shown } from "./body";
import type Humanome from "./main";

export const VIEW_TYPE = "humanome-3d-anatomy";

/** The body beside the notes. */
export class BodyView extends ItemView {
  private body: Body | null = null;

  constructor(leaf: WorkspaceLeaf, private plugin: Humanome) {
    super(leaf);
    this.icon = "person-standing";
    this.navigation = false;
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return this.plugin.manifest.name;
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass("humanome-panel");
    this.body = this.addChild(new Body(this.contentEl, this.plugin.words));
    this.plugin.changed();
  }

  async onClose(): Promise<void> {
    this.body = null;
    this.plugin.changed();
  }

  show(shown: Shown): void {
    this.body?.show(shown);
  }
}
