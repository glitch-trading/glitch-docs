import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import MarkdownIt from "markdown-it"

function rehearse(html) {
  const example = html.match(/<div data-copy-example><pre><code[^>]*>([\s\S]*?)<\/code>/)
  assert.ok(example)
  const script = new MarkdownIt().utils.unescapeAll(example[1])
  const rehearsal = spawnSync(process.execPath, ["--permission", "--input-type=module", "--eval", script], {
    env: {},
    encoding: "utf8",
    timeout: 5000,
  })
  assert.ifError(rehearsal.error)
  assert.equal(rehearsal.status, 0, rehearsal.stderr)
  return rehearsal.stdout.trim().split("\n")
}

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
    "```flow\nRead <img src=x onerror=alert(1)>\n\nCheck the value\n```\n\n" +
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
  assert.match(html, /<script src="\/copy\.js" defer>/)
  assert.match(html, /<div data-copy-example><pre><code[^>]*>assert\.ok\(mock\)/)
  assert.ok(html.includes('<ol class="guide-flow">\n<li>Read &lt;img src=x onerror=alert(1)&gt;</li>\n<li>Check the value</li>\n</ol>'))
  assert.doesNotMatch(html, /<img/)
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

test("compound positions guide preserves entry points and reconciles the illustrative legs", async t => {
  const root = await mkdtemp(join(tmpdir(), "glitch-compound-guide-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const directory of ["guide", "site", ".github"]) {
    await cp(new URL(`../${directory}/`, import.meta.url), join(root, directory), { recursive: true })
  }
  await symlink(fileURLToPath(new URL("../node_modules", import.meta.url)), join(root, "node_modules"))
  const result = spawnSync(process.execPath, [join(root, "site/build.mjs")], { encoding: "utf8", timeout: 10_000 })
  assert.equal(result.status, 0, result.stderr)

  const page = path => readFile(join(root, "dist", path), "utf8")
  const url = "/strategies/index.html"
  const guide = await page(url.slice(1))
  for (const [source, fragment] of [
    ["quickstart.html", "compound-positions-and-order-legs"],
    ["strategies/blocks.html", "what-you-can-run-today"],
    ["strategies/python-api.html", "migration"],
    ["architecture/strategy-sandbox.html", "strategy-and-runner-authority"],
  ]) {
    assert.ok((await page(source)).includes(`href="${url}#${fragment}"`))
    assert.ok(guide.includes(`id="${fragment}"`))
  }
  const record = JSON.parse(await page("search.json")).find(item => item.url === url)
  assert.ok(record)
  for (const query of ["compound positions", "rebalance", "leg", "venue capability"]) {
    assert.ok(`${record.title} ${record.description} ${record.body}`.toLowerCase().includes(query))
  }

  const legs = Array.from(guide.matchAll(/<td>([A-D])<\/td>\s*<td>Venue [A-C]<\/td>\s*<td>[^<]+<\/td>\s*<td[^>]*>([\d.]+)<\/td>\s*<td>(Buy|Short) (\d+) [^<]+<\/td>\s*<td[^>]*>(\d+)<\/td>/g))
  assert.deepEqual(legs.map(([, leg]) => leg), ["A", "B", "C", "D"])
  const gross = legs.reduce((total, [, , price, , quantity, value]) => {
    assert.equal(Number(price) * Number(quantity), Number(value))
    return total + Number(value)
  }, 0)
  assert.equal(gross, 500)
  assert.match(guide, /600 quote-unit gross allocation, the legs use 500 and leave 100 unassigned/)
  const flows = Array.from(guide.matchAll(/<ol class="guide-flow">([\s\S]*?)<\/ol>/g), ([, flow]) =>
    Array.from(flow.matchAll(/<li>([^<]+)<\/li>/g), ([, step]) => step))
  assert.deepEqual(flows, [
    [
      "Independent input feeds",
      "Strategy decision at signal close",
      "Group with four named legs",
      "Runner validation and sizing",
      "Per-venue paper adapters",
    ],
    [
      "B targets short 3",
      "Paper fill confirms short 2",
      "Confirm cancellation of the unfilled contract",
      "Rebalance requests 1 more short contract",
      "Check the fill and reconcile inventory",
    ],
  ])
  const drill = guide.split('id="offline-paper-rehearsal"')[1].split('id="implementation-references"')[0]
  const checkpoints = [...drill.matchAll(/<td>([^<]+)<\/td>((?:\s*<td[^>]*>-?\d+<\/td>){5})/g)]
    .map(([, stage, quantities]) => [
      stage,
      ...Array.from(quantities.matchAll(/>(-?\d+)<\/td>/g), ([, quantity]) => quantity),
    ].join(","))
  assert.equal(checkpoints.length, 8)
  const signedTargets = legs.map(([, , , direction, quantity]) => Number(quantity) * (direction === "Short" ? -1 : 1))
  assert.equal(checkpoints[0], "blocked: D,0,0,0,0,0")
  assert.equal(checkpoints[5], `rebalance fill confirmed,${signedTargets.join(",")},0`)
  assert.equal(checkpoints[7], "group close confirmed,0,0,0,0,0")
  assert.deepEqual(rehearse(drill), checkpoints)
})

test("portfolio recovery builds, runs the paper ledger and is indexed for search", async t => {
  const root = await mkdtemp(join(tmpdir(), "glitch-recovery-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  await Promise.all([
    cp(new URL("../guide/", import.meta.url), join(root, "guide"), { recursive: true }),
    cp(new URL("../site/", import.meta.url), join(root, "site"), { recursive: true }),
    cp(new URL("../.github/docs-content.json", import.meta.url), join(root, ".github/docs-content.json")),
    symlink(fileURLToPath(new URL("../node_modules", import.meta.url)), join(root, "node_modules")),
  ])

  const build = spawnSync(process.execPath, [join(root, "site/build.mjs")], { encoding: "utf8", timeout: 10_000 })
  assert.equal(build.status, 0, build.stderr)

  const path = "/operations/recovery.html"
  const html = await readFile(join(root, "dist", path), "utf8")
  assert.match(html, /id="paper-recovery-drill"/)
  assert.match(html, /<div class="table-scroll" role="region" aria-label="Table" tabindex="0"><table>/)
  const drill = html.split('id="paper-recovery-drill"')[1].split('id="share-evidence-safely"')[0]
  const rows = [...drill.matchAll(/<td>(\d{2}:\d{2})<\/td>\s*<td>[^\n]*<\/td>((?:\s*<td[^>]*>[\d,]+<\/td>){4})/g)]
  assert.equal(rows.length, 7)
  const checkpoints = rows.map(([, time, amounts]) => [
    time,
    ...Array.from(amounts.matchAll(/>([\d,]+)<\/td>/g), ([, amount]) => amount.replaceAll(",", "")),
  ].join(","))
  const replay = rehearse(drill)
  assert.deepEqual(replay, checkpoints)
  assert.deepEqual(replay.slice(1, 3), ["09:00,800,300,500,2", "09:01,800,300,500,2"])
  assert.equal(replay.at(-1), "09:05,1000,0,1000,0")

  const index = JSON.parse(await readFile(join(root, "dist/search.json"), "utf8"))
  assert.ok(index.some(page => page.url === path && page.body.includes("Degraded journal")))
  const incidents = await readFile(join(root, "dist/operations/incidents.html"), "utf8")
  assert.ok(incidents.includes(`href="${path}#portfolio-incident-recovery">portfolio incident recovery</a>`))
  const runner = await readFile(join(root, "dist/architecture/strategy-sandbox.html"), "utf8")
  assert.ok(runner.includes(`href="${path}#paper-recovery-drill"`))
  const glossary = await readFile(join(root, "dist/glossary.html"), "utf8")
  assert.ok(glossary.includes(`href="${path}#recover-a-partial-entry"`))
})
