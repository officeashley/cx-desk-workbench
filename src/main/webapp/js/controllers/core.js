'use strict';
/* CX Advisory Suite — core: helpers, i18n, fields, charts, router */
var ST = null;      // whole state {v, lang, cur, cases[], pb}
var C = null;       // current case
var LANG = 'ja';
var VIEW = 'home';
const MODS = {}, ORDER = [];

const L = (ja, en) => LANG === 'en' ? (en ?? ja) : ja;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { if (v === null || v === undefined || v === '') return NaN; const n = parseFloat(String(v).replace(/[,\s¥￥%円]/g, '')); return isFinite(n) ? n : NaN; };
const nz = v => { const n = num(v); return isFinite(n) ? n : 0; };
const fx = (n, d = 0) => isFinite(n) ? Number(n).toLocaleString(LANG === 'en' ? 'en-US' : 'ja-JP', {maximumFractionDigits: d, minimumFractionDigits: d}) : '–';
const yen = n => isFinite(n) ? '¥' + fx(Math.round(n)) : '–';
const man = n => !isFinite(n) ? '–' : (LANG === 'en' ? '¥' + fx(n / 1e6, 1) + 'M' : fx(n / 1e4, 0) + '万円');
const pc = (n, d = 1) => isFinite(n) ? fx(n, d) + '%' : '–';
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
const clone = o => JSON.parse(JSON.stringify(o));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dget = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const dset = (o, p, v) => { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach(k => { if (a[k] == null || typeof a[k] !== 'object') a[k] = {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };
const sum = a => a.reduce((x, y) => x + (isFinite(y) ? y : 0), 0);
const mean = a => { const b = a.filter(isFinite); return b.length ? sum(b) / b.length : NaN; };
const sd = a => { const b = a.filter(isFinite); if (b.length < 2) return NaN; const m = mean(b); return Math.sqrt(sum(b.map(x => (x - m) ** 2)) / (b.length - 1)); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const daysSince = d => { if (!d) return 0; const [y, m, dd] = d.split('-').map(Number); const t = new Date(y, m - 1, dd); return Math.floor((Date.now() - t.getTime()) / 864e5); };

/* ---------- i18n for static nodes ---------- */
function applyI18n() {
  document.querySelectorAll('[data-i]').forEach(e => { const [ja, en] = e.dataset.i.split('|'); e.textContent = L(ja, en); });
  document.documentElement.lang = LANG;
  $('bLang').textContent = LANG === 'ja' ? 'EN' : 'JA';
  if ($('q')) $('q').placeholder = L('検索（/ キー）', 'Search ( / )');
  $('aiIn').placeholder = L('質問や依頼を書いてください（例：この案件の優先課題を3つ）', 'Ask anything (e.g. top 3 priorities for this case)');
}

/* ---------- fields bound to the current case ---------- */
// fld(path, label, {t:'num'|'text'|'date'|'sel'|'area'|'chk', unit, opts:[[v,l]], ph, rows})
function fld(p, lab, o = {}) {
  const v = dget(C, p), id = 'f_' + p.replace(/[^a-zA-Z0-9]/g, '_');
  if (o.t === 'chk') return `<label class="chk"><input type="checkbox" id="${id}" data-k="${p}" data-t="chk"${v ? ' checked' : ''}> ${lab}</label>`;
  let inp;
  if (o.t === 'sel') inp = `<select id="${id}" data-k="${p}">${o.opts.map(([k, l]) => `<option value="${esc(k)}"${String(v) === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (o.t === 'area') inp = `<textarea id="${id}" data-k="${p}" rows="${o.rows || 4}" placeholder="${esc(o.ph || '')}">${esc(v ?? '')}</textarea>`;
  else inp = `<input id="${id}" data-k="${p}"${o.t === 'num' ? ' inputmode="decimal" data-t="num"' : ''} type="${o.t === 'date' ? 'date' : 'text'}" value="${esc(v ?? '')}" placeholder="${esc(o.ph || '')}">`;
  return `<label class="fld"><span>${lab}</span><span class="in">${inp}${o.unit ? `<em>${o.unit}</em>` : ''}</span></label>`;
}
// compact cell input for tables
function cin(p, o = {}) {
  const v = dget(C, p), lab = o.lab ? ` aria-label="${esc(o.lab)}"` : '';
  if (o.t === 'chk') return `<input type="checkbox" data-k="${p}" data-t="chk"${v ? ' checked' : ''}${lab} style="width:20px;height:20px;flex:none;accent-color:var(--acc)">`;
  if (o.t === 'sel') return `<select data-k="${p}"${lab}>${o.opts.map(([k, l]) => `<option value="${esc(k)}"${String(v) === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<input type="${o.t === 'date' ? 'date' : 'text'}" data-k="${p}"${o.t === 'num' ? ' inputmode="decimal" data-t="num"' : ''} value="${esc((o.tr ? rn(v) : v) ?? '')}"${lab} style="${o.w ? 'width:' + o.w : ''}">`;
}
function onField(e) {
  const t = e.target; if (!t.dataset || !t.dataset.k || !C) return;
  let v;
  if (t.dataset.t === 'chk') v = t.checked;
  else if (t.dataset.t === 'num') { v = t.value.trim() === '' ? null : num(t.value); if (v !== null && !isFinite(v)) return; }
  else v = t.value;
  dset(C, t.dataset.k, v);
  touch();
  const m = MODS[VIEW];
  if (t.dataset.rerender !== undefined) render(); else m && m.upd && m.upd(t.dataset.k);
}

/* ---------- KPI status from playbook ---------- */
function thFor(k, c = C) {
  const base = (ST.pb.th || {})[k] || PB_DEFAULT.th[k]; if (!base) return null;
  const ov = (TPL[c?.industry] || {}).th?.[k], tp = c?.temp ? TH_TEMP[k] : null;
  return Object.assign({}, base, ov || {}, tp || {});
}
function judge(k, v, c = C) {
  const t = thFor(k, c); if (!t || !isFinite(v)) return 'na';
  if (t.dir === 'hi') return v >= t.good ? 'ok' : v >= t.warn ? 'warn' : 'bad';
  if (t.dir === 'lo') return v <= t.good ? 'ok' : v <= t.warn ? 'warn' : 'bad';
  if (t.dir === 'band') return (v >= t.good[0] && v <= t.good[1]) ? 'ok' : (v >= t.warn[0] && v <= t.warn[1]) ? 'warn' : 'bad';
  if (t.dir === 'rel') { const tg = nz(c?.kpi?.tgt?.[k]); if (!tg) return 'na'; let dev = (v / tg - 1) * 100; if (!t.plus) dev = Math.abs(dev); else dev = Math.max(0, dev); return dev <= t.good ? 'ok' : dev <= t.warn ? 'warn' : 'bad'; }
  return 'na';
}
const JL = {ok: ['良い', 'Good'], warn: ['注意', 'Watch'], bad: ['危険', 'At risk'], na: ['—', '—']};
const chip = lv => `<span class="chip ${lv}">${L(...JL[lv])}</span>`;
const kdef = k => KPI_DEF.find(d => d.k === k) || (typeof VOC_KDEF !== 'undefined' && VOC_KDEF.find(d => d.k === k)) || {k, ja: k, en: k, u: ''};
const kname = k => { const d = kdef(k); return L(d.ja, d.en); };
/* industry helpers: outbound centers and email desks use their own KPI set and labels */
const indT = (c = C) => TPL[c?.industry] || TPL.gen;
const isOb = (c = C) => !!indT(c).ob;
const kset = (c = C) => { const T = indT(c); return T.kpis ? T.kpis.map(kdef) : KPI_DEF.filter(d => !d.x || (d.x === 'em' && T.email)); };
const kkeys = (c = C) => kset(c).map(d => d.k);
const lbl = (k, ja, en, c = C) => { const v = indT(c).lbl?.[k]; return v ? L(v[0], v[1]) : L(ja, en); };
/* a template name shown in English mode (names the user typed stay as typed) */
const rn = n => LANG === 'en' && typeof RN_EN !== 'undefined' && RN_EN[n] ? RN_EN[n] : n;
/* the 30/60/90-day list: an industry may replace the playbook's list (keys i0..) or add to it (keys x0..) */
const rmapOf = (c = C) => { const T = indT(c); return T.rmap ? T.rmap.map((r, i) => ({...r, i: 'i' + i})) : ST.pb.rmap.map((r, i) => ({...r, i})).concat((T.rmapAdd || []).map((r, i) => ({...r, i: 'x' + i}))); };
const kval = (k, v) => { const d = kdef(k); if (!isFinite(v)) return '–'; return fx(v, d.d ?? (d.u === '%' ? 1 : 1)) + (d.u ? (d.u === '%' ? '%' : ' ' + L(d.u, d.ue || d.u)) : ''); };

/* ---------- UI helpers ---------- */
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2600); }
function dlg(title, body, btns) {
  $('dlgT').textContent = title; $('dlgB').innerHTML = body;
  $('dlgF').innerHTML = ''; btns.forEach(b => { const e = document.createElement('button'); e.className = 'btn ' + (b.cls || ''); e.textContent = b.t; e.onclick = () => { const keep = b.fn && b.fn() === false; if (!keep) closeDlg(); }; $('dlgF').appendChild(e); });
  $('dlg').hidden = false; setTimeout(() => ($('dlgB').querySelector('input,select,textarea') || $('dlgF').lastChild)?.focus(), 30);
}
function closeDlg() { $('dlg').hidden = true; }
function setStatus(s) { $('status').textContent = s || ''; }

/* horizontal bars: items [{l, v, cls, txt}] */
function bars(items, max) {
  const m = max || Math.max(1, ...items.map(i => Math.abs(i.v) || 0));
  return `<div class="bars">${items.map(i => `<div class="bar"><span>${esc(i.l)}</span><span class="t"><i class="${i.cls || ''}" style="width:${clamp(Math.abs(i.v) / m * 100, 0, 100).toFixed(1)}%"></i></span><span class="num">${esc(i.txt ?? fx(i.v))}</span></div>`).join('')}</div>`;
}
/* line chart into <svg id>: series [{name, color, pts:[y|null], dash}], labels [x], opts {mark:index, yfmt, band:[lo,hi]} */
function lineChart(id, labels, series, opts = {}) {
  const svg = $(id); if (!svg) return;
  const draw = () => {
    const W = svg.clientWidth || 600, H = opts.h || 240, P = {l: 44, r: 12, t: 12, b: 28};
    const ys = series.flatMap(s => s.pts).filter(v => isFinite(v)); if (opts.band) ys.push(...opts.band);
    if (!ys.length) { svg.innerHTML = ''; return; }
    let lo = Math.min(...ys), hi = Math.max(...ys); const pad = (hi - lo) * .12 || 1; lo -= pad; hi += pad; if (opts.min != null && lo < opts.min) lo = opts.min;
    const n = labels.length, X = i => P.l + (n <= 1 ? 0 : i * (W - P.l - P.r) / (n - 1)), Y = v => P.t + (hi - v) * (H - P.t - P.b) / (hi - lo);
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, y = Y(v); g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}" stroke="#232b37"/><text x="${P.l - 6}" y="${y + 4}" text-anchor="end">${esc((opts.yfmt || (x => fx(x, 1)))(v))}</text>`; }
    if (opts.band) g += `<rect x="${P.l}" y="${Y(opts.band[1])}" width="${W - P.l - P.r}" height="${Math.max(0, Y(opts.band[0]) - Y(opts.band[1]))}" fill="#3fa9f5" opacity=".08"/>`;
    const step = Math.ceil(n / Math.max(2, Math.floor((W - 60) / 70)));
    labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`; });
    if (isFinite(opts.mark)) g += `<line x1="${X(opts.mark)}" x2="${X(opts.mark)}" y1="${P.t}" y2="${H - P.b}" stroke="#b28bff" stroke-dasharray="4 4"/><text x="${X(opts.mark) + 4}" y="${P.t + 10}" fill="#b28bff">${esc(opts.markLabel || '')}</text>`;
    series.forEach(s => {
      let d = '', pen = false;
      s.pts.forEach((v, i) => { if (!isFinite(v)) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2"${s.dash ? ' stroke-dasharray="5 4"' : ''}/>`;
      s.pts.forEach((v, i) => { if (isFinite(v) && n <= 40) g += `<circle cx="${X(i)}" cy="${Y(v)}" r="2.6" fill="${s.color}"/>`; });
    });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.innerHTML = g;
  };
  draw();
  if (svg._ro) svg._ro.disconnect();
  svg._ro = new ResizeObserver(draw); svg._ro.observe(svg);
}

/* ---------- safe mini markdown for AI output ---------- */
function md(s) {
  const lines = esc(s || '').split(/\r?\n/); let out = '', inl = false;
  const il = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  for (const raw of lines) {
    const l = raw.trimEnd();
    if (/^\s*[-*・]\s+/.test(l) || /^\s*\d+[.)．]\s+/.test(l)) { if (!inl) { out += '<ul>'; inl = true; } out += '<li>' + il(l.replace(/^\s*([-*・]|\d+[.)．])\s+/, '')) + '</li>'; continue; }
    if (inl) { out += '</ul>'; inl = false; }
    if (/^#{1,6}\s/.test(l)) out += '<h4>' + il(l.replace(/^#+\s*/, '')) + '</h4>';
    else if (l.trim()) out += '<p>' + il(l) + '</p>';
  }
  if (inl) out += '</ul>';
  return out;
}

/* ---------- download (capability, with standalone fallback) ---------- */
async function saveFile(name, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], {type: mime || 'application/octet-stream'});
  let dl = null; try { dl = await window.claude?.use?.('downloads'); } catch (e) {}
  if (dl) { try { await dl.save({filename: name, data: blob}); return true; } catch (e) { if (e && e.code === 'declined') return false; } }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); return true; } catch (e) { return false; }
}
const safeName = s => (String(s || 'case').normalize('NFKD').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'case').slice(0, 40);
const stamp = () => today().replace(/-/g, '');

/* ---------- modules & router ---------- */
const optL = arr => arr.map(([v, ja, en]) => [v, L(ja, en)]);
function reg(m) { MODS[m.id] = m; ORDER.push(m.id); }
const NAV = [
  ['', [['home', '◎']]],
  ['データ|Data', [['import', '⇪'], ['voc', '❝']]],
  ['診断・設計|Diagnose & design', [['diagnose', '⌕'], ['design', '◇'], ['staffing', '▦'], ['training', '✎'], ['scripts', '☏']]],
  ['打ち手|Levers', [['automation', '⚙'], ['bpo', '⇄']]],
  ['運用|Operations', [['rta', '◷'], ['people', '☺']]],
  ['管理|Manage', [['tasks', '☑']]],
  ['成果|Results', [['impact', '↗'], ['report', '▤']]],
  ['基準|Standards', [['playbook', '★']]],
  ['サポート|Support', [['support', '⚒'], ['legal', '§']]]
];
function renderNav() {
  $('nav').innerHTML = NAV.map(([g, items]) => (g ? `<div class="ng">${esc(L(...g.split('|')))}</div>` : '') + items.filter(([id]) => MODS[id]).map(([id, ic]) => {
    const m = MODS[id], linked = m.embed && C?.sum?.[m.embed]?.at;
    let bd = 0; try { bd = m.badge ? m.badge() : 0; } catch (e) { bd = 0; }
    return `<button class="nv${VIEW === id ? ' on' : ''}" data-go="${id}"><i>${ic}</i>${esc(L(m.ja, m.en))}${bd ? `<span class="nb" title="${esc(L('期限切れ', 'overdue'))}">${bd}</span>` : ''}${linked ? '<span class="dot" title="linked"></span>' : ''}</button>`;
  }).join('')).join('');
}
function renderCaseSel() {
  $('caseSel').innerHTML = ST.cases.map(c => `<option value="${esc(c.id)}"${c.id === ST.cur ? ' selected' : ''}>${esc(c.name || L('（無題の案件）', '(Untitled case)'))}${c.demo ? L('（デモ）', ' (demo)') : ''}</option>`).join('');
}
function go(v) { if (!MODS[v]) v = 'home'; if (location.hash.slice(1) !== v) location.hash = v; else { VIEW = v; render(); } }
/* the selected case next to every page title, so it is clear which case a screen is showing (the hub already shows it) */
const CHIP_ALL = ['playbook', 'legal', 'support'];
function caseChip() {
  if (VIEW === 'home') return; const h = $('main').querySelector('.hdr h2'); if (!h) return;
  const ind = L((TPL[C.industry] || TPL.gen).ja, (TPL[C.industry] || TPL.gen).en).split(/[（(]/)[0].trim();
  const html = CHIP_ALL.includes(VIEW) ? `<span class="casechip all" title="${esc(L('この画面は案件を切り替えても同じ内容です', 'This screen is the same for every case'))}">${L('全案件に共通', 'Shared by all cases')}</span>`
    : `<span class="casechip" title="${esc(L('この画面は次の案件の内容です', 'This screen shows this case'))}"><b>${esc(C.name || L('（無題の案件）', '(Untitled case)'))}</b><span class="ci">${esc(ind)}</span>${C.demo ? `<span class="cd">${L('デモ', 'Demo')}</span>` : ''}</span>`;
  h.insertAdjacentHTML('afterend', html);
}
function render() {
  if (!C) return;
  const m = MODS[VIEW] || MODS.home;
  renderNav(); renderCaseSel(); applyI18n();
  embedShow(m.embed || null);
  try { $('main').innerHTML = m.view(); m.after && m.after(); }
  catch (err) { $('main').innerHTML = typeof viewCrash === 'function' ? viewCrash(VIEW, err) : '<p>Error</p>'; }
  caseChip();
  aiQuick();
  window.claude?.hot?.snapshot?.(() => ({view: VIEW}));
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); return; }
});
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); VIEW = MODS[v] ? v : 'home'; render(); window.scrollTo(0, 0); });
