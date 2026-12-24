/* Loads the browser scripts into a Node vm context with tiny DOM stubs, so calculations can be tested without a browser. */
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const W = new URL('../../src/main/webapp/js/', import.meta.url);
const FILES = ['controllers/core.js', 'models/data.js', 'models/store.js', 'services/ops.js', 'services/ai.js', 'services/embed.js', 'views/home.js', 'views/reasons.js', 'views/rta.js', 'views/people.js', 'views/bpo.js', 'views/impact.js', 'services/sfdc.js', 'views/voc.js', 'views/pm.js', 'views/report.js', 'views/playbook.js', 'services/search.js'];
export function loadSuite() {
  const store = new Map(), noop = () => {};
  const el = () => ({style: {}, classList: {add: noop, remove: noop, toggle: noop}, setAttribute: noop, appendChild: noop, addEventListener: noop, querySelectorAll: () => [], querySelector: () => null, innerHTML: '', textContent: ''});
  const ctx = {
    console, setTimeout, clearTimeout, TextDecoder, TextEncoder, Blob, URL, Intl, performance,
    navigator: {userAgent: 'node'}, location: {hash: '', pathname: '/', origin: 'http://localhost'},
    localStorage: {getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i], get length() { return store.size; }},
    document: {addEventListener: noop, getElementById: () => null, querySelectorAll: () => [], querySelector: () => null, createElement: el, documentElement: {}, body: el()},
    addEventListener: noop
  };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of FILES) vm.runInContext(readFileSync(new URL(f, W), 'utf8'), ctx, {filename: f});
  vm.runInContext("ST = {v: 1, lang: 'ja', cur: null, cases: [], pb: fixPB(null)}; C = normCase(demoCase()); ST.cases = [C]; ST.cur = C.id;", ctx);
  return ctx;
}
