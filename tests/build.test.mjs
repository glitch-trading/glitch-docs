import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

test("guide build emits static pages and rejects invalid contributions", async t => {
  const root = await mkdtemp(join(tmpdir(), "glitch-guide-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const fixture = path => join(root, path)
  await Promise.all([
    cp(new URL("../site/", import.meta.url), fixture("site"), { recursive: true }),
    cp(new URL("../.github/docs-content.json", import.meta.url), fixture(".github/docs-content.json")),
    mkdir(fixture("guide/strategies"), { recursive: true }),
  ])
  await symlink(fileURLToPath(new URL("../node_modules", import.meta.url)), fixture("node_modules"))
  const front = "---\ntitle: Guide\ndescription: A checked guide.\norder: 0\n---\n\n"
  await writeFile(fixture("guide/strategies/index.md"), front + "## Record\n\nStrategy section.")
  const build = async source => {
    await writeFile(fixture("guide/index.md"), source)
    return spawnSync(process.execPath, [fixture("site/build.mjs")], { encoding: "utf8", timeout: 10_000 })
  }
  const source = "https://github.com/glitch-trading/glitch-core/blob/main/crates/example/source.rs"
  const clean = await build(front + "## Detail\n\n[Jump](#detail)\n\n[Section](strategies/index.md#record)\n\n" +
    "[Encoded](strategies%2Findex.md%23record)\n\n" +
    `[Source](${source})\n\n[Directory](https://github.com/glitch-trading/glitch-core/tree/main/crates)\n\n` +
    "[Repository](https://github.com/glitch-trading/glitch-web)\n\n" +
    "Bind 127.0.0.1:8080 or 0.0.0.0:8080, or 192.0.2.10.\n\n" +
    "```js # check\nassert.ok(mock)\n```\n")
  assert.equal(clean.status, 0, clean.stderr)
  const html = await readFile(fixture("dist/index.html"), "utf8")
  assert.match(html, /href="\/index\.html#detail"/)
  assert.match(html, /href="\/strategies\/index\.html#record"/)
  assert.match(html, /href="\/strategies\/index\.html#record">Encoded<\/a>/)
  assert.ok(html.includes(`href="${source}"`))
  assert.match(html, /tree\/main\/crates"/)
  assert.match(html, /href="https:\/\/github\.com\/glitch-trading\/glitch-web"/)
  assert.match(html, /<script src="\/search\.js" defer>/)
  assert.match(await readFile(fixture("dist/llms.txt"), "utf8"), /\[Guide\]\(\/index\.html\): A checked guide\./)
  assert.match(await readFile(fixture("dist/llms-full.txt"), "utf8"), /## Detail/)
  await readFile(fixture("dist/favicon.svg"))

  for (const [source, error] of [
    ["# Missing metadata", /missing front matter/],
    [front + "[Broken](missing.md)", /unresolved link/],
    [front + "[Broken](#missing)", /unresolved link/],
    [front + "[Broken](strategies/index.md#missing)", /unresolved link/],
    [front + "![Diagram](diagram.png)", /use text or tables/],
    [front + "## A\n\n[Broken](#a#b)", /unresolved link/],
    [front + "[Control](index.md%1F)", /links must be relative or https/],
    [front + "```js # check\nassert.fail()\n```\n\n[Broken](missing.md)", /unresolved link/],
    [front + "[Escape](../outside.md)", /unresolved link/],
    [front + "[Insecure](http://example.net)", /links must be relative or https/],
    [front + "[Script](javascript:alert(1))", /links must be relative or https/],
    [front + "[Rooted](/index.html)", /links must be relative or https/],
    [front + "Use http://service.internal for setup.", /disallowed local hostname/],
    [front + "Bind 100.64.0.10:8080.", /use a documentation IP address/],
    [front + "```js # check\nassert.fail('expected failure')\n```\n", /mock example.*failed/],
  ]) {
    const result = await build(source)
    assert.equal(result.status, 1, String(error))
    assert.match(result.stderr, error)
  }
  await writeFile(fixture("guide/strategies/helper.py"), "raise RuntimeError('never executed')\n")
  const helper = await build(front)
  assert.equal(helper.status, 1)
  assert.match(helper.stderr, /use lowercase Markdown paths|expected a regular Markdown page/)
})
