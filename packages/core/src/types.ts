// Mirrors the JSON produced by docxtor-core (render.rs / document.rs / ops.rs).
export * from "./types/format.ts";
export * from "./types/pictures.ts";
export * from "./types/render.ts";
export * from "./types/page.ts";
export * from "./types/patches.ts";
export * from "./types/document-ops.ts";
export * from "./types/fields.ts";
export * from "./types/citations.ts";
export * from "./types/controls.ts";

/** A paragraph that changed between two points in time: its id, its text before (null: it was added) and its text after (null: it was deleted). */
export type ParagraphChange = [id: number, before: string | null, after: string | null];
