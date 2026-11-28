// The WebAssembly binding: loading it once, and every loose function of it behind the crash guard (see crash.ts).
import init, { DocxtorCrypt, DocxtorDoc, packageKind as rawPackageKind, packageAsTemplate as rawPackageAsTemplate, packageAsDocument as rawPackageAsDocument, labelProducts as rawLabelProducts, pageGallery as rawPageGallery, envelopeSizes as rawEnvelopeSizes, mergeFieldInstr as rawMergeFieldInstr, mergeVocabulary as rawMergeVocabulary, readRecipients as rawReadRecipients, chartMerge as rawChartMerge, isEncrypted as rawIsEncrypted, sniffFormat as rawSniffFormat, fragmentText as rawFragmentText, spacingPresets as rawSpacingPresets, styleSetInfos as rawStyleSetInfos, themeLibrary as rawThemeLibrary, htmlImageSources as rawHtmlImageSources, htmlToFragment as rawHtmlToFragment, latexToMathml as rawLatexToMathml, parseBibtex as rawParseBibtex, parseCslJson as rawParseCslJson, readAutoMarkFile as rawReadAutoMarkFile, newAutoMarkFile as rawNewAutoMarkFile, rtfToFragment as rawRtfToFragment, setClipboardNonce as rawSetClipboardNonce, opsAreViewOnly as rawOpsAreViewOnly } from "../wasm/docxtor.js";
import { guardBinding, guarded, markEngineLoaded } from "./crash.ts";
import { EngineLoadError } from "./errors.ts";
import { setEngineModule } from "./engine-module.ts";

// Every call into the binding is watched for a trap (see crash.ts): the classes once, the loose functions here.
guardBinding(DocxtorDoc);
guardBinding(DocxtorCrypt);
/** @internal */
export const wasmPackageKind = guarded(rawPackageKind);
/** @internal */
export const wasmPackageAsTemplate = guarded(rawPackageAsTemplate);
/** @internal */
export const wasmPackageAsDocument = guarded(rawPackageAsDocument);
/** @internal */
export const wasmLabelProducts = guarded(rawLabelProducts);
/** @internal */
export const wasmPageGallery = guarded(rawPageGallery);
/** @internal */
export const wasmEnvelopeSizes = guarded(rawEnvelopeSizes);
/** @internal */
export const wasmMergeFieldInstr = guarded(rawMergeFieldInstr);
/** @internal */
export const wasmMergeVocabulary = guarded(rawMergeVocabulary);
/** @internal */
export const wasmReadRecipients = guarded(rawReadRecipients);
/** @internal */
export const wasmChartMerge = guarded(rawChartMerge);
/** @internal */
export const wasmIsEncrypted = guarded(rawIsEncrypted);
/** @internal */
export const wasmSniffFormat = guarded(rawSniffFormat);
/** @internal */
export const wasmFragmentText = guarded(rawFragmentText);
/** @internal */
export const wasmSpacingPresets = guarded(rawSpacingPresets);
/** @internal */
export const wasmStyleSetInfos = guarded(rawStyleSetInfos);
/** @internal */
export const wasmThemeLibrary = guarded(rawThemeLibrary);
/** @internal */
export const wasmHtmlImageSources = guarded(rawHtmlImageSources);
/** @internal */
export const wasmHtmlToFragment = guarded(rawHtmlToFragment);
/** @internal */
export const wasmLatexToMathml = guarded(rawLatexToMathml);
/** @internal */
export const wasmParseBibtex = guarded(rawParseBibtex);
/** @internal */
export const wasmParseCslJson = guarded(rawParseCslJson);
/** @internal */
export const wasmReadAutoMarkFile = guarded(rawReadAutoMarkFile);
/** @internal */
export const wasmNewAutoMarkFile = guarded(rawNewAutoMarkFile);
/** @internal */
export const wasmRtfToFragment = guarded(rawRtfToFragment);
/** @internal */
export const wasmSetClipboardNonce = guarded(rawSetClipboardNonce);
/** @internal */
export const wasmOpsAreViewOnly = guarded(rawOpsAreViewOnly);


/** Where to load the engine's WebAssembly from: a URL, a fetch Response, or the bytes themselves. */
export type WasmSource = string | URL | Request | Response | BufferSource | WebAssembly.Module;

let ready: Promise<unknown> | null = null;

/**
 * In a page, the engine compiled in a worker that closes after (compile-worker.ts): compiling it here would leave the memory the
 * compiling used for the browser to give back later, about 27 MB. Undefined where there are no workers (Node, a worker itself) or the
 * worker fails: the engine is then compiled where it runs, as before.
 */
function compiledOffPage(): Promise<WebAssembly.Module | undefined> {
  if (typeof Worker === "undefined" || typeof document === "undefined") return Promise.resolve(undefined);
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./compile-worker.ts", import.meta.url), { type: "module" });
    } catch {
      resolve(undefined);
      return;
    }
    const done = (m: WebAssembly.Module | undefined) => {
      worker.terminate();
      resolve(m);
    };
    worker.onmessage = (e: MessageEvent<WebAssembly.Module | null>) => done(e.data instanceof WebAssembly.Module ? e.data : undefined);
    worker.onerror = () => done(undefined);
    worker.postMessage(new URL("../wasm/docxtor_bg.wasm", import.meta.url).href);
  });
}

/**
 * Load the engine once. In browsers with a bundler, call it with no argument: the `.wasm` file is
 * resolved next to this module. Elsewhere (Node, Deno, a CDN, a strict CSP host) pass its location
 * or its bytes, e.g. `loadEngine(await readFile("node_modules/@docxtor/core/wasm/docxtor_bg.wasm"))`.
 */
export function loadEngine(source?: WasmSource): Promise<unknown> {
  ready ??= (source === undefined ? compiledOffPage() : Promise.resolve(source)).then((src) => (setEngineModule(src), src)).then((src) => init(src === undefined ? undefined : { module_or_path: src })).then((r) => {
    // A secret for this page load: fragments Docxtor copies carry it, so a paste knows its own (see `Fragment.origin`).
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    markEngineLoaded();
    wasmSetClipboardNonce(Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""));
    return r;
  }).catch((e: unknown) => {
    ready = null; // a later call tries again
    throw new EngineLoadError(e);
  });
  return ready;
}
