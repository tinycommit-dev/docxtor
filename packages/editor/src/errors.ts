// The errors a caller of @docxtor/editor can handle. They are `DocxtorError`s (see @docxtor/core): branch on `code`, not on the message,
// which is in the person's language (`t(...)`) and may change.
import { DocxtorError } from "@docxtor/core";

/**
 * Why a call on the editor was refused.
 * - `no_document`: `save()`, `export()` and the like before a document was opened.
 * - `read_only`: an edit through `ctx.document` while the editor is read-only.
 * - `unsupported_format`: `open()` got a file no reader and no extension importer takes (and that is not a kind of file the engine recognises: those are `OpenError`s).
 * - `no_exporter`: `export(id)` with an id nothing is registered for.
 * - `not_connected`: a method of `<docxtor-editor>` called while the element is not in a page.
 * - `fetch_failed`: `<docxtor-editor src>` could not fetch the file (`status` is the HTTP status, 0 when the request itself failed).
 */
export type EditorErrorCode = "no_document" | "read_only" | "unsupported_format" | "no_exporter" | "not_connected" | "fetch_failed";

/** A call on the editor was refused. See `EditorErrorCode`. */
export class EditorError extends DocxtorError {
  declare readonly code: EditorErrorCode;
  /** For `fetch_failed`: the HTTP status of the answer (0 when there was none). */
  readonly status: number;
  constructor(code: EditorErrorCode, message: string, status = 0) {
    super(code, message);
    this.name = "EditorError";
    this.status = status;
  }
}
