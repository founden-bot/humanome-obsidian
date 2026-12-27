/** What a note names, read by the plugin's own reader: npm test. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { build } from "esbuild";

const { outputFiles } = await build({ stdin: { contents: 'export * from "./src/reader"; export * from "./src/round";', resolveDir: ".", loader: "ts" }, bundle: true, format: "esm", write: false, target: "es2022" });
const { Reader, ownWords, roundOf } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
const known = JSON.parse(readFileSync("src/names.json", "utf8")), reader = new Reader(known, "en");
const names = (text, r = reader) => r.note(text).map((f) => f.name);

test("the structures of a note, each once, in its order", () => {
  assert.deepEqual(names("# Shoulder\n- **Deltoid**: abducts the arm, axillary nerve\n- Supraspinatus starts abduction before the deltoid"), ["Deltoid", "Axillary nerve", "Supraspinatus"]);
});
test("a name inside a link, in bold, with its Latin or without accents", () => {
  assert.deepEqual(names("[[Shoulder/Deltoid muscle|deltoid]] and [[Humerus]], *biceps brachii*, musculus sartorius"), ["Deltoid", "Humerus", "Biceps brachii", "Sartorius"]);
});
test("no name is read across a line or the end of a sentence", () => {
  assert.ok(!names("the radial\nnerve").includes("Radial nerve"));
  assert.ok(!names("It is radial. Nerve roots").includes("Radial nerve"));
  assert.ok(names("the radial nerve").includes("Radial nerve"));
});
test("a letter with its full stop is the kind of thing: after the name in English, before it in Latin", () => {
  assert.deepEqual(names("Biceps brachii: musculocutaneous n. The brachial a. runs beside it."), ["Biceps brachii", "Musculocutaneous nerve", "Brachial artery"]);
  assert.deepEqual(names("N. medianus, der M. deltoideus und die A. brachialis", new Reader(known, "de")).length, 3);
  const text = "the ulnar n. behind", [one] = reader.every(text);
  assert.equal(text.slice(one.from, one.to), "ulnar n.");
  assert.deepEqual(names("Group a. Bring a pen. Vitamin a."), []);
});
test("the names of a 3D block count, and other code before and after it does not", () => {
  const note = "Femur\n```js\nconst tibia = 1;\n```\nText\n```3d-anatomy\nnephron loop\nglomerulus\n```\nText\n```\nfibula\n```\n";
  assert.deepEqual(names(ownWords(note)), ["Femur", "Nephron loop (loop of Henle)", "Glomerulus"]);
  assert.equal(ownWords(note).length, note.length);
});
test("properties, code, comments and addresses are not the note's words", () => {
  assert.deepEqual(names("---\ntags: [femur]\n---\n```\ntibia\n```\n%% fibula %%\nhttps://example.com/patella `ulna`\nThe scaphoid bone"), ["Scaphoid bone"]);
});
test("what is blanked out keeps its place, so an underline stands under its name", () => {
  const text = "---\na: b\n---\n`femur` then the deltoid.", found = reader.every(ownWords(text));
  assert.equal(ownWords(text).length, text.length);
  assert.deepEqual(found.map((f) => text.slice(f.from, f.to)), ["deltoid"]);
});
test("the bone decides which place is meant", () => {
  assert.deepEqual(names("Humerus: the medial epicondyle"), ["Humerus", "Medial epicondyle (humerus)"]);
  assert.deepEqual(names("Femur: the medial epicondyle"), ["Femur", "Medial epicondyle (femur)"]);
});
test("everyday words are no structures", () => {
  assert.deepEqual(names("The head of the department asked for the body of the text. France has a capital."), []);
});
test("in German, with the German name", () => {
  assert.ok(names("Der Bizeps wird vom Nervus musculocutaneus versorgt", new Reader(known, "de")).length === 2);
});
test("a round needs four, and is an address of ours", () => {
  assert.equal(roundOf(reader.note("deltoid, femur, tibia"), "note"), null);
  const round = roundOf(reader.note("deltoid, femur, tibia, fibula, femur"), "note");
  assert.equal(round.n, 4);
  assert.match(round.url, /^https:\/\/humanome\.co\/\?quiz=list&l=[\w-]{16}&utm_source=obsidian/);
});
test("what Obsidian's directory asks of the manifest: an id of letters and hyphens, a version it can find", () => {
  const [manifest, versions, own] = ["manifest.json", "versions.json", "package.json"].map((file) => JSON.parse(readFileSync(file, "utf8")));
  assert.match(manifest.id, /^[a-z]+(-[a-z]+)*$/);
  assert.ok(!/plugin$|obsidian/.test(manifest.id));
  assert.ok(manifest.description.length <= 200 && manifest.description.endsWith("."));
  assert.equal(versions[manifest.version], manifest.minAppVersion);
  assert.equal(own.version, manifest.version);
});
