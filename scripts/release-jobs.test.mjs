// Which jobs of the release workflow run, for each way it starts: a pushed tag, a dry run and a site-only deploy. GitHub skips a job whose
// `if:` has no status function (always(), cancelled(), failure(), success()) unless every job before it succeeded, the jobs those need
// included; a job skipped on purpose earlier in the chain (`checked`, on a tag) skips everything after it. This test works that out from
// the workflow file, so a publishing job that would be skipped fails here and not on release day.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/** The jobs of a workflow file: name, needs and the `if:` expression (without `${{ }}`). Enough YAML for the workflows here. */
export function jobs(text) {
  const body = text.slice(text.search(/^jobs:\s*$/m));
  const out = new Map();
  let current = null;
  for (const line of body.split("\n")) {
    const job = /^  ([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (job) {
      current = { needs: [], if: null };
      out.set(job[1], current);
      continue;
    }
    if (!current) continue;
    const needs = /^    needs:\s*(.+?)\s*$/.exec(line);
    if (needs) current.needs = needs[1].replace(/^\[|\]$/g, "").split(",").map((s) => s.trim()).filter(Boolean);
    const cond = /^    if:\s*(.+?)\s*$/.exec(line);
    if (cond) current.if = cond[1].replace(/^\$\{\{\s*/, "").replace(/\s*\}\}$/, "");
  }
  return out;
}

function tokens(expr) {
  const re = /\s*(&&|\|\||==|!=|!|\(|\)|'[^']*'|[A-Za-z_][A-Za-z0-9_.-]*\(\)|[A-Za-z_][A-Za-z0-9_.-]*)/y;
  const out = [];
  let m;
  while (re.lastIndex < expr.length && (m = re.exec(expr))) out.push(m[1]);
  assert.equal(re.lastIndex, expr.length, `could not read the expression: ${expr}`);
  return out;
}

/** Evaluates a GitHub expression with `&&`, `||`, `!`, `==`, `!=`, parentheses, strings, contexts and status functions. */
function evaluate(expr, lookup, status) {
  const ts = tokens(expr);
  let i = 0;
  const peek = () => ts[i];
  const next = () => ts[i++];
  const truthy = (v) => !(v === null || v === undefined || v === false || v === "" || v === 0);
  const or = () => {
    let v = and();
    while (peek() === "||") { next(); const r = and(); v = truthy(v) ? v : r; }
    return v;
  };
  const and = () => {
    let v = cmp();
    while (peek() === "&&") { next(); const r = cmp(); v = truthy(v) ? r : v; }
    return v;
  };
  const cmp = () => {
    let v = unary();
    while (peek() === "==" || peek() === "!=") {
      const op = next();
      const r = unary();
      const eq = String(v ?? "").toLowerCase() === String(r ?? "").toLowerCase();
      v = op === "==" ? eq : !eq;
    }
    return v;
  };
  const unary = () => {
    if (peek() === "!") { next(); return !truthy(unary()); }
    const t = next();
    if (t === "(") { const v = or(); assert.equal(next(), ")"); return v; }
    if (t.startsWith("'")) return t.slice(1, -1);
    if (t.endsWith("()")) return status(t.slice(0, -2));
    if (t === "true") return true;
    if (t === "false") return false;
    return lookup(t);
  };
  const v = or();
  assert.equal(i, ts.length, `left over in: ${expr}`);
  return truthy(v);
}

/** The result of every job: each job that runs succeeds, except those named in `fail`. */
export function simulate(all, inputs, outputs = {}, fail = []) {
  const result = new Map();
  const ancestors = (name, seen = new Set()) => {
    for (const n of all.get(name).needs) if (!seen.has(n)) { seen.add(n); ancestors(n, seen); }
    return seen;
  };
  const resolve = (name) => {
    if (result.has(name)) return result.get(name);
    const job = all.get(name);
    assert.ok(job, `unknown job ${name}`);
    for (const n of job.needs) resolve(n);
    const before = [...ancestors(name)].map((n) => result.get(n));
    const status = (fn) => {
      if (fn === "always") return true;
      if (fn === "cancelled") return false;
      if (fn === "failure") return before.includes("failure");
      if (fn === "success") return before.every((r) => r === "success");
      throw new Error(`unknown function ${fn}()`);
    };
    const lookup = (path) => {
      const [scope, ...rest] = path.split(".");
      if (scope === "inputs") return inputs[rest[0]] ?? null;
      if (scope === "needs") {
        assert.ok(job.needs.includes(rest[0]), `${name} reads needs.${rest[0]} but does not need it`);
        if (rest[1] === "result") return result.get(rest[0]);
        if (rest[1] === "outputs") return outputs[`${rest[0]}.${rest[2]}`] ?? "";
      }
      throw new Error(`${name}: unknown context ${path}`);
    };
    const expr = job.if ?? "success()";
    const explicit = /\b(always|cancelled|failure|success)\(\)/.test(expr);
    const runs = (explicit || status("success")) && evaluate(expr, lookup, status);
    result.set(name, runs ? (fail.includes(name) ? "failure" : "success") : "skipped");
    return result.get(name);
  };
  for (const name of all.keys()) resolve(name);
  return result;
}

const release = jobs(readFileSync(new URL("../.github/workflows/release.yml", import.meta.url), "utf8"));
const outputs = { "version.prerelease": "false" };
const skipped = (r) => [...r].filter(([, v]) => v === "skipped").map(([k]) => k).sort();

test("a pushed tag runs every job but the site-only check: the release, npm, production and the latest image", () => {
  assert.deepEqual(skipped(simulate(release, {}, outputs)), ["checked"]);
});

test("a dry run builds and tests everything and publishes nothing", () => {
  assert.deepEqual(skipped(simulate(release, { dry_run: true, site_only: false }, outputs)), [
    "checked", "image-latest", "npm", "preview", "production", "release",
  ]);
});

test("a site-only deploy runs the check, the web build, the preview and production", () => {
  const r = simulate(release, { dry_run: false, site_only: true }, outputs);
  assert.deepEqual([...r].filter(([, v]) => v === "success").map(([k]) => k).sort(), ["checked", "preview", "production", "version", "web"]);
});

test("a pre-release does not move the latest image", () => {
  assert.deepEqual(skipped(simulate(release, {}, { "version.prerelease": "true" })), ["checked", "image-latest"]);
});

test("a failed job before a publishing job stops it: nothing is released, published or deployed", () => {
  for (const failed of ["gates", "version", "cli", "web", "image", "preview", "packages"]) {
    const r = simulate(release, {}, outputs, [failed]);
    for (const job of ["release", "npm", "production", "image-latest"]) {
      assert.notEqual(r.get(job), "success", `${job} ran after ${failed} failed`);
    }
  }
});
