// Recover original src/ module sources from a Next.js webpack persistent cache, using webpack's own deserializer.
// Run from the AcademiQ folder (needs its node_modules/next):  node extract.js <cache/webpack> <out dir>
const fs = require('fs');
const path = require('path');
const wpmod = require(require.resolve('next/dist/compiled/webpack/webpack.js', { paths: [process.cwd()] }));
wpmod.init();
const { webpack } = wpmod;
// the client cache references mini-css-extract-plugin classes; Next's compiled copy registers them on demand
const MiniCss = require(require.resolve('next/dist/compiled/mini-css-extract-plugin/index.js', { paths: [process.cwd()] }));
const MiniCssPlugin = MiniCss.default || MiniCss;
MiniCssPlugin.getCssModule(webpack);
MiniCssPlugin.getCssDependency(webpack);
webpack.util.serialization.registerLoader(/^mini-css-extract-plugin\//, () => true);

const [cacheRoot, outDir] = process.argv.slice(2);
const SRC = /[\\/]AcademiQ[\\/]src[\\/]([^|!?]+?\.(?:tsx|ts|jsx|js|css))(?:\|([\w-]*))?$/;
const found = {}; // rel -> { text -> [where] }

async function readCache(dir) {
  const ser = webpack.util.serialization.createFileSerializer({ ...fs, join: path.join, dirname: path.dirname, relative: path.relative }, 'sha256');
  const logger = { log() {}, warn: console.warn, error: console.error, debug() {}, time() {}, timeEnd() {}, timeLog() {} };
  const container = await ser.deserialize(null, { filename: path.join(dir, 'index.pack'), extension: '.pack', logger, profile: false, retainedBuffer: x => x });
  const pack = await container.data();
  let ok = 0, bad = 0;
  for (const [key, info] of pack.itemInfo) {
    if (!key.startsWith('Compilation/modules|')) continue;
    const m = SRC.exec(key);
    if (!m) continue;
    try {
      let mod = pack.content[info.location].get(key);
      if (mod && typeof mod.then === 'function') mod = await mod;
      const src = mod && mod._source;
      if (!src) continue;
      const text = String(src.source());
      const rel = m[1].replace(/\\/g, '/');
      ((found[rel] ??= {})[text] ??= []).push(`${path.basename(dir)}:${m[2] || ''}`);
      ok++;
    } catch (e) {
      bad++;
      if (bad < 5) console.error('fail', key.slice(-120), e.message);
    }
  }
  console.log(path.basename(dir), 'modules ok', ok, 'failed', bad);
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  for (const d of fs.readdirSync(cacheRoot)) await readCache(path.resolve(cacheRoot, d));
  const report = {};
  for (const [rel, variants] of Object.entries(found).sort()) {
    const texts = Object.keys(variants);
    // rsc proxies of client components and client stubs of server actions are short; the real module is the longest
    const real = texts.filter(t => !/registerClientReference|createServerReference/.test(t));
    // prefer the server (ssr/rsc) build: the browser build is downleveled (?. becomes void 0 chains, params destructured)
    const server = real.filter(t => variants[t].some(w => w.startsWith('server-production') || w.startsWith('edge')));
    const pool = rel.endsWith('.css') ? real : (server.length ? server : real);
    const best = pool.reduce((a, b) => (b.length > a.length ? b : a));
    const out = path.join(outDir, rel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, best);
    report[rel] = { from: variants[best], bytes: best.length, others: texts.filter(t => t !== best).map(t => [variants[t].join(','), t.length]) };
  }
  fs.writeFileSync(path.join(outDir, '_extract_report.json'), JSON.stringify(report, null, 1));
  console.log(Object.keys(report).length, 'files');
  for (const [k, v] of Object.entries(report)) console.log(k, v.bytes, v.from.join(','), JSON.stringify(v.others));
})().catch(e => { console.error(e); process.exit(1); });
