// The errors the extension host throws: branch on `code`, not on the message. Not a `DocxtorError` (see @docxtor/core): this package
// loads without the engine (a test or a tool that only reads shortcuts and registries), so it has no run-time import of it.

/**
 * Why the host refused a call.
 * - `invalid_extension`: `host.add` got something that is not an extension (no id, no `activate`).
 * - `duplicate_id`: an extension or a command with that id is already there.
 * - `unknown_extension` / `unknown_command`: no extension or command has that id.
 * - `invalid_command`: a command without an id, a function or a title.
 * - `invalid_contribution`: something an extension contributes (a toolbar item, a view, a setting, a provider...) is missing a field the host needs; the message names it.
 * - `invalid_shortcut`: a keyboard shortcut that can't be read (an unknown modifier, no key).
 * - `invalid_call`: a function an extension was handed was called in a place it does not work (`exec` while inspecting).
 */
export type ExtensionErrorCode = "invalid_extension" | "duplicate_id" | "unknown_extension" | "unknown_command" | "invalid_command" | "invalid_contribution" | "invalid_shortcut" | "invalid_call";

/** The extension host refused a call. See `ExtensionErrorCode`. */
export class ExtensionError extends Error {
  readonly code: ExtensionErrorCode;
  constructor(code: ExtensionErrorCode, message: string) {
    super(message);
    this.name = "ExtensionError";
    this.code = code;
  }
}
