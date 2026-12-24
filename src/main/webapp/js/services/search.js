'use strict';
/* Suite-wide search: jump to a screen, a card, a field, a tab, a task, a playbook line, a KPI, a case or an action */
let SIDX = null;
const SKIND = {view: ['画面', 'Screen'], sec: ['見出し', 'Section'], fld: ['項目', 'Field'], tab: ['タブ', 'Tab'], task: ['タスク', 'Task'], pb: ['プレイブック', 'Playbook'], kpi: ['KPI', 'KPI'], case: ['案件', 'Case'], act: ['操作', 'Action']};
/* words people type that are not printed on the screen as such */
const SALIAS = [
  ['アウトバウンド 架電 アポ 来場 成約 タイムシェア リスト 歩留まり funnel outbound appointment', 'automation', {sel: '#obCard', ja: 'アポから成約までの試算', en: 'Dials to contracts'}],
  ['アポのペース 目標アポ 架電数 当日 outbound pace', 'rta', {ja: '当日運用（アウトバウンド）', en: 'Intraday (outbound)'}],
  ['特商法 特定商取引法 電話勧誘 再勧誘 架電停止 クーリングオフ do not call', 'home', {sel: '#indNote', ja: '案件ハブ（この業種の注意）', en: 'Case hub (industry notes)'}],
  ['TEMU Temu テム 越境EC 越境 返品 返金 差額返金 遅配補償 タイムシェア マリオット 宿泊体験 説明会 業種 cross-border timeshare industry', 'home', {sel: '#indNote', ja: '案件ハブ（業種と注意）', en: 'Case hub (industry and notes)'}],
  ['VOC 顧客の声 お客さまの声 ケース 件名 不満 苦情 分類 FAQ voice of customer complaints', 'voc', {ja: 'VOC分析', en: 'VOC analysis'}],
  ['防げた問い合わせ なくすべき 失敗需要 failure demand preventable', 'voc', {sel: '#vocC1', ja: '呼量削減・ROIに反映', en: 'Apply to Deflection & ROI'}],
  ['ROI 投資対効果 回収 費用対効果 根拠', 'automation', {sel: '#arWhy', ja: 'ROIの計算と根拠', en: 'How the ROI is calculated'}],
  ['ガント スケジュール 工程表 日程 gantt schedule', 'tasks', {click: '[data-pmt="gantt"]', ja: 'スケジュール（ガント）', en: 'Schedule (Gantt)'}],
  ['RACI 役割分担 責任分担', 'tasks', {click: '[data-pmt="raci"]', ja: 'RACI', en: 'RACI'}],
  ['重要度 緊急度 マトリクス priority matrix', 'tasks', {click: '[data-pmt="matrix"]', ja: '重要度×緊急度', en: 'Priority matrix'}],
  ['Erlang アーラン 必要人数 人数計算 WFM シフト作成 staffing', 'staffing', {}],
  ['規約 利用規約 免責 同意 terms disclaimer', 'legal', {}],
  ['復元 バックアップ 不具合 エラー 自己診断 サポート 保守 restore bug support', 'support', {}],
  ['SFDC Salesforce セールスフォース CSV 取り込み インポート import', 'import', {}],
  ['QBR MBR レポート 報告書 report', 'report', {}],
  ['労務 36協定 残業 法令 シフトチェック labor overtime', 'people', {click: '[data-ptab="labor"]', ja: 'シフトの労務チェック', en: 'Shift labor check'}],
  ['離職 離職コスト 定着 attrition', 'people', {click: '[data-ptab="cost"]', ja: '離職コスト', en: 'Attrition cost'}],
  ['研修 修了 卒業 グリッド training', 'people', {click: '[data-ptab="train"]', ja: '研修の修了率', en: 'Training throughput'}],
  ['委託 BPO アウトソーシング RFP SLA outsourcing', 'bpo', {}],
  ['RTA リアルタイム 当日 待ち呼 intraday', 'rta', {}],
  ['効果測定 差の差 パイロット before after impact', 'impact', {}],
  ['診断 8領域 ワークベンチ diagnose workbench', 'diagnose', {}],
  ['課題ナビ センター課題ナビ 改善設計 打ち手 navi', 'design', {}],
  ['トレーニング エージェント研修 trainer', 'training', {}],
  ['トーク スクリプト 応対 script', 'scripts', {}],
  ['プレイブック 判定基準 しきい値 方針 落とし穴 改善実績 playbook threshold', 'playbook', {}],
  ['生成AI 自動化 チャットボット IVR FAQ 呼量削減 deflection genai', 'automation', {}],
  ['人件費 相場 SV比率 設備費 in-house cost', 'bpo', {}],
  ['ログイン クラウド Supabase 同期 アクセスコード login cloud sync', 'support', {sel: '#pfIn, #pfOut, #pfCode', ja: 'クラウド保存とAI', en: 'Cloud save & AI'}]
];
const snorm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60)).replace(/\s+/g, '');
function sBuild() {
  const out = [], seen = new Map(), add = e => { if (!e.label) return; const k = e.view + '|' + e.kind + '|' + e.label, had = seen.get(k); if (had) { if (e.alias) { had.alias = (had.alias || '') + ' ' + e.alias; had.n = snorm(had.label + ' ' + had.alias); } had.click = had.click || e.click; had.sel = had.sel || e.sel; return; } seen.set(k, e); e.n = snorm(e.label + ' ' + (e.alias || '')); out.push(e); };
  const viewName = id => MODS[id] ? L(MODS[id].ja, MODS[id].en) : id;
  NAV.forEach(([, items]) => items.forEach(([id]) => { if (MODS[id]) add({kind: 'view', view: id, label: viewName(id)}); }));
  /* render each screen off-page and read its headings, field labels and tab buttons */
  const box = document.createElement('div');
  Object.keys(MODS).forEach(id => {
    let html = ''; try { html = MODS[id].view(); } catch (e) { return; }
    box.innerHTML = html;
    box.querySelectorAll('h2,h3,h4').forEach(h => { const t = h.textContent.trim(); if (t && t.length < 60) add({kind: 'sec', view: id, label: t, find: t}); });
    box.querySelectorAll('label.fld > span:first-child').forEach(s => { const t = s.textContent.trim(); if (t && t.length < 50) add({kind: 'fld', view: id, label: t, find: t}); });
    box.querySelectorAll('[data-ptab],[data-pmt]').forEach(b => { const a = b.dataset.ptab ? 'data-ptab' : 'data-pmt'; add({kind: 'tab', view: id, label: b.textContent.trim(), click: `[${a}="${b.getAttribute(a)}"]`}); });
  });
  box.innerHTML = '';
  SALIAS.forEach(([words, view, o]) => { if (MODS[view]) add({kind: o.click || o.sel ? (o.click ? 'tab' : 'sec') : 'view', view, label: o.ja ? L(o.ja, o.en) : viewName(view), alias: words, click: o.click, sel: o.sel}); });
  KPI_DEF.forEach(d => add({kind: 'kpi', view: 'home', label: L(d.ja, d.en), alias: d.k, sel: '#kj_' + d.k, row: true}));
  try { pmState().tasks.forEach((t, i) => add({kind: 'task', view: 'tasks', label: t.title, alias: (t.owner || '') + ' ' + (t.phase || ''), task: i})); } catch (e) {}
  [['principles', '方針', 'Principles'], ['plays', '効いた打ち手', 'Plays'], ['pits', '落とし穴', 'Pitfalls']].forEach(([k, ja, en]) => (ST.pb[k] || []).forEach((x, i) => add({kind: 'pb', view: 'playbook', label: x.length > 70 ? x.slice(0, 68) + '…' : x, alias: L(ja, en) + ' ' + x, pbl: k, line: i})));
  (ST.pb.cases || []).forEach((c, i) => add({kind: 'pb', view: 'playbook', label: L('改善実績：', 'Case: ') + c.seg, alias: c.iss + ' ' + c.act + ' ' + c.kpi, find: L('改善実績（提案の根拠）', 'Track record (evidence for proposals)')}));
  ST.cases.forEach(c => add({kind: 'case', view: VIEW, label: c.name, caseId: c.id}));
  [[L('バックアップ（JSONで保存・読み込み）', 'Backup (save / load JSON)'), 'backup json 保存 読み込み', () => backupDialog()], [L('新しい案件を作る', 'Create a new case'), 'new case 新規 デモ', () => newCaseDialog()], [L('AIコパイロットを開く', 'Open AI copilot'), 'ai copilot コパイロット', () => { if ($('ai').hidden) $('bAI').click(); }], [L('表示言語を切り替える', 'Switch language'), 'english 日本語 language 言語', () => $('bLang').click()], [L('不具合報告を作る', 'Create a bug report'), 'bug 不具合 報告', () => bugReport()]]
    .forEach(([label, alias, fn]) => add({kind: 'act', view: '', label, alias, fn}));
  return out;
}
function sQuery(q) {
  const n = snorm(q); if (!n) return [];
  if (!SIDX) SIDX = sBuild();
  const terms = String(q).normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean).map(snorm);
  const order = {view: 0, tab: 1, sec: 2, kpi: 3, act: 4, fld: 5, case: 6, task: 7, pb: 8};
  return SIDX.map(e => { const ln = snorm(e.label); if (!terms.every(t => e.n.includes(t))) return null; const s = ln === n ? 0 : ln.startsWith(n) ? 1 : ln.includes(n) ? 2 : 3; return {e, s: s * 10 + (order[e.kind] ?? 9)}; })
    .filter(Boolean).sort((a, b) => a.s - b.s).slice(0, 14).map(x => x.e);
}
function sFlash(el) { if (!el) return; el.scrollIntoView({block: 'center', behavior: 'smooth'}); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 2200); }
function sAfter(view, fn) { let n = 0; const tick = () => { if (VIEW === view && $('main').innerHTML) fn(); else if (n++ < 30) setTimeout(tick, 50); }; setTimeout(tick, 60); }
function sGo(e) {
  sClose();
  if (e.fn) return e.fn();
  if (e.caseId) { switchCase(e.caseId); return; }
  if (e.task != null) { PMV.filter = 'all'; PMV.owner = ''; PMV.phase = ''; PMV.tab = 'list'; }
  if (e.click && e.click.includes('data-ptab')) { const m = /"(\w+)"/.exec(e.click); if (m) C.ppl.tab = m[1]; }
  if (e.click && e.click.includes('data-pmt')) { const m = /"(\w+)"/.exec(e.click); if (m) PMV.tab = m[1]; }
  const land = () => {
    if (e.task != null) return sFlash($('pmr_' + e.task));
    if (e.sel) { const el = document.querySelector('#main ' + e.sel) || document.querySelector(e.sel); return sFlash(e.row ? el?.closest('tr') : el); }
    if (e.pbl) { const ta = document.querySelector(`[data-pbl="${e.pbl}"]`); if (ta) { const lines = ta.value.split('\n'); let st = 0; for (let i = 0; i < e.line; i++) st += lines[i].length + 1; sFlash(ta); setTimeout(() => { ta.focus({preventScroll: true}); ta.setSelectionRange(st, st + (lines[e.line] || '').length); }, 350); } return; }
    if (e.find) { const t = e.find; const el = [...document.querySelectorAll('#main h2,#main h3,#main h4,#main label.fld > span:first-child')].find(x => x.textContent.trim() === t); return sFlash(el ? (el.closest('.card,label.fld') || el) : null); }
    if (e.kind === 'tab') return sFlash(document.querySelector('#main ' + (e.click || '')));
    window.scrollTo({top: 0, behavior: 'smooth'});
  };
  if (VIEW === e.view) { render(); sAfter(e.view, land); } else { go(e.view); sAfter(e.view, land); }
}
let SSEL = 0, SRES = [];
function sRender() {
  const box = $('qRes'), q = $('q').value; SRES = sQuery(q); SSEL = 0;
  if (!q.trim()) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = SRES.length ? SRES.map((e, i) => `<button type="button" class="qr${i === SSEL ? ' on' : ''}" data-qi="${i}" role="option" aria-selected="${i === SSEL}"><span class="qk">${esc(L(...SKIND[e.kind]))}</span><span class="ql">${esc(e.label)}</span><span class="qv">${esc(e.view && MODS[e.view] && e.kind !== 'view' && e.kind !== 'case' ? L(MODS[e.view].ja, MODS[e.view].en) : '')}</span></button>`).join('')
    : `<p class="note" style="padding:10px 12px;margin:0">${L('見つかりませんでした。別の言葉で試してください（例：ROI、RACI、離職、シフト）。', 'No matches. Try another word (e.g. ROI, RACI, attrition, shift).')}</p>`;
  box.querySelectorAll('[data-qi]').forEach(b => { b.onmousedown = ev => { ev.preventDefault(); sGo(SRES[+b.dataset.qi]); }; });
}
function sMove(d) { if (!SRES.length) return; SSEL = (SSEL + d + SRES.length) % SRES.length; $('qRes').querySelectorAll('[data-qi]').forEach((b, i) => { b.classList.toggle('on', i === SSEL); b.setAttribute('aria-selected', i === SSEL); if (i === SSEL) b.scrollIntoView({block: 'nearest'}); }); }
function sClose() { $('qRes').hidden = true; $('q').value = ''; $('q').blur(); }
function sInit() {
  const q = $('q'); let comp = false;
  q.placeholder = L('検索（/ キー）', 'Search ( / )');
  q.addEventListener('focus', () => { SIDX = null; });
  q.addEventListener('compositionstart', () => comp = true);
  q.addEventListener('compositionend', () => { comp = false; sRender(); });
  q.addEventListener('input', () => { if (!comp) sRender(); });
  q.addEventListener('keydown', ev => {
    if (ev.isComposing || comp) return;
    if (ev.key === 'ArrowDown') { ev.preventDefault(); sMove(1); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); sMove(-1); }
    else if (ev.key === 'Enter') { ev.preventDefault(); if (SRES[SSEL]) sGo(SRES[SSEL]); } else if (ev.key === 'Escape') sClose();
  });
  q.addEventListener('blur', () => setTimeout(() => { $('qRes').hidden = true; }, 150));
  document.addEventListener('keydown', ev => {
    const t = ev.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if ((ev.key === '/' && !typing) || ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k')) { ev.preventDefault(); q.focus(); q.select(); }
  });
}
