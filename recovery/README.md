# Source recovery

Next.js keeps a persistent webpack cache in `.next/cache/webpack/*/index.pack`. For every module it stores the source after SWC has transformed it: TypeScript types stripped and JSX compiled to `jsx()` calls, but with names, structure and comments kept. These two scripts turn that cache back into an editable project.

## 1. `extract.js` — read modules out of the cache

```bash
cd <old project with .next/cache>          # must have node_modules (uses its next/webpack)
node --max-old-space-size=8192 path/to/recovery/extract.js .next/cache/webpack path/to/recovery/raw
```

How it works:
- It loads each `index.pack` with webpack's own deserializer (`webpack.util.serialization.createFileSerializer`). Next's mini-css-extract classes are registered first.
- It reads every `Compilation/modules|<abs path>/src/<file>|<layer>` entry.
- Each file exists once per layer (`rsc`, `ssr`, `app-pages-browser`, `action-browser`, `middleware`). The script drops client/server-reference proxy stubs and prefers the server layers, because the browser layer is down-levelled for old browsers. It then keeps the longest variant.
- It writes `raw/<file>` plus `_extract_report.json`.

## 2. `restore.js` — make it source again

```bash
node path/to/recovery/restore.js path/to/recovery/raw path/to/src
```

Steps:
- Uses Babel to rewrite `_jsx`/`_jsxs`/`_Fragment` calls back into JSX.
- Undoes the server-layer artifacts:
  - `process.env.__NEXT_PRIVATE_MINIMIZE_MACRO_FALSE &&` around effects
  - folded `typeof window` and `NODE_ENV` checks
  - `next/dynamic` loader metadata
  - barrel-optimize import paths
  - `/*#__PURE__*/` comments
- Turns the client-entry and server-action markers back into `'use client'` and `'use server'`.

After this the code was formatted with Prettier and finished by hand:
- a few spots Next rewrites beyond recognition (`next/font` in the root layout, an inline `'use server'` action, one `dynamic()` import)
- TypeScript types, added until `tsc --strict` passed

`raw/` is gitignored. It is the unedited extraction, kept for comparison.
