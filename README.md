# glitch-docs

The glitch guide: setup, architecture, data feeds, research methods, operations and decision records for the glitch-trading repositories.

Pages live in `guide/`, one topic per Markdown file with `title`, `description` and `order` front matter.

```sh
pnpm install
pnpm test    # builder checks
pnpm build   # writes the site to dist/
```

The build fails on a broken relative link, a missing heading anchor, missing front matter, a content-policy match from `.github/docs-content.json`, or a failing `# check` example. Link to source code with absolute GitHub URLs on `main`; the build does not check those.
