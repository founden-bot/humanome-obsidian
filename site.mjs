#!/usr/bin/env node
/**
 * What humanome.co's page about the plugin shows, written by the plugin itself (run after npm run build): the sample note with the names the
 * plugin's own reader finds in it, and the three files as one zip for those who add it by hand.
 *   node site.mjs   -> apps/app/src/data/obsidian-plugin.json, apps/app/public/obsidian/humanome-3d-anatomy.zip
 * And what the site's quiz maker reads pasted notes with (src/lib/atlas/quiz-list.ts, readPasted): this reader, and the names in English and Latin.
 *                   -> apps/app/src/lib/atlas/note-reader.ts, apps/app/public/notes/names.json
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const APP = "../../apps/app", ZIP = `${APP}/public/obsidian/humanome-3d-anatomy.zip`;
const { outputFiles } = await build({ stdin: { contents: 'export * from "./src/reader"; export * from "./src/round";', resolveDir: ".", loader: "ts" }, bundle: true, format: "esm", write: false, target: "es2022" });
const { Reader, roundOf } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
const NOTE = [
  ["h", "Rotator cuff"],
  ["p", "Four muscles hold the head of the humerus in its socket."],
  ["li", "Supraspinatus starts abduction, then the deltoid takes over"],
  ["li", "Infraspinatus and teres minor rotate the arm outwards"],
  ["li", "Subscapularis rotates it inwards"],
  ["p", "The axillary nerve winds round the surgical neck of the humerus and supplies the deltoid and teres minor. The suprascapular nerve supplies supraspinatus and infraspinatus."],
];
const known = JSON.parse(readFileSync("src/names.json", "utf8"));
const reader = new Reader(known, "en"), text = NOTE.map(([, t]) => t).join("\n"), every = reader.every(text), found = reader.note(text);
let from = 0;
const lines = NOTE.map(([kind, line]) => {
  const parts = [], start = from;
  let at = 0;
  for (const f of every.filter((f) => f.from >= start && f.to <= start + line.length)) {
    if (f.from - start > at) parts.push({ t: line.slice(at, f.from - start) });
    parts.push({ t: line.slice(f.from - start, f.to - start), id: f.id });
    at = f.to - start;
  }
  if (at < line.length) parts.push({ t: line.slice(at) });
  from += line.length + 1;
  return { kind, parts };
});
mkdirSync(`${APP}/public/obsidian`, { recursive: true });
rmSync(ZIP, { force: true });
execFileSync("zip", ["-q", "-X", "-j", ZIP, "main.js", "manifest.json", "styles.css"]);
const { version, minAppVersion } = JSON.parse(readFileSync("manifest.json", "utf8"));
writeFileSync(`${APP}/src/data/obsidian-plugin.json`, `${JSON.stringify({ version, minAppVersion, bytes: statSync(ZIP).size, lines, found: found.map(({ id, name }) => ({ id, name })), round: roundOf(found, "note").url.match(/l=([\w-]+)/)[1] })}\n`);
mkdirSync(`${APP}/public/notes`, { recursive: true });
writeFileSync(`${APP}/public/notes/names.json`, JSON.stringify({ ...known, names: { en: known.names.en, la: known.names.la }, called: {} }));
writeFileSync(`${APP}/src/lib/atlas/note-reader.ts`, `// Copied from extensions/obsidian/src/reader.ts by its site.mjs: change it there.\n${readFileSync("src/reader.ts", "utf8")}`);
