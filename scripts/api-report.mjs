// The public API of the three npm packages as a file a reviewer reads: api/core.api.md, api/extensions.api.md, api/editor.api.md.
//   npm run api         stage the packages (no tarballs) and write the reports
//   npm run api:check   stage them and fail when a report differs from the tracked one; prints how to update
//
// What is reported is what a user of the published package sees: the .d.ts files tsc emitted for the staged package (build/npm/<p>/dist),
// after `stripInternal`, read by @microsoft/api-extractor. A change to an exported name, a signature, a class member or an exported
// type shows up as a diff of the report. A public signature that uses a type the package does not export (ae-forgotten-export) fails
// the run: export the type or mark the member `@internal`.
import { Extractor, ExtractorConfig } from "@microsoft/api-extractor";
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { OUT, PACKAGES, packPackages } from "./pack-packages.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPORTS = join(root, "api");
const TEMP = join(root, "build/api-temp");

/** What each staged package imports of the others. */
const USES = { core: [], extensions: ["core"], editor: ["core", "extensions"] };

/**
 * The other staged packages as a user has them: found in node_modules (`@docxtor/core` next to `@docxtor/editor`), so the extractor
 * counts them as external packages and reports `import { Engine } from "@docxtor/core"`, not a second copy of core's declarations.
 */
function linkDependencies(name) {
  for (const dep of USES[name]) {
    const at = join(OUT, name, "node_modules/@docxtor", dep);
    rmSync(at, { recursive: true, force: true });
    mkdirSync(dirname(at), { recursive: true });
    symlinkSync(join(OUT, dep), at, "dir");
  }
}

function configFor(name, check) {
  const projectFolder = join(OUT, name);
  return ExtractorConfig.prepare({
    configObjectFullPath: join(projectFolder, "api-extractor.json"),
    packageJsonFullPath: join(projectFolder, "package.json"),
    configObject: {
      projectFolder,
      mainEntryPointFilePath: "<projectFolder>/dist/index.d.ts",
      compiler: {
        overrideTsconfig: {
          compilerOptions: {
            target: "ES2022",
            module: "ESNext",
            moduleResolution: "Bundler",
            lib: ["ES2023", "DOM", "DOM.Iterable", "ESNext.Disposable"],
            types: [],
            skipLibCheck: true,
            strict: true,
          },
          include: [join(projectFolder, "dist/**/*.d.ts")],
        },
      },
      apiReport: { enabled: true, reportFileName: `${name}.api.md`, reportFolder: REPORTS, reportTempFolder: join(TEMP, name) },
      docModel: { enabled: false },
      dtsRollup: { enabled: false },
      tsdocMetadata: { enabled: false },
      messages: {
        compilerMessageReporting: { default: { logLevel: "error", addToApiReportFile: false } },
        // The doc comments are written for people (plain prose, braces and at signs in examples), not for TSDoc's grammar.
        tsdocMessageReporting: { default: { logLevel: "none" } },
        extractorMessageReporting: {
          default: { logLevel: "warning", addToApiReportFile: false },
          // The one that matters: a public signature names a type a user cannot import.
          "ae-forgotten-export": { logLevel: "error", addToApiReportFile: false },
          // No release tags in this project: everything exported is public.
          "ae-missing-release-tag": { logLevel: "none" },
          "ae-undocumented": { logLevel: "none" },
          "ae-unresolved-link": { logLevel: "none" },
          "ae-internal-missing-underscore": { logLevel: "none" },
          "ae-different-release-tags": { logLevel: "none" },
        },
      },
    },
  });
}

/** Runs the extractor on each staged package. `check`: a report that differs fails instead of being written. Returns { ok, lines }. */
export function apiReports({ check = false } = {}) {
  rmSync(TEMP, { recursive: true, force: true });
  mkdirSync(REPORTS, { recursive: true });
  let ok = true;
  const lines = {};
  for (const name of PACKAGES) {
    linkDependencies(name);
    const result = Extractor.invoke(configFor(name), {
      localBuild: !check,
      showVerboseMessages: false,
      messageCallback: (m) => {
        // Report only what is wrong; the extractor's own progress lines are noise here.
        if (m.logLevel === "none" || m.logLevel === "verbose" || m.logLevel === "info") m.handled = true;
        // "copy the file from build/api-temp": the message below says what to run instead.
        if (m.messageId === "console-api-report-not-copied") m.handled = true;
      },
    });
    const file = join(REPORTS, `${name}.api.md`);
    lines[name] = existsSync(file) ? readFileSync(file, "utf8").split("\n").length - 1 : 0;
    if (!result.succeeded) {
      ok = false;
      console.error(`\n@docxtor/${name}: ${result.errorCount} error(s), ${result.warningCount} warning(s)${check && result.apiReportChanged ? "; the API report changed" : ""}.`);
    } else if (check && result.apiReportChanged) ok = false;
  }
  rmSync(TEMP, { recursive: true, force: true });
  for (const name of PACKAGES) rmSync(join(OUT, name, "node_modules"), { recursive: true, force: true });
  return { ok, lines };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  try {
    packPackages({ stageOnly: true, say: () => {} });
    const { ok, lines } = apiReports({ check });
    if (!ok) {
      console.error(
        check
          ? "\nThe public API of a package is not what api/*.api.md says (or the extractor reported an error above).\nIf the change is on purpose, run `npm run api`, read the diff of api/*.api.md and commit it with the change.\nIf it is not, the export that changed is the one in the diff: make it @internal or put it back."
          : "\nThe extractor reported errors (above).",
      );
      process.exit(1);
    }
    console.log(PACKAGES.map((p) => `api/${p}.api.md: ${lines[p]} lines`).join("\n"));
    if (check) console.log("The API reports match the packages.");
  } catch (e) {
    console.error(e.message ?? e);
    process.exit(1);
  }
}
