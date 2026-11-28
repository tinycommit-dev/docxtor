// The errors a caller of @docxtor/core can handle, and the one base they share.
//
// Every error a public function or method throws for a reason a caller might act on is a `DocxtorError` with a `code`: a stable
// string to branch on (`switch (e.code)`) instead of matching message text, which is written for people and may change. The packages
// that build on core add their own subclasses (`EditorError` in @docxtor/editor, `ExtensionError` in @docxtor/extensions). A mistake
// in the calling code itself (a wrong type, a missing argument) is still the TypeError or RangeError JavaScript throws.

/** The base of every error Docxtor throws on purpose. `code` is stable across releases; `message` is for people. */
export class DocxtorError extends Error {
  readonly code: string;
  constructor(code: string, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "DocxtorError";
    this.code = code;
  }
}

/**
 * Why the engine refused a call that the engine itself answered.
 * - `read_only`: the document's access is "view" (`Engine.setAccess`), so every edit is refused.
 * - `not_found`: an op or tool named a block (paragraph, table, picture) that is not in the document.
 * - `invalid_input`: any other refusal: an op or tool with arguments the engine can't use, data it can't read (BibTeX, a style definition,
 *   a chart option); the message says what was wrong.
 */
export type EngineErrorCode = "read_only" | "not_found" | "invalid_input";

/** The engine refused a call. See `EngineErrorCode`. The document is as it was before the call (an op batch is all or nothing). */
export class EngineError extends DocxtorError {
  declare readonly code: EngineErrorCode;
  constructor(code: EngineErrorCode, message: string, options?: { cause?: unknown }) {
    super(code, message, options);
    this.name = "EngineError";
  }
}

/** The code of a `DocumentClosedError`, for hosts that tell errors apart without `instanceof`. */
export type DocumentClosedCode = "document_closed";

/** A call on an `Engine` after `dispose()`. That is a mistake in the host: it shows up at the call that made it. */
export class DocumentClosedError extends DocxtorError {
  declare readonly code: DocumentClosedCode;
  constructor() {
    super("document_closed", "This document was closed.");
    this.name = "DocumentClosedError";
  }
}

/** The code of an `EngineNotLoadedError`. */
export type EngineNotLoadedCode = "engine_not_loaded";

/** The engine was used before `await loadEngine()` finished. */
export class EngineNotLoadedError extends DocxtorError {
  declare readonly code: EngineNotLoadedCode;
  constructor(cause?: unknown) {
    super("engine_not_loaded", "The document engine is not loaded yet. Call and await loadEngine() before opening a file or making a new one.", cause === undefined ? undefined : { cause });
    this.name = "EngineNotLoadedError";
  }
}

/** The code of an `EngineLoadError`. */
export type EngineLoadCode = "engine_load_failed";

/** `loadEngine` could not fetch or compile the engine's WebAssembly (a wrong address, no network, a blocked script policy). `cause` is what the browser or Node said. Calling `loadEngine` again tries again. */
export class EngineLoadError extends DocxtorError {
  declare readonly code: EngineLoadCode;
  constructor(cause: unknown) {
    super("engine_load_failed", `The document engine could not be loaded: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = "EngineLoadError";
  }
}

/** What the engine's own message says about a refusal. */
function engineCode(message: string): EngineErrorCode {
  if (message.startsWith("This document is read-only")) return "read_only";
  if (/^block \d+ not found/.test(message)) return "not_found";
  return "invalid_input";
}

/** What a call into the binding threw, as the error a caller gets: `DocxtorError`s stay as they are, anything else the engine said becomes an `EngineError`. */
export function wrapEngineError(e: unknown): unknown {
  if (e instanceof DocxtorError) return e;
  if (e instanceof Error) {
    // A plain Error is the binding's own (a JsError made from the engine's message). TypeError, RangeError and the like are not the engine's refusals.
    if (e.constructor !== Error) return e;
    return new EngineError(engineCode(e.message), e.message, { cause: e });
  }
  if (typeof e === "string") return new EngineError(engineCode(e), e);
  return e;
}
