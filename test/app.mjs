/**
 * The plugin in the real Obsidian app, on Linux under a virtual screen: node test/app.mjs <folder of the unpacked AppImage>.
 * Opens a student's notes beside the 3D body on humanome.co, moves through them, starts the quizzes, and leaves pictures in shots/.
 * PANEL=stub puts an empty page in place of the body, to test the plugin without the site.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const ID = JSON.parse(readFileSync("manifest.json", "utf8")).id, stub = process.env.PANEL === "stub";
const app = resolve(process.argv[2]);
const root = mkdtempSync(join(tmpdir(), "vault-")), vault = join(root, "Anatomy"), home = join(root, "home"), plugin = join(vault, ".obsidian/plugins", ID);
for (const folder of [plugin, home, "shots", join(vault, "Lower limb")]) mkdirSync(folder, { recursive: true });
for (const file of ["main.js", "manifest.json", "styles.css"]) copyFileSync(file, join(plugin, file));
writeFileSync(join(vault, ".obsidian/community-plugins.json"), JSON.stringify([ID]));
const notes = {
  "Rotator cuff": `---\ntags: [shoulder]\n---\n# Rotator cuff\n\nFour muscles hold the head of the [[Humerus]] in its socket.\n\n- **Supraspinatus** starts abduction, then the deltoid takes over\n- **Infraspinatus** and teres minor rotate the arm outwards\n- **Subscapularis** rotates it inwards\n\n## Nerves\n\nThe axillary nerve winds round the surgical neck of the humerus and supplies the deltoid and teres minor. The suprascapular nerve supplies supraspinatus and infraspinatus.\n`,
  "Placed": "# Placed in the note\n\n```3d-anatomy\nnephron loop\nglomerulus\n```\n",
  "Shopping": "# Shopping\n\nBread, milk and a birthday card.\n",
  "Lower limb/Thigh": "# Thigh\n\nSartorius, rectus femoris and gracilis.\n",
  "Lower limb/Leg": "# Leg\n\nTibialis anterior and the fibula.\n",
};
for (const [name, text] of Object.entries(notes)) writeFileSync(join(vault, `${name}.md`), text);
writeFileSync(join(home, "obsidian.json"), JSON.stringify({ vaults: { a1b2c3d4e5f60718: { path: vault, ts: Date.now(), open: true } } }));

// The size of the window, as Obsidian keeps it: wide enough that no line of a list breaks.
writeFileSync(join(home, "a1b2c3d4e5f60718.json"), JSON.stringify({ x: 0, y: 0, width: 1440, height: 900, isMaximized: false, devTools: false, zoom: 0 }));
const obsidian = spawn(join(app, "obsidian"), ["--no-sandbox", "--mute-audio", "--window-size=1440,900", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--remote-debugging-port=9333", `--user-data-dir=${home}`], { stdio: "ignore" });
let page;
const until = async (what, check, seconds = 40) => {
  for (let tries = 0; tries < seconds * 4; tries += 1) {
    const value = await Promise.resolve().then(check).catch(() => null);
    if (value) return value;
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`Never saw ${what}`);
};
const step = (what) => console.log(`${process.uptime().toFixed(0).padStart(4)} s  ${what}`);

try {
  const browser = await until("the debugger", () => chromium.connectOverCDP("http://127.0.0.1:9333"));
  page = await until("the vault", async () => {
    for (const one of browser.contexts().flatMap((context) => context.pages())) if (await one.evaluate(() => Boolean(window.app?.workspace?.layoutReady))) return one;
    return null;
  });
  page.on("pageerror", (error) => { console.error("page error:", error.message); process.exitCode = 1; });
  if (stub) await page.context().route("https://humanome.co/embed/cards", (route) => route.fulfill({ contentType: "text/html", body: `<div role=group></div><h1></h1><script>
    let last; addEventListener("message", (e) => { const c = e.data.humanomeCard; if (!c) return; window.humanomeCard = c;
      document.querySelector("[role=group]").innerHTML = c.found.map((f) => "<button>" + f.name + "</button>").join("");
      document.querySelector("h1").textContent = (c.found.find((f) => f.id === c.at) ?? c.found[0])?.name ?? ""; });
    parent.postMessage({ humanomePanel: "ready" }, "*");</script>` }));
  await page.getByRole("button", { name: /trust author/i }).click({ timeout: 8000 }).catch(() => step("no trust question"));
  await page.keyboard.press("Escape");
  await until("the plugin", () => page.evaluate((id) => Boolean(window.app.plugins.plugins[id]), ID));
  // Switched on from the settings, which have a window of their own in front.
  await page.evaluate(async (id) => { window.app.setting.open(); await new Promise((done) => setTimeout(done, 1200)); await window.app.plugins.disablePlugin(id); await window.app.plugins.enablePlugin(id); }, ID);
  step(`switched on while ${await page.evaluate(() => (window.activeWindow === window ? "the notes are" : "the settings are"))} in front`);
  await page.evaluate(() => window.app.setting.close());
  await until("the notes in front", () => page.evaluate(() => window.activeWindow === window), 10).catch(() => step("the settings stay the active window"));
  step(`the plugin runs in ${await page.evaluate(() => navigator.userAgent.match(/obsidian\/[\d.]+/i)?.[0] ?? "Obsidian")}`);

  const run = (command) => page.evaluate((id) => window.app.commands.executeCommandById(id), `${ID}:${command}`);
  const open = (name) => page.evaluate((link) => window.app.workspace.openLinkText(link, "", false), name);
  const body = () => page.frames().filter((frame) => frame.url().startsWith("https://humanome.co/embed/cards"));
  const title = async (n = 0) => (await body()[n]?.locator("h1").innerText({ timeout: 2000 }))?.trim();
  const shows = (name, n = 0) => until(`${name} on the body`, async () => (await title(n)) === name, 30);
  const named = async () => (await body()[0].locator("[role=group] button").allInnerTexts()).map((name) => name.trim());
  // What would open in the student's browser.
  await page.evaluate(() => { window.opened = []; window.open = (url) => { window.opened.push(String(url)); return null; }; });
  const opened = () => page.evaluate(() => window.opened.pop());

  await open("Rotator cuff");
  await page.locator(".cm-content").waitFor();
  assert.equal(await page.locator(".cm-content .humanome-name").count(), 0, "nothing is underlined while the body is closed");
  await run("open");
  await until("the body", () => body().length === 1);
  await shows("Humerus");
  assert.deepEqual(await named(), ["Humerus", "Supraspinatus", "Deltoid", "Infraspinatus", "Teres minor", "Subscapularis", "Axillary nerve", "Surgical neck (humerus)", "Suprascapular nerve"]);
  step("the note's structures, in their order");
  await until("the underlined names", async () => (await page.locator(".humanome-open .cm-content .humanome-name").count()) > 8);

  await page.locator(".cm-content .humanome-name", { hasText: "Subscapularis" }).click();
  await shows("Subscapularis");
  await page.keyboard.press("ArrowUp");
  await shows("Infraspinatus");
  step("the body goes along with the cursor");
  if (!stub) await page.waitForTimeout(9000);
  await page.screenshot({ path: "shots/note.png" });
  const edge = await page.evaluate(() => ({ body: document.querySelector(".humanome-frame").getBoundingClientRect().bottom, bar: document.querySelector(".status-bar")?.getBoundingClientRect().top ?? innerHeight }));
  assert.ok(edge.body <= edge.bar, `Obsidian's status bar covers the panel: ${JSON.stringify(edge)}`);

  await page.keyboard.press("End");
  await page.keyboard.type(" like the trapezius");
  await until("a name just written", async () => (await named()).includes("Trapezius"));
  step("a name just written is read");

  await page.locator(".cm-content .humanome-name", { hasText: "suprascapular nerve" }).click({ button: "right" });
  await page.locator(".menu-item", { hasText: "Show “Suprascapular nerve” in 3D" }).click();
  await shows("Suprascapular nerve");
  step("the right button shows a name");

  await page.evaluate(() => { const leaf = window.app.workspace.getLeavesOfType("markdown")[0]; const state = leaf.getViewState(); state.state.mode = "preview"; return leaf.setViewState(state); });
  await page.locator(".markdown-reading-view .humanome-name", { hasText: "axillary nerve" }).click();
  await shows("Axillary nerve");
  step("a name is pressed in the reading view");

  await run("quiz-note");
  assert.match(await opened(), /^https:\/\/humanome\.co\/\?quiz=list&l=[\w-]{36,}&utm_source=obsidian&utm_medium=plugin&utm_campaign=note$/);
  await page.locator(".nav-folder-title", { hasText: "Lower limb" }).click({ button: "right" });
  await page.locator(".menu-item", { hasText: "Quiz me on its anatomy" }).click();
  assert.match(await until("the folder's quiz", opened), /l=[\w-]{20}&.*campaign=folder$/);
  step("a note and a folder open as a quiz");

  await open("Shopping");
  await until("an empty body", async () => (await body()[0].locator("[role=group] button").count()) === 0 && !(await title().catch(() => "")));
  // Under a virtual screen Obsidian knows its active window only after a click in it.
  await page.locator(".workspace-tab-header.is-active").first().click();
  await run("quiz-note");
  await page.locator(".notice", { hasText: "needs at least 4" }).waitFor({ timeout: 6000 });
  step("a note without anatomy shows none");

  await page.evaluate(() => window.app.changeTheme?.("moonstone"));
  await open("Placed");
  await until("the body in the note", () => body().length === 2);
  // The block's names are names of the note, so the panel beside it shows them too.
  await until("its first structure, in the note and beside it", async () => (await Promise.all([title(0), title(1)])).every((t) => /nephron loop/i.test(t ?? "")), 30);
  if (!stub) await page.waitForTimeout(4000);
  await page.screenshot({ path: "shots/placed.png" });
  step("a block places a structure in the note");

  await page.evaluate((id) => { window.app.setting.open(); window.app.setting.openTabById(id); }, ID);
  const settings = await until("the settings", async () => {
    for (const one of browser.contexts().flatMap((context) => context.pages())) if (await one.getByText("Underline the names in a note").isVisible().catch(() => false)) return one;
    return null;
  }, 15);
  await settings.screenshot({ path: "shots/settings.png" });
  await page.evaluate(() => window.app.setting.close());
  await page.evaluate((view) => window.app.workspace.detachLeavesOfType(view), ID);
  await open("Rotator cuff");
  await until("the underlines gone", async () => (await page.locator(".humanome-open").count()) === 0);
  step("closed, it leaves the notes as they were");
} catch (error) {
  await page?.screenshot({ path: "shots/failure.png" }).catch(() => {});
  console.error(error);
  process.exitCode = 1;
} finally {
  obsidian.kill("SIGKILL");
}
process.exit(process.exitCode ?? 0);
