// The errors a caller can handle carry a stable `code` (see src/errors.ts). Its own file: the first test runs before the engine is loaded.
import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { DocumentClosedError, DocxtorError, Engine, EngineError, EngineNotLoadedError, EncryptedError, OpenError, loadEngine } from "../src/index.ts";

const here = new URL(".", import.meta.url);

test("using the engine before loadEngine finished is an EngineNotLoadedError", () => {
  assert.throws(() => Engine.blank(), (e) => e instanceof EngineNotLoadedError && e.code === "engine_not_loaded" && e instanceof DocxtorError);
  assert.throws(() => Engine.open(new Uint8Array([1, 2, 3]), "x.docx"), (e) => e instanceof EngineNotLoadedError);
});

test("every refusal the engine makes has a code", async () => {
  await loadEngine(await readFile(new URL("../wasm/docxtor_bg.wasm", here)));
  const doc = Engine.blank("codes.docx");
  const p = doc.renderAll().order[0]!;

  assert.throws(() => doc.apply({ op: "insert_text", at: { p: 99999, o: 0 }, text: "x" }), (e) => e instanceof EngineError && e.code === "not_found");
  assert.throws(() => doc.registerCitationStyle("broken", "not csl"), (e) => e instanceof EngineError && e.code === "invalid_input");

  doc.setAccess("view");
  assert.throws(() => doc.apply({ op: "insert_text", at: { p, o: 0 }, text: "x" }), (e) => e instanceof EngineError && e.code === "read_only" && /read-only/.test(e.message));
  assert.throws(() => doc.runTool("insert_content", { markdown: "More" }), (e) => e instanceof EngineError && e.code === "read_only");
  doc.setAccess("edit");

  assert.throws(() => Engine.open(new Uint8Array([1, 2, 3]), "bad.docx"), (e) => e instanceof OpenError && e instanceof DocxtorError && typeof e.code === "string");
  assert.throws(() => Engine.open(new Uint8Array(), "empty.docx"), (e) => e instanceof OpenError && e.code === "empty");

  doc.dispose();
  assert.throws(() => doc.save(), (e) => e instanceof DocumentClosedError && e.code === "document_closed" && /was closed/.test(e.message));
  assert.ok(new EncryptedError() instanceof DocxtorError);
});

test("Engine methods that stand in for the binding's own", async () => {
  const doc = Engine.fromMarkdown("# Title\n\nOne two three.");
  assert.equal(doc.canUndo(), true);
  assert.equal(doc.canRedo(), false);
  assert.ok(doc.wordCount() >= 4);
  assert.match(doc.docscript(10), /Title/);
  assert.match(doc.docscriptHead(10), /Title/);
  assert.match(doc.summary(), /\S/);
  assert.match(doc.outlineText(), /Title/);
  const before = doc.checkpoint();
  doc.pinCheckpoint(before);
  doc.runTool("insert_content", { markdown: "More text here." });
  const changes = doc.diffSince(before);
  assert.ok(changes.length > 0 && changes.every((c) => c.length === 3));
  assert.equal(doc.revertTo(before), true);
  assert.equal(doc.diffSince(before).length, 0);
  doc.unpinCheckpoint(before);
  doc.setUndoBudget(1 << 20);
  const first = doc.renderAll().order[0]!;
  assert.equal(typeof doc.selectionContext({ p: first, o: 0 }, { p: first, o: 3 }), "string");
});
