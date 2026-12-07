// Turn SWC output (as stored in the webpack cache) back into source: _jsx() calls -> JSX, and undo Next's
// compile-time rewrites (client/server directives, barrel imports, typeof window folding, next/dynamic metadata).
// Run from the AcademiQ folder (uses Babel bundled in its next):  node restore.js <raw dir> <src dir>
const fs = require('fs');
const path = require('path');
const nreq = m => require(require.resolve(`next/dist/compiled/babel/${m}`, { paths: [process.cwd()] }));
const parser = nreq('parser');
const traverse = nreq('traverse').default || nreq('traverse');
const generate = nreq('generator').default || nreq('generator');
const t = nreq('types');

const [rawDir, outDir] = process.argv.slice(2);
const notes = [];

function jsxName(node) {
  if (t.isStringLiteral(node)) return t.jsxIdentifier(node.value);
  if (t.isIdentifier(node)) return t.jsxIdentifier(node.name);
  if (t.isMemberExpression(node) && !node.computed) {
    const obj = jsxName(node.object);
    return obj && t.jsxMemberExpression(obj, t.jsxIdentifier(node.property.name));
  }
  return null;
}

// comments on a JSX child would print as literal text; move them into {/* */} containers
function withComments(node, child) {
  const lead = (node.leadingComments || []).filter(c => c.value !== '#__PURE__');
  const trail = (node.trailingComments || []).filter(c => c.value !== '#__PURE__');
  node.leadingComments = node.trailingComments = null;
  const box = cs => { const e = t.jsxEmptyExpression(); e.innerComments = cs.map(c => ({ ...c, type: 'CommentBlock' })); return t.jsxExpressionContainer(e); };
  return [...(lead.length ? [box(lead)] : []), child, ...(trail.length ? [box(trail)] : [])];
}

function toChild(node) {
  if (t.isJSXElement(node) || t.isJSXFragment(node)) return node;
  if (t.isStringLiteral(node) && /^\S(.*\S)?$/s.test(node.value) && !/[{}<>\n]/.test(node.value)) return t.jsxText(node.value);
  return t.jsxExpressionContainer(node);
}

function convert(call, names) {
  const [type, props, key] = call.arguments;
  if (!type || (props && !t.isObjectExpression(props))) return null;
  const isFrag = t.isIdentifier(type) && type.name === names.Fragment;
  const attrs = [];
  let children = [];
  if (key) attrs.push(t.jsxAttribute(t.jsxIdentifier('key'), t.jsxExpressionContainer(key)));
  for (const p of props ? props.properties : []) {
    if (t.isSpreadElement(p)) { attrs.push(t.jsxSpreadAttribute(p.argument)); continue; }
    if (!t.isObjectProperty(p) || p.computed) return null;
    const name = t.isIdentifier(p.key) ? p.key.name : t.isStringLiteral(p.key) ? p.key.value : null;
    if (name == null) return null;
    if (name === 'children') {
      children = (t.isArrayExpression(p.value) && call.callee.name === names.jsxs ? p.value.elements : [p.value]).flatMap(n => withComments(n, toChild(n)));
      continue;
    }
    const v = p.value;
    const value = t.isStringLiteral(v) && !/["\n\\]/.test(v.value) ? t.stringLiteral(v.value) : t.jsxExpressionContainer(v);
    attrs.push(t.jsxAttribute(name.includes(':') ? t.jsxNamespacedName(t.jsxIdentifier(name.split(':')[0]), t.jsxIdentifier(name.split(':')[1])) : t.jsxIdentifier(name), value));
  }
  if (isFrag && attrs.length === 0) return t.jsxFragment(t.jsxOpeningFragment(), t.jsxClosingFragment(), children);
  const name = isFrag ? t.jsxMemberExpression(t.jsxIdentifier('React'), t.jsxIdentifier('Fragment')) : jsxName(type);
  if (!name) return null;
  const selfClosing = children.length === 0;
  return t.jsxElement(t.jsxOpeningElement(name, attrs, selfClosing), selfClosing ? null : t.jsxClosingElement(name), children, selfClosing);
}

function restoreJsx(code, rel) {
  const ast = parser.parse(code, { sourceType: 'module', plugins: ['jsx'] });
  const names = {};
  traverse(ast, {
    enter(p) {
      for (const k of ['leadingComments', 'trailingComments', 'innerComments'])
        if (p.node[k]) p.node[k] = p.node[k].filter(c => c.value !== '#__PURE__');
    },
    ImportDeclaration(p) {
      if (p.node.source.value !== 'react/jsx-runtime') return;
      for (const s of p.node.specifiers) names[s.imported.name] = s.local.name;
      p.remove();
    },
  });
  if (!names.jsx && !names.jsxs) return code;
  let left = 0;
  traverse(ast, {
    CallExpression: {
      exit(p) {
        const c = p.node.callee;
        if (!t.isIdentifier(c) || (c.name !== names.jsx && c.name !== names.jsxs)) return;
        const el = convert(p.node, names);
        if (el) p.replaceWith(el); else left++;
      },
    },
  });
  if (left) notes.push(`${rel}: ${left} jsx call(s) could not be converted`);
  if (names.Fragment && /\bReact\.Fragment\b/.test(generate(ast).code) && !/import React\b/.test(code)) notes.push(`${rel}: uses React.Fragment, check React import`);
  return generate(ast, { jsescOption: { minimal: true }, comments: true }).code;
}

function fixups(code, rel) {
  // ssr layer: optimizeServerReact wraps effects in a macro that is false on the server
  code = code.replace(/process\.env\.__NEXT_PRIVATE_MINIMIZE_MACRO_FALSE && /g, '');
  code = code.replace(/\/\*#__PURE__\*\/ ?/g, '').replace(/\/\*#__TURBOPACK_DISABLE_EXPORT_MERGING__\*\/ ?/g, '');
  // "use client" became a marker comment
  code = code.replace(/\/\* __next_internal_client_entry_do_not_use__ [^*]*\*\/ ?/, () => { notes.push(`${rel}: restored 'use client'`); return ''; });
  if (/registerClientReference|__next_internal_client_entry/.test(code)) notes.push(`${rel}: leftover client marker`);
  const wasClient = /restored 'use client'$/.test(notes[notes.length - 1] || '') && notes[notes.length - 1].startsWith(rel);
  // "use server" became a marker comment plus registration code
  let wasServer = false;
  code = code.replace(/\/\* __next_internal_action_entry_do_not_use__ [^*]*\*\/ ?/, () => { wasServer = true; return ''; });
  code = code.replace(/import \{ registerServerReference \} from "private-next-rsc-server-reference";\n?/g, '')
    .replace(/import \{ encryptActionBoundArgs, decryptActionBoundArgs \} from "private-next-rsc-action-encryption";\n?/g, '')
    .replace(/import \{ ensureServerEntryExports \} from "private-next-rsc-action-validate";\n?ensureServerEntryExports\(\[[^\]]*\]\);\n?/g, '')
    .replace(/^registerServerReference\(.*\);\n?/gm, '');
  if (/registerServerReference|private-next-/.test(code)) notes.push(`${rel}: leftover server-action plumbing`);
  // SWC inlines process.env.NODE_ENV
  code = code.replace(/"(production|development|test)" (!==|===) "/g, 'process.env.NODE_ENV $2 "');
  // optimizePackageImports rewrites
  code = code.replace(/"__barrel_optimize__\?names=[^!]*!=!([^"]+)"/g, '"$1"');
  // SWC folds typeof window on the server; "undefined" === ... is always that
  // SWC folds typeof window: "undefined" on the server, "object" in the browser; a literal on the left is always that
  code = code.replace(/"object" ([!=]==)/g, (m, op) => { notes.push(`${rel}: restored typeof window`); return `typeof window ${op}`; });
  code = code.replace(/"undefined" ([!=]==)/g, (m, op) => { notes.push(`${rel}: restored typeof window`); return `typeof window ${op}`; });
  // next/dynamic: drop the injected loadableGenerated block
  code = code.replace(/,?\s*loadableGenerated: \{\s*(?:webpack: \(\)\s*=>\s*\[[^\]]*\]|modules: \[[^\]]*\])\s*\},?/g, m => (m.trim().endsWith(',') && m.trim().startsWith(',') ? ',' : ''));
  code = code.replace(/typeof require\.resolveWeak !== "undefined" && require\.resolveWeak\([^)]*\);?/g, '');
  // the top-of-file doc comment sits before the directive in the original; the directive must lead
  if (wasClient) code = `'use client';\n\n${code}`;
  if (wasServer) code = `'use server';\n\n${code}`;
  return code.replace(/\n{3,}/g, '\n\n').trimStart() + (code.endsWith('\n') ? '' : '\n');
}

for (const file of fs.readdirSync(rawDir, { recursive: true })) {
  const src = path.join(rawDir, file);
  if (!fs.statSync(src).isFile() || file.startsWith('_')) continue;
  const rel = file.replace(/\\/g, '/');
  let code = fs.readFileSync(src, 'utf8');
  if (/\.(tsx?|jsx?)$/.test(rel)) {
    try { code = fixups(restoreJsx(code, rel), rel); } catch (e) { notes.push(`${rel}: FAILED ${e.message}`); }
  }
  const out = path.join(outDir, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, code);
}
console.log(notes.join('\n'));
