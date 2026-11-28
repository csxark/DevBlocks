# @devblocks/cli

`devblocks init | add | remove | list | validate | build | sync` — install DevBlocks components into a repository, render them to SVG locally and keep a managed section of your README in sync. One bundled file with fonts and `layout.wasm` beside it; no network access, no tokens.

```sh
devblocks init --defaults --username ada --name "Ada"
devblocks add skill-matrix
devblocks build
devblocks sync
```

Node 20.11+. MIT. Not published to npm yet; see docs/CLI.md in the repository.
