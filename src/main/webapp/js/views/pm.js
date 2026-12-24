'use strict';
/* Tasks, schedule (Gantt) and RACI per case.
   Task model follows Center Navigator's tracker (importance, urgency, owner, due, status); RACI rules follow RACI Builder (exactly one A, at least one R). */
const PM_ST = [['todo', '未着手', 'To do'], ['doing', '進行中', 'In progress'], ['hold', '保留', 'On hold'], ['done', '完了', 'Done']];
const PM_LV = [[3, '高', 'High'], [2, '中', 'Medium'], [1, '低', 'Low']];
const RACI_CYCLE = ['', 'R', 'A', 'AR', 'C', 'I'];
const RACI_NAME = {R: ['R 実行', 'R Responsible'], A: ['A 説明責任', 'A Accountable'], C: ['C 相談', 'C Consulted'], I: ['I 報告', 'I Informed']};
const PM_ROLES_TPL = ['センター長（スポンサー）', 'コンサル（Alex）', 'SVリーダー', 'WFM担当', '研修担当', 'IT・システム', '品質管理（QA）'];
let PMV = {tab: 'list', filter: 'open', sort: 'due', owner: '', phase: '', biz: true};

function pmState(c = C) { if (!c.pm || typeof c.pm !== 'object') c.pm = {tasks: [], roles: [], raci: {}}; if (!Array.isArray(c.pm.tasks)) c.pm.tasks = []; if (!Array.isArray(c.pm.roles)) c.pm.roles = []; c.pm.raci = c.pm.raci || {}; return c.pm; }
const dParse = s => { if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dFmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dAdd = (s, n) => { const d = dParse(s) || dParse(today()); d.setDate(d.getDate() + n); return dFmt(d); };
const isWk = d => d.getDay() === 0 || d.getDay() === 6;
const toBiz = s => { const d = dParse(s); if (!d) return s; while (isWk(d)) d.setDate(d.getDate() + 1); return dFmt(d); };
function bizAdd(s, n) { const d = dParse(toBiz(s)); if (!d) return s; let k = 0; while (k < n) { d.setDate(d.getDate() + 1); if (!PMV.biz || !isWk(d)) k++; } return dFmt(d); }
function spanDays(a, b) { const x = dParse(a), y = dParse(b); if (!x || !y || y < x) return 1; let n = 0; const d = new Date(x); while (d <= y) { if (!PMV.biz || !isWk(d)) n++; d.setDate(d.getDate() + 1); } return Math.max(1, n); }
const nextDay = s => { const d = dParse(s); d.setDate(d.getDate() + 1); if (PMV.biz) while (isWk(d)) d.setDate(d.getDate() + 1); return dFmt(d); };
function dueState(t) { if (t.status === 'done' || !t.due) return ''; const td = today(); if (t.due < td) return 'over'; return t.due <= dAdd(td, 7) ? 'soon' : ''; }
function pmNew(o = {}) { return Object.assign({id: 't' + uid(), title: L('新しいタスク', 'New task'), phase: '', imp: 2, urg: 2, owner: '', start: today(), due: dAdd(today(), 14), status: 'todo', prog: 0, dep: '', ms: false, note: '', src: '', created: today(), doneAt: ''}, o); }
function raciIssues(c = C) {
  const P = pmState(c), out = []; if (!P.roles.length) return out;
  P.tasks.forEach(t => { const row = P.raci[t.id] || {}; let a = 0, r = 0; P.roles.forEach(ro => { const v = row[ro.id] || ''; if (v.includes('A')) a++; if (v.includes('R')) r++; });
    if (!a) out.push({t: t.id, m: L('A（説明責任）がいません', 'no A (accountable)')}); if (a > 1) out.push({t: t.id, m: L(`Aが${a}人います（1人にしてください）`, `${a} A's — keep exactly one`)}); if (!r) out.push({t: t.id, m: L('R（実行）がいません', 'no R (responsible)')}); });
  P.roles.forEach(ro => { if (!P.tasks.some(t => (P.raci[t.id] || {})[ro.id])) out.push({ro: ro.id, m: L('担当するタスクがありません', 'not on any task')}); });
  return out;
}
function pmCalc(c = C) {
  const P = pmState(c), T = P.tasks, open = T.filter(t => t.status !== 'done');
  return {n: T.length, open: open.length, over: open.filter(t => dueState(t) === 'over').length, soon: open.filter(t => dueState(t) === 'soon').length, done: T.length - open.length,
    cnt: k => T.filter(t => t.status === k).length, ms: T.filter(t => t.ms && t.status !== 'done' && t.due).sort((a, b) => a.due < b.due ? -1 : 1),
    next30: open.filter(t => t.due && t.due <= dAdd(today(), 30)).sort((a, b) => a.due < b.due ? -1 : 1), raciIss: raciIssues(c)};
}
const pmPhases = () => { const s = []; pmState().tasks.forEach(t => { const p = t.phase || L('（フェーズなし）', '(no phase)'); if (!s.includes(p)) s.push(p); }); return s; };
const lvName = v => L(...(PM_LV.find(x => x[0] === +v) || PM_LV[1]).slice(1));
const stName = v => L(...(PM_ST.find(x => x[0] === v) || PM_ST[0]).slice(1));
const raciOf = t => { const P = pmState(), row = P.raci[t.id] || {}; const pick = l => P.roles.filter(ro => (row[ro.id] || '').includes(l)).map(ro => ro.name); return {A: pick('A'), R: pick('R')}; };

/* ---------- scheduling: push each task after the task it depends on, keeping its length ---------- */
function pmReschedule() {
  const T = pmState().tasks, byId = Object.fromEntries(T.map(t => [t.id, t])); let changed = 0;
  for (let pass = 0; pass < T.length + 1; pass++) {
    let any = false;
    T.forEach(t => { const d = byId[t.dep]; if (!d || !d.due || t.status === 'done') return;
      const len = t.ms ? 1 : spanDays(t.start || t.due, t.due || t.start), ns = nextDay(d.due);
      if (!t.start || t.start < ns) { t.start = ns; t.due = t.ms ? ns : bizAdd(ns, len - 1); changed++; any = true; } });
    if (!any) break;
  }
  return changed;
}
/* ---------- seeds ---------- */
function pmSeedRmap() {
  const P = pmState(); if (P.tasks.some(t => t.src === 'rmap')) { toast(L('30・60・90日のタスクはすでに入っています', 'Roadmap tasks already added')); return; }
  const base = toBiz(C.start || today()), ph = {30: [0, L('〜30日：立て直し', 'Days 1–30: stabilize')], 60: [30, L('31〜60日：根本原因への打ち手', 'Days 31–60: root causes')], 90: [60, L('61〜90日：仕組み化', 'Days 61–90: systemize')]};
  ST.pb.rmap.forEach(r => { const [o, name] = ph[r.ph] || ph[90]; P.tasks.push(pmNew({title: L(r.ja, r.en), phase: name, start: toBiz(dAdd(base, o)), due: dAdd(base, o + 29), imp: r.ph === 90 ? 2 : 3, urg: r.ph === 30 ? 3 : r.ph === 60 ? 2 : 1, src: 'rmap'})); });
  [[29, L('30日レビュー', 'Day-30 review'), 30], [59, L('60日レビュー', 'Day-60 review'), 60], [89, L('90日の効果測定・経営報告', 'Day-90 impact review with leadership'), 90]].forEach(([o, n, p]) => P.tasks.push(pmNew({title: n, phase: ph[p][1], start: dAdd(base, o), due: dAdd(base, o), ms: true, imp: 3, urg: 2, src: 'rmap'})));
  touch(); toast(L(`${ST.pb.rmap.length + 3}件のタスクを追加しました`, `Added ${ST.pb.rmap.length + 3} tasks`));
}
function pmDemo(c) {
  const P = pmState(c), names = PM_ROLES_TPL; P.roles = names.map(n => ({id: 'r' + uid(), name: n})); const R = P.roles.map(r => r.id);
  const ph1 = '〜30日：診断', ph2 = '31〜60日：改善設計と実行', ph3 = '61〜90日：仕組み化と効果測定';
  const SPEC_IND = {
    tsob: [
      ['キックオフ、KPI（来場・成約まで）の合意', ph1, -1, 2, 'done', 100, 3, 3, 'コンサル（Alex）', false, ['A', 'R', 'C', 'C', 'I', 'I', 'I']],
      ['架電データとリスト別の歩留まりの棚卸し', ph1, 0, 8, 'done', 100, 3, 3, 'WFM担当', false, ['I', 'A', '', 'R', '', 'C', '']],
      ['通話の聞き取り（録音50件）と全員と1on1', ph1, 0, 8, 'done', 100, 3, 3, 'コンサル（Alex）', false, ['I', 'AR', 'C', '', 'C', '', 'C']],
      ['診断報告会', ph1, 1, 1, 'done', 100, 3, 3, 'コンサル（Alex）', true, ['A', 'R', 'C', 'C', 'I', 'I', 'I']],
      ['外部リストの入手元と利用目的の確認（法務と）', ph2, 3, 10, 'doing', 70, 3, 3, 'センター長（スポンサー）', false, ['AR', 'C', 'C', '', '', 'C', 'I']],
      ['架電禁止の即日反映と、同じ番号への架電回数の上限', ph2, 3, 12, 'doing', 80, 3, 3, 'IT・システム', false, ['A', 'C', 'C', '', '', 'R', 'C']],
      ['アポの定義をそろえ、来場前の確認連絡を始める', ph2, 3, 15, 'doing', 60, 3, 2, 'SVリーダー', false, ['I', 'C', 'AR', '', 'C', '', 'C']],
      ['夕方に人を厚くするシフトへの組み替え', ph2, 3, 20, 'todo', 0, 2, 2, 'WFM担当', false, ['I', 'C', 'A', 'R', '', '', '']],
      ['60日レビュー', ph2, 4, 1, 'todo', 0, 3, 2, 'コンサル（Alex）', true, ['A', 'R', 'C', 'C', 'C', 'I', 'C']],
      ['断り文句のロールプレイと上位者の通話の共有', ph3, 5, 15, 'todo', 0, 2, 1, '研修担当', false, ['I', 'C', 'C', '', 'AR', '', 'C']],
      ['予測発信（ダイヤラー）の比較と試験導入', ph3, 7, 15, 'todo', 0, 2, 1, 'IT・システム', false, ['A', 'C', 'C', 'C', '', 'R', '']],
      ['90日目の効果測定（来場率・1アポあたりの費用）', ph3, 8, 5, 'todo', 0, 3, 2, 'WFM担当', false, ['I', 'A', 'C', 'R', '', '', '']],
      ['経営報告（QBR）', ph3, 11, 1, 'todo', 0, 3, 2, 'コンサル（Alex）', true, ['A', 'R', 'C', 'I', 'I', 'I', 'I']]],
    temu: [
      ['キックオフ、目標とKPI（電話・メール）の合意', ph1, -1, 2, 'done', 100, 3, 3, 'コンサル（Alex）', false, ['A', 'R', 'C', 'C', 'I', 'I', 'I']],
      ['データの棚卸しと日次ダッシュボード（電話・メール）', ph1, 0, 8, 'done', 100, 3, 3, 'WFM担当', false, ['I', 'A', '', 'R', '', 'C', '']],
      ['通話・メールの聞き取りと全員と1on1', ph1, 0, 8, 'done', 100, 3, 3, 'コンサル（Alex）', false, ['I', 'AR', 'C', '', 'C', '', 'C']],
      ['診断報告会', ph1, 1, 1, 'done', 100, 3, 3, 'コンサル（Alex）', true, ['A', 'R', 'C', 'C', 'I', 'I', 'I']],
      ['返品・返金・補償の条件を1か所にまとめる', ph2, 3, 10, 'doing', 70, 3, 3, '品質管理（QA）', false, ['I', 'C', 'A', '', 'C', '', 'R']],
      ['メールの期限管理とバックログの見える化', ph2, 3, 12, 'doing', 80, 3, 3, 'WFM担当', false, ['I', 'C', 'A', 'R', '', 'C', '']],
      ['メールのテンプレート刷新（結論先頭・手順番号・期日）', ph2, 3, 15, 'doing', 50, 2, 3, 'SVリーダー', false, ['', 'C', 'AR', '', 'C', '', 'C']],
      ['配送の先回り通知の要件定義', ph2, 3, 18, 'todo', 0, 2, 2, 'IT・システム', false, ['A', 'C', 'C', '', '', 'R', '']],
      ['60日レビュー', ph2, 4, 1, 'todo', 0, 3, 2, 'コンサル（Alex）', true, ['A', 'R', 'C', 'C', 'C', 'I', 'C']],
      ['研修の作り直し（電話・メール、ポリシー変更の確認テスト）', ph3, 5, 15, 'todo', 0, 2, 1, '研修担当', false, ['I', 'C', 'C', '', 'AR', '', 'C']],
      ['生成AIによるメール下書きの試験導入', ph3, 7, 15, 'todo', 0, 2, 1, 'IT・システム', false, ['', 'C', 'C', '', '', 'R', 'C']],
      ['90日目の効果測定（期限内返信率・サービスレベル）', ph3, 8, 5, 'todo', 0, 3, 2, 'WFM担当', false, ['I', 'A', 'C', 'R', '', '', '']],
      ['経営報告（QBR）', ph3, 11, 1, 'todo', 0, 3, 2, 'コンサル（Alex）', true, ['A', 'R', 'C', 'I', 'I', 'I', 'I']]]};
  const spec = SPEC_IND[c.industry] || [ // title, phase, dep, len(biz days), status, prog, imp, urg, owner, ms, raci letters per role
    ['キックオフ、目標とKPI定義の合意', ph1, -1, 2, 'done', 100, 3, 3, 'コンサル（Alex）', false, ['A', 'R', 'C', 'C', 'I', 'I', 'I']],
    ['データの棚卸しと日次ダッシュボード', ph1, 0, 8, 'done', 100, 3, 3, 'WFM担当', false, ['I', 'A', '', 'R', '', 'C', '']],
    ['現場観察・通話の聞き取り・全員と1on1', ph1, 0, 8, 'done', 100, 3, 3, 'コンサル（Alex）', false, ['I', 'AR', 'C', '', 'C', '', 'C']],
    ['診断報告会', ph1, 1, 1, 'done', 100, 3, 3, 'コンサル（Alex）', true, ['A', 'R', 'C', 'C', 'I', 'I', 'I']],
    ['ピーク時のシフトの形を見直す', ph2, 3, 20, 'doing', 60, 3, 3, 'WFM担当', false, ['I', 'C', 'A', 'R', '', '', '']],
    ['TQ・BQのコーチングを始める', ph2, 3, 25, 'doing', 40, 3, 2, '研修担当', false, ['', 'C', 'A', '', 'R', '', 'C']],
    ['QA評価シートの見直し（CSATとの関係で絞る）', ph2, 3, 14, 'doing', 50, 2, 3, '品質管理（QA）', false, ['', 'C', 'A', '', 'C', '', 'R']],
    ['状況の先回りSMS通知の要件定義', ph2, 3, 18, 'todo', 0, 2, 2, 'IT・システム', false, ['A', 'C', 'C', '', '', 'R', '']],
    ['60日レビュー', ph2, 4, 1, 'todo', 0, 3, 2, 'コンサル（Alex）', true, ['A', 'R', 'C', 'C', 'C', 'I', 'C']],
    ['研修体系とSME制度の整備', ph3, 5, 15, 'todo', 0, 2, 1, '研修担当', false, ['I', 'C', 'C', '', 'AR', '', 'C']],
    ['AI要約の試験導入（1チーム）', ph3, 7, 15, 'todo', 0, 2, 1, 'IT・システム', false, ['', 'C', 'C', '', '', 'R', 'C']],
    ['90日目の効果測定', ph3, 8, 5, 'todo', 0, 3, 2, 'WFM担当', false, ['I', 'A', 'C', 'R', '', '', '']],
    ['経営報告（QBR）', ph3, 11, 1, 'todo', 0, 3, 2, 'コンサル（Alex）', true, ['A', 'R', 'C', 'I', 'I', 'I', 'I']]
  ];
  const keep = PMV.biz; PMV.biz = true;
  const base = toBiz(c.start || today()), T = [];
  spec.forEach(([title, phase, dep, len, status, prog, imp, urg, owner, ms, rc], i) => {
    const start = dep < 0 ? base : nextDay(T[dep].due), t = pmNew({title, phase, dep: dep < 0 ? '' : T[dep].id, start, due: ms ? start : bizAdd(start, len - 1), status, prog, imp, urg, owner, ms, src: 'demo', doneAt: status === 'done' ? start : ''});
    T.push(t); P.raci[t.id] = Object.fromEntries(rc.map((v, j) => [R[j], v]).filter(x => x[1]));
  });
  PMV.biz = keep; P.tasks = T; c.pmSeeded = true;
}
/* ---------- CSV import: Center Navigator task CSV and RACI Builder CSV ---------- */
function pmImportCSV(buf) {
  const {text} = sfDecode(buf), rows = sfParse(text).filter(r => r.some(c => String(c).trim())); if (rows.length < 2) return toast(L('行が読めませんでした', 'No rows found'));
  const head = rows[0].map(h => String(h).trim()), P = pmState(), col = re => head.findIndex(h => re.test(h));
  if (col(/^(タイトル|title)$/i) >= 0) { // Center Navigator tasks
    const ix = {t: col(/^(タイトル|title)$/i), jd: col(/^jd$/i), how: col(/やり方|^how$/i), prob: col(/関連する課題|related/i), imp: col(/重要度|importance/i), urg: col(/緊急度|urgency/i), own: col(/担当者|owner/i), due: col(/締め切り|due/i), st: col(/ステータス|status/i), note: col(/メモ|notes?/i)};
    const lv = s => /高|high/i.test(s) ? 3 : /低|low/i.test(s) ? 1 : 2, st = s => /完了|done/i.test(s) ? 'done' : /進行|doing|progress/i.test(s) ? 'doing' : /保留|hold/i.test(s) ? 'hold' : 'todo';
    let n = 0; rows.slice(1).forEach(r => { const g = k => ix[k] >= 0 ? String(r[ix[k]] ?? '').trim() : ''; if (!g('t')) return; const due = /^\d{4}-\d{2}-\d{2}$/.test(g('due')) ? g('due') : '';
      P.tasks.push(pmNew({title: g('t'), phase: g('jd') || L('センター課題ナビ', 'Center Navigator'), imp: lv(g('imp')), urg: lv(g('urg')), owner: g('own'), due: due || dAdd(today(), 14), start: due ? dAdd(due, -7) : today(), status: st(g('st')), note: [g('prob'), g('how'), g('note')].filter(Boolean).join(' / ').slice(0, 500), src: 'navi'})); n++; });
    touch(); render(); return toast(L(`センター課題ナビのタスクを${n}件読み込みました`, `Imported ${n} Navigator tasks`));
  }
  if (/^(タスク|task)$/i.test(head[0])) { // RACI Builder
    const roleIds = head.slice(1).map(nm => { let ro = P.roles.find(x => x.name === nm); if (!ro && nm) { ro = {id: 'r' + uid(), name: nm}; P.roles.push(ro); } return ro ? ro.id : null; });
    let phase = '', n = 0;
    rows.slice(1).forEach(r => { const name = String(r[0] || '').trim(), m = /^[【\[](.*)[】\]]$/.exec(name); if (!name) return; if (m && r.slice(1).every(c => !String(c).trim())) { phase = m[1]; return; }
      let t = P.tasks.find(x => x.title === name); if (!t) { t = pmNew({title: name, phase, src: 'raci'}); P.tasks.push(t); n++; }
      const row = P.raci[t.id] = P.raci[t.id] || {};
      r.slice(1).forEach((c, j) => { const id = roleIds[j]; if (!id) return; const v = ['A', 'R', 'C', 'I'].filter(l => String(c).toUpperCase().includes(l)).join(''); if (v) row[id] = v; else delete row[id]; }); });
    touch(); render(); return toast(L(`RACIを読み込みました（新しいタスク${n}件）`, `RACI imported (${n} new tasks)`));
  }
  toast(L('この形式のCSVは読み込めません（センター課題ナビのタスクCSVか、RACI BuilderのCSVを使ってください）', 'Unsupported CSV (use a Navigator task CSV or a RACI Builder CSV)'));
}
const pmCsv = rows => '\uFEFF' + rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
function raciTable() {
  const P = pmState(), out = [[L('タスク', 'Task'), ...P.roles.map(r => r.name)]];
  const line = t => [t.title, ...P.roles.map(ro => ['R', 'A', 'C', 'I'].filter(l => ((P.raci[t.id] || {})[ro.id] || '').includes(l)).join('/'))];
  P.tasks.filter(t => !t.phase).forEach(t => out.push(line(t)));
  [...new Set(P.tasks.map(t => t.phase).filter(Boolean))].forEach(ph => { out.push([L(`【${ph}】`, `[${ph}]`), ...P.roles.map(() => '')]); P.tasks.filter(t => t.phase === ph).forEach(t => out.push(line(t))); });
  return out;
}
/* ---------- views ---------- */
function pmChips() {
  const p = pmCalc(), chip2 = (l, v, cls) => `<div class="kpi" style="padding:10px 12px"><div class="l">${l}</div><div class="v num" style="font-size:22px${cls ? ';color:var(--' + cls + ')' : ''}">${v}</div></div>`;
  return `<div class="kpis">${chip2(L('未完了', 'Open'), p.open)}${chip2(L('未着手', 'To do'), p.cnt('todo'))}${chip2(L('進行中', 'In progress'), p.cnt('doing'))}${chip2(L('保留', 'On hold'), p.cnt('hold'))}${chip2(L('完了', 'Done'), p.done)}${chip2(L('期限切れ', 'Overdue'), p.over, p.over ? 'bad' : '')}${chip2(L('7日以内に締め切り', 'Due in 7 days'), p.soon, p.soon ? 'warn' : '')}${chip2(L('RACIの指摘', 'RACI issues'), p.raciIss.length, p.raciIss.length ? 'warn' : '')}</div>`;
}
function pmList() {
  const P = pmState(), all = P.tasks.map((t, i) => ({t, i}));
  let L0 = all.filter(({t}) => PMV.filter === 'all' || (PMV.filter === 'done' ? t.status === 'done' : t.status !== 'done'));
  if (PMV.owner) L0 = L0.filter(({t}) => t.owner === PMV.owner); if (PMV.phase) L0 = L0.filter(({t}) => (t.phase || '') === PMV.phase);
  const pri = t => -(nz(t.imp) * 10 + nz(t.urg)); L0.sort((a, b) => PMV.sort === 'pri' ? pri(a.t) - pri(b.t) || (a.t.due || '9') .localeCompare(b.t.due || '9') : PMV.sort === 'created' ? 0 : (a.t.due || '9999').localeCompare(b.t.due || '9999'));
  const owners = [...new Set(P.tasks.map(t => t.owner).filter(Boolean))].sort(), phases = [...new Set(P.tasks.map(t => t.phase || '').filter(Boolean))];
  const seg = (k, arr) => `<span class="seg">${arr.map(([v, l]) => `<button class="btn sm${PMV[k] === v ? ' pri' : ''}" data-pmv="${k}:${v}">${l}</button>`).join('')}</span>`;
  const lvO = PM_LV.map(([v, ja, en]) => [v, L(ja, en)]);
  return `<div class="card"><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
      ${seg('filter', [['open', L('未完了', 'Open')], ['all', L('すべて', 'All')], ['done', L('完了', 'Done')]])}
      <select id="pmOwn" aria-label="owner" class="pmf"><option value="">${L('担当：すべて', 'Owner: all')}</option>${owners.map(o => `<option${o === PMV.owner ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
      <select id="pmPh" aria-label="phase" class="pmf"><option value="">${L('フェーズ：すべて', 'Phase: all')}</option>${phases.map(o => `<option${o === PMV.phase ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
      <select id="pmSort" aria-label="sort" class="pmf">${[['due', L('締め切りが近い順', 'Due date')], ['pri', L('優先度が高い順', 'Priority')], ['created', L('追加した順', 'Added')]].map(([v, l]) => `<option value="${v}"${PMV.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    <datalist id="pmOwners">${[...new Set([...P.roles.map(r => r.name), ...owners])].map(o => `<option value="${esc(o)}">`).join('')}</datalist><datalist id="pmPhases">${phases.map(o => `<option value="${esc(o)}">`).join('')}</datalist>
    <div class="scroll" style="margin-top:10px"><table class="pmt"><thead><tr><th>✓</th><th style="min-width:230px">${L('タスク', 'Task')}</th><th style="min-width:150px">${L('フェーズ', 'Phase')}</th><th>${L('重要度', 'Imp.')}</th><th>${L('緊急度', 'Urg.')}</th><th style="min-width:130px">${L('担当', 'Owner')}</th><th>${L('開始', 'Start')}</th><th>${L('締め切り', 'Due')}</th><th>${L('状態', 'Status')}</th><th>${L('進捗%', 'Prog.%')}</th><th title="${L('マイルストーン', 'Milestone')}">◆</th><th>A / R</th><th></th><th></th></tr></thead>
    <tbody>${L0.map(({t, i}) => { const ds = dueState(t), rc = raciOf(t); return `<tr id="pmr_${i}"><td><input type="checkbox" data-pmdone="${i}"${t.status === 'done' ? ' checked' : ''} aria-label="${L('完了', 'done')}"></td>
      <td>${cin('pm.tasks.' + i + '.title')}</td><td><input type="text" data-k="pm.tasks.${i}.phase" value="${esc(t.phase || '')}" list="pmPhases" aria-label="phase"></td>
      <td>${cin('pm.tasks.' + i + '.imp', {t: 'sel', opts: lvO})}</td><td>${cin('pm.tasks.' + i + '.urg', {t: 'sel', opts: lvO})}</td>
      <td><input type="text" data-k="pm.tasks.${i}.owner" value="${esc(t.owner || '')}" list="pmOwners" aria-label="owner"></td>
      <td>${cin('pm.tasks.' + i + '.start', {t: 'date'})}</td><td class="${ds === 'over' ? 'od' : ds === 'soon' ? 'soon' : ''}" title="${ds === 'over' ? L('期限切れ', 'Overdue') : ds === 'soon' ? L('7日以内', 'Due within 7 days') : ''}">${cin('pm.tasks.' + i + '.due', {t: 'date'})}</td>
      <td>${cin('pm.tasks.' + i + '.status', {t: 'sel', opts: optL(PM_ST)})}</td><td>${cin('pm.tasks.' + i + '.prog', {t: 'num', w: '52px'})}</td><td>${cin('pm.tasks.' + i + '.ms', {t: 'chk', lab: L('マイルストーン', 'milestone')})}</td>
      <td class="note" style="white-space:nowrap">${esc(rc.A.join('、') || '–')} / ${esc(rc.R.join('、') || '–')}</td><td><button class="btn sm" data-pmd="${i}">${L('詳細', 'Detail')}</button></td><td><button class="btn sm ghost" data-pmdel="${i}" aria-label="delete">×</button></td></tr>`; }).join('') || `<tr><td colspan="14" class="note">${P.tasks.length ? L('この条件に合うタスクはありません。', 'No tasks match.') : L('まだタスクがありません。「30・60・90日の型から作る」か「＋ タスク」で始めます。', 'No tasks yet. Start from the 30/60/90 template or add one.')}</td></tr>`}</tbody></table></div></div>`;
}
function pmMatrix() {
  const T = pmState().tasks.map((t, i) => ({t, i})).filter(({t}) => t.status !== 'done');
  const q = (imp, urg) => T.filter(({t}) => (nz(t.imp) >= 3) === imp && ((nz(t.urg) >= 3) || dueState(t) === 'over') === urg);
  const box = (title, sub, arr, cls) => `<div class="card" style="margin:0;border-top:3px solid var(--${cls})"><h3 style="margin-bottom:2px">${title}</h3><p class="note" style="margin-top:0">${sub}</p>${arr.map(({t, i}) => `<button class="btn sm ghost" data-pmd="${i}" style="display:flex;width:100%;justify-content:space-between;align-items:center;white-space:normal;height:auto;min-height:34px;padding:6px 10px;text-align:left;margin-bottom:4px"><span>${esc(t.title)}</span><span class="note ${dueState(t) === 'over' ? 'od' : ''}" style="white-space:nowrap;margin-left:8px">${esc(t.owner || '')} ${esc((t.due || '').slice(5))}</span></button>`).join('') || `<p class="note">${L('なし', 'None')}</p>`}</div>`;
  return `<div class="g2">${box(L('重要・緊急', 'Important & urgent'), L('すぐやる（期限切れも含む）', 'Do now (incl. overdue)'), q(true, true), 'bad')}${box(L('重要・緊急でない', 'Important, not urgent'), L('日程を決めて計画的に', 'Schedule it'), q(true, false), 'acc')}${box(L('緊急・重要でない', 'Urgent, not important'), L('任せる・短く済ませる', 'Delegate or keep short'), q(false, true), 'warn')}${box(L('どちらでもない', 'Neither'), L('後回し・やめる候補', 'Later or drop'), q(false, false), 'line')}</div>
    <p class="note">${L('重要度・緊急度が「高」のものを重要・緊急として分けています。期限切れは緊急に入ります。', '“High” importance/urgency = important/urgent. Overdue counts as urgent.')}</p>`;
}
function pmGantt() {
  const T = pmState().tasks.map((t, i) => ({t, i})).filter(({t}) => dParse(t.start) || dParse(t.due));
  if (!T.length) return `<div class="card"><p class="note">${L('開始日か締め切りのあるタスクがありません。', 'No tasks with dates yet.')}</p></div>`;
  const s0 = t => t.start && dParse(t.start) ? t.start : t.due, e0 = t => t.due && dParse(t.due) ? t.due : t.start;
  let mn = T.map(({t}) => s0(t)).sort()[0], mx = T.map(({t}) => e0(t)).sort().slice(-1)[0]; if (today() < mn) mn = today(); if (today() > mx) mx = today();
  mn = dAdd(mn, -3); mx = dAdd(mx, 5);
  const days = Math.round((dParse(mx) - dParse(mn)) / 864e5) + 1, px = days <= 50 ? 24 : days <= 120 ? 12 : 6, W = days * px, RH = 34, LW = 250;
  const idx = s => Math.round((dParse(s) - dParse(mn)) / 864e5), x = s => idx(s) * px;
  const rows = []; pmPhases().forEach(ph => { const arr = T.filter(({t}) => (t.phase || L('（フェーズなし）', '(no phase)')) === ph); if (arr.length) { rows.push({ph}); arr.sort((a, b) => s0(a.t).localeCompare(s0(b.t))).forEach(r => rows.push(r)); } });
  const H = rows.length * RH, pos = {};
  let head = '', bg = '', bars = '', lab = '';
  for (let k = 0; k < days; k++) { const d = dParse(dAdd(mn, k)); if (isWk(d)) bg += `<div style="position:absolute;left:${k * px}px;top:0;width:${px}px;height:${H}px;background:rgba(255,255,255,.03)"></div>`;
    if (d.getDate() === 1 || k === 0) head += `<div style="position:absolute;left:${k * px}px;top:0;font-size:12px;color:var(--acc2);white-space:nowrap">${d.getFullYear()}/${d.getMonth() + 1}</div>`;
    if (px >= 12 ? true : d.getDay() === 1) head += `<div style="position:absolute;left:${k * px}px;top:18px;width:${px >= 12 ? px : 7 * px}px;font-size:10px;color:${isWk(d) ? 'var(--mute)' : 'var(--ink)'};text-align:${px >= 12 ? 'center' : 'left'}">${px >= 24 || d.getDay() === 1 ? d.getDate() : ''}</div>`; }
  rows.forEach((r, k) => { const y = k * RH;
    if (r.ph) { lab += `<div style="height:${RH}px;display:flex;align-items:flex-end;padding:0 8px 6px;font-weight:700;color:var(--acc2);font-size:13px;border-bottom:1px solid var(--line)" title="${esc(r.ph)}"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.ph)}</span></div>`; return; }
    const t = r.t, s = s0(t), e = e0(t), ds = dueState(t), col = t.status === 'done' ? '#2f8f68' : t.status === 'doing' ? '#2f78c4' : t.status === 'hold' ? '#9a7a2a' : '#4b5668';
    lab += `<div style="height:${RH}px;display:flex;align-items:center;gap:6px;padding:0 8px;border-bottom:1px solid rgba(255,255,255,.04);font-size:13px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(t.title)}">${t.ms ? '◆ ' : ''}${esc(t.title)}</span><span class="note gO" style="margin-left:auto;white-space:nowrap">${esc(t.owner || '')}</span></div>`;
    if (t.ms) { const cx = x(e) + px / 2; pos[t.id] = {l: cx - 8, r: cx + 8, y: y + RH / 2}; bars += `<button data-pmd="${r.i}" title="${esc(t.title)} ${esc(e)}" style="position:absolute;left:${cx - 9}px;top:${y + RH / 2 - 9}px;width:18px;height:18px;transform:rotate(45deg);background:${t.status === 'done' ? '#2f8f68' : '#f5b83d'};border:2px solid ${ds === 'over' ? 'var(--bad)' : '#0b0f15'};padding:0;cursor:pointer"></button>`; return; }
    const l = x(s), w = Math.max(px, (idx(e) - idx(s) + 1) * px); pos[t.id] = {l, r: l + w, y: y + RH / 2};
    bars += `<button data-pmd="${r.i}" title="${esc(t.title)}：${esc(s)} → ${esc(e)}" style="position:absolute;left:${l}px;top:${y + 7}px;width:${w}px;height:${RH - 14}px;border-radius:5px;background:${col};border:${ds === 'over' ? '2px solid var(--bad)' : '1px solid rgba(255,255,255,.12)'};padding:0;cursor:pointer;overflow:hidden;text-align:left">
      <span style="position:absolute;left:0;top:0;bottom:0;width:${Math.min(100, nz(t.prog))}%;background:rgba(255,255,255,.18)"></span><span style="position:relative;font-size:11px;color:#fff;padding-left:6px;white-space:nowrap">${w >= 60 ? esc(String(nz(t.prog)) + '%') : ''}</span></button>`; });
  let svg = ''; T.forEach(({t}) => { const a = pos[t.dep], b = pos[t.id]; if (!a || !b) return; const mx2 = Math.max(a.r + 6, b.l - 8); svg += `<path d="M${a.r} ${a.y} H${mx2} V${b.y} H${b.l - 2}" fill="none" stroke="#8fa3bd" stroke-width="1.4" marker-end="url(#pmArr)"/>`; });
  const tx = x(today()) + px / 2;
  return `<div class="card"><div style="display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden">
    <div class="gL" style="flex:none;border-right:1px solid var(--line);background:var(--pan)"><div style="height:38px;border-bottom:1px solid var(--line)"></div>${lab}</div>
    <div class="scroll" style="flex:1;overflow-x:auto"><div style="position:relative;width:${W}px"><div style="position:relative;height:38px;border-bottom:1px solid var(--line)">${head}</div>
      <div style="position:relative;height:${H}px">${bg}<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0;pointer-events:none"><defs><marker id="pmArr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#8fa3bd"/></marker></defs>${svg}</svg>
      <div style="position:absolute;left:${tx}px;top:0;width:2px;height:${H}px;background:var(--acc)"></div>${bars}</div></div></div></div>
    <p class="note" style="margin-top:8px">${L('青の縦線が今日。バーの色：灰＝未着手、青＝進行中、黄土＝保留、緑＝完了。赤い枠は期限切れ。◆はマイルストーン、矢印は「このタスクのあと」の関係です。バーを押すと日程と依存関係を直せます。', 'Blue line = today. Grey = to do, blue = in progress, ochre = on hold, green = done; red border = overdue. ◆ = milestone; arrows = dependencies. Click a bar to edit dates and dependency.')}</p></div>`;
}
function pmRaci() {
  const P = pmState(), iss = raciIssues(), load = P.roles.map(ro => { const c = {R: 0, A: 0, C: 0, I: 0}; P.tasks.forEach(t => { const v = (P.raci[t.id] || {})[ro.id] || ''; ['R', 'A', 'C', 'I'].forEach(l => { if (v.includes(l)) c[l]++; }); }); return {ro, c}; });
  const cell = (t, ro) => { const v = (P.raci[t.id] || {})[ro.id] || ''; return `<td style="text-align:center"><button class="btn sm ghost rc" data-rc="${t.id}|${ro.id}" style="min-width:52px" aria-label="${esc(t.title)} / ${esc(ro.name)}">${v ? [...v].map(l => `<b class="rl rl-${l}">${l}</b>`).join('') : '<span class="note">·</span>'}</button></td>`; };
  const bad = new Set(iss.filter(x => x.t).map(x => x.t));
  return `<div class="card"><div class="hdr"><h3 style="margin:0">RACI</h3><span class="sp"></span><button class="btn sm" id="rcAddRole">＋ ${L('役割', 'Role')}</button>${P.roles.length ? '' : `<button class="btn sm" id="rcTpl">${L('役割の例を入れる', 'Add example roles')}</button>`}</div>
      <p class="note">${L('セルを押すたびに、空 → R → A → A/R → C → I と切り替わります。1つのタスクにAは必ず1人、Rは1人以上。', 'Click a cell to cycle: blank → R → A → A/R → C → I. Exactly one A and at least one R per task.')}</p>
      ${P.roles.length && P.tasks.length ? `<div class="scroll"><table class="rct" style="min-width:${260 + P.roles.length * 118}px"><thead><tr><th style="min-width:240px">${L('タスク', 'Task')}</th>${P.roles.map((ro, j) => `<th style="min-width:110px">${cin('pm.roles.' + j + '.name', {w: '100px', lab: 'role'})}<button class="btn sm ghost" data-rcdel="${j}" aria-label="delete role" style="min-height:24px;padding:0 6px">×</button></th>`).join('')}</tr></thead>
        <tbody>${pmPhases().map(ph => `<tr><th colspan="${P.roles.length + 1}" style="color:var(--acc2);padding-top:12px">${esc(ph)}</th></tr>` + P.tasks.filter(t => (t.phase || L('（フェーズなし）', '(no phase)')) === ph).map(t => `<tr><td>${bad.has(t.id) ? '<span class="chip warn" style="margin-right:4px">!</span>' : ''}${esc(t.title)}</td>${P.roles.map(ro => cell(t, ro)).join('')}</tr>`).join('')).join('')}</tbody></table></div>`
        : `<p class="note">${P.tasks.length ? L('役割を追加すると、ここで割り当てられます。', 'Add roles to start assigning.') : L('先にタスクを作ってください。', 'Create tasks first.')}</p>`}</div>
    <div class="g2"><div class="card"><h3>${L('チェック', 'Checks')}</h3>${iss.length ? `<ul class="cl">${iss.slice(0, 30).map(x => `<li><span class="chip warn">!</span>${esc(x.t ? (P.tasks.find(t => t.id === x.t)?.title || '') : (P.roles.find(r => r.id === x.ro)?.name || ''))}：${esc(x.m)}</li>`).join('')}</ul>` : `<p class="note">${P.roles.length ? L('問題はありません。', 'All good.') : '–'}</p>`}</div>
      <div class="card"><h3>${L('役割ごとの負荷', 'Load by role')}</h3>${load.length ? `<table><thead><tr><th>${L('役割', 'Role')}</th><th class="r">R</th><th class="r">A</th><th class="r">C</th><th class="r">I</th></tr></thead><tbody>${load.map(({ro, c}) => `<tr><td>${esc(ro.name)}</td><td class="r num">${c.R}</td><td class="r num">${c.A}</td><td class="r num">${c.C}</td><td class="r num">${c.I}</td></tr>`).join('')}</tbody></table>` : '–'}
        <div class="row" style="margin-top:10px;gap:6px;flex-wrap:wrap"><button class="btn sm" id="rcOwner">${L('Rの役割を担当に入れる（担当が空のタスク）', 'Fill empty owners from R')}</button><button class="btn sm" id="rcCsv">${L('CSVで保存（RACI Builder形式）', 'Save CSV (RACI Builder format)')}</button><button class="btn sm" id="rcMd">${L('Markdownをコピー', 'Copy Markdown')}</button></div></div></div>`;
}
function pmDetail(i) {
  const P = pmState(), t = P.tasks[i]; if (!t) return;
  const deps = [['', L('（なし）', '(none)')], ...P.tasks.filter(x => x.id !== t.id).map(x => [x.id, x.title.slice(0, 40)])];
  dlg(L('タスクの詳細', 'Task detail'), `<div class="fg" style="grid-template-columns:1fr">${fld('pm.tasks.' + i + '.title', L('タスク', 'Task'))}</div>
    <div class="fg">${fld('pm.tasks.' + i + '.owner', L('担当（役割名）', 'Owner (role)'))}${fld('pm.tasks.' + i + '.status', L('状態', 'Status'), {t: 'sel', opts: optL(PM_ST)})}${fld('pm.tasks.' + i + '.phase', L('フェーズ', 'Phase'))}${fld('pm.tasks.' + i + '.ms', L('マイルストーン', 'Milestone'), {t: 'chk'})}</div>
    <div class="fg">${fld('pm.tasks.' + i + '.start', L('開始', 'Start'), {t: 'date'})}${fld('pm.tasks.' + i + '.due', L('締め切り', 'Due'), {t: 'date'})}${fld('pm.tasks.' + i + '.dep', L('このタスクのあとに始める', 'Starts after'), {t: 'sel', opts: deps})}${fld('pm.tasks.' + i + '.prog', L('進捗', 'Progress'), {t: 'num', unit: '%'})}</div>
    <div class="fg" style="grid-template-columns:1fr">${fld('pm.tasks.' + i + '.note', L('メモ（やり方・関連する課題）', 'Notes'), {t: 'area', rows: 3})}</div>
    <p class="note">${L('日数：', 'Length: ')}${spanDays(t.start, t.due)}${PMV.biz ? L('営業日', ' business days') : L('日', ' days')}</p>`, [{t: L('閉じる', 'Close'), cls: 'pri', fn: () => render()}]);
}
reg({
  id: 'tasks', ja: 'タスク・スケジュール', en: 'Tasks & schedule',
  badge: () => pmCalc().over,
  view() {
    pmState();
    const tab = (k, l) => `<button class="tab${PMV.tab === k ? ' on' : ''}" data-pmt="${k}">${l}</button>`;
    const body = PMV.tab === 'matrix' ? pmMatrix() : PMV.tab === 'gantt' ? pmGantt() : PMV.tab === 'raci' ? pmRaci() : pmList();
    return `<div class="hdr"><h2>${L('タスク・スケジュール・RACI', 'Tasks, schedule & RACI')}</h2><span class="sp"></span>
      <button class="btn pri" id="pmAdd">＋ ${L('タスク', 'Task')}</button><button class="btn" id="pmSeed">${L('30・60・90日の型から作る', 'From 30/60/90 template')}</button>
      <label class="btn" style="display:inline-flex;align-items:center;cursor:pointer">${L('CSVを読み込む', 'Import CSV')}<input type="file" id="pmFile" accept=".csv,text/csv" hidden></label><button class="btn ghost" id="pmCsv">${L('タスクをCSVで保存', 'Save tasks CSV')}</button></div>
    <p class="lead">${L('この案件のタスクを、重要度・緊急度・担当・締め切りで管理し、スケジュール（ガント）とRACIまで一つにまとめます。CSVの読み込みは、センター課題ナビの「タスクのCSV」と、RACI Builderの「CSV」に対応しています。', 'Manage this case’s tasks by importance, urgency, owner and due date, with a Gantt schedule and RACI in one place. CSV import accepts Center Navigator task CSVs and RACI Builder CSVs.')}<br><span class="note">${L('担当は役割名（例：SVリーダー、WFM担当）で書いてください。AIには、RACIの役割名以外の担当名を送りません。', 'Write owners as roles (e.g. SV lead, WFM). Owner names that are not RACI roles are not sent to the AI.')}</span></p>
    <div class="card" id="pmChips">${pmChips()}</div>
    <div class="tabs" style="margin-bottom:12px">${tab('list', L('リスト', 'List'))}${tab('matrix', L('重要度×緊急度', 'Priority matrix'))}${tab('gantt', L('スケジュール', 'Schedule'))}${tab('raci', 'RACI')}
</div>
      ${PMV.tab === 'gantt' ? `<div class="row" style="gap:10px;flex-wrap:wrap;align-items:center;margin:-4px 0 12px"><button class="btn sm" id="pmResch">${L('依存関係から日程を引き直す', 'Reschedule from dependencies')}</button><label class="note" style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" id="pmBiz"${PMV.biz ? ' checked' : ''} style="width:18px;height:18px">${L('土日を除いて数える', 'Skip weekends')}</label></div>` : ''}
    <div id="pmBody">${body}</div>
    <div class="card"><div class="row"><button class="btn ai" id="pmAI">✦ ${L('今週の優先順位と遅れの対策', 'This week’s priorities & recovery')}</button><button class="btn ai" id="pmAI2">✦ ${L('タスクを洗い出す', 'Break down into tasks')}</button></div><div id="pmAIBox" class="aiBox" hidden></div></div>`;
  },
  after() {
    const P = pmState();
    document.querySelectorAll('[data-pmt]').forEach(b => b.onclick = () => { PMV.tab = b.dataset.pmt; render(); });
    document.querySelectorAll('[data-pmv]').forEach(b => b.onclick = () => { const [k, v] = b.dataset.pmv.split(':'); PMV[k] = v; render(); });
    $('pmOwn') && ($('pmOwn').onchange = e => { PMV.owner = e.target.value; render(); });
    $('pmPh') && ($('pmPh').onchange = e => { PMV.phase = e.target.value; render(); });
    $('pmSort') && ($('pmSort').onchange = e => { PMV.sort = e.target.value; render(); });
    $('pmAdd').onclick = () => { P.tasks.push(pmNew({phase: PMV.phase || ''})); touch(); PMV.filter = 'open'; render(); const r = document.getElementById('pmr_' + (P.tasks.length - 1)); r?.scrollIntoView({block: 'center'}); r?.querySelector('input[type=text]')?.select(); };
    $('pmSeed').onclick = () => { pmSeedRmap(); render(); };
    $('pmFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { pmImportCSV(await f.arrayBuffer()); } catch (x) { toast(L('このファイルは読めませんでした', 'Could not read this file')); } };
    $('pmCsv').onclick = () => saveFile(`${safeName(C.name)}_tasks_${stamp()}.csv`, pmCsv([[L('フェーズ', 'Phase'), L('タスク', 'Task'), L('重要度', 'Importance'), L('緊急度', 'Urgency'), L('担当', 'Owner'), L('開始', 'Start'), L('締め切り', 'Due'), L('状態', 'Status'), L('進捗%', 'Progress %'), L('マイルストーン', 'Milestone'), 'A', 'R', L('メモ', 'Notes')], ...P.tasks.map(t => { const rc = raciOf(t); return [t.phase, t.title, lvName(t.imp), lvName(t.urg), t.owner, t.start, t.due, stName(t.status), nz(t.prog), t.ms ? '◆' : '', rc.A.join('/'), rc.R.join('/'), t.note]; })]), 'text/csv');
    document.querySelectorAll('[data-pmdone]').forEach(c => c.onchange = () => { const t = P.tasks[+c.dataset.pmdone]; t.status = c.checked ? 'done' : 'todo'; t.doneAt = c.checked ? today() : ''; if (c.checked) t.prog = 100; touch(); render(); });
    document.querySelectorAll('[data-pmd]').forEach(b => b.onclick = () => pmDetail(+b.dataset.pmd));
    document.querySelectorAll('[data-pmdel]').forEach(b => b.onclick = () => { const t = P.tasks[+b.dataset.pmdel]; P.tasks.forEach(x => { if (x.dep === t.id) x.dep = ''; }); delete P.raci[t.id]; P.tasks.splice(+b.dataset.pmdel, 1); touch(); render(); });
    if ($('pmResch')) $('pmResch').onclick = () => { const n = pmReschedule(); touch(); render(); toast(n ? L(`${n}件の日程を動かしました`, `Moved ${n} task(s)`) : L('動かす必要のあるタスクはありません', 'Nothing to move')); };
    if ($('pmBiz')) $('pmBiz').onchange = e => { PMV.biz = e.target.checked; };
    document.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => { const [tid, rid] = b.dataset.rc.split('|'), row = P.raci[tid] = P.raci[tid] || {}, cur = row[rid] || '', k = RACI_CYCLE.indexOf(cur), nx = RACI_CYCLE[(k < 0 ? 0 : k + 1) % RACI_CYCLE.length]; if (nx) row[rid] = nx; else delete row[rid]; touch(); const y = window.scrollY; render(); window.scrollTo(0, y); });
    document.querySelectorAll('[data-rcdel]').forEach(b => b.onclick = () => { const ro = P.roles[+b.dataset.rcdel]; Object.values(P.raci).forEach(r => delete r[ro.id]); P.roles.splice(+b.dataset.rcdel, 1); touch(); render(); });
    if ($('rcAddRole')) $('rcAddRole').onclick = () => { P.roles.push({id: 'r' + uid(), name: L('新しい役割', 'New role')}); touch(); render(); };
    if ($('rcTpl')) $('rcTpl').onclick = () => { PM_ROLES_TPL.forEach(n => P.roles.push({id: 'r' + uid(), name: n})); touch(); render(); };
    if ($('rcOwner')) $('rcOwner').onclick = () => { let n = 0; P.tasks.forEach(t => { if (!t.owner) { const r = raciOf(t).R; if (r.length) { t.owner = r[0]; n++; } } }); touch(); render(); toast(L(`${n}件の担当を入れました`, `Filled ${n} owner(s)`)); };
    if ($('rcCsv')) $('rcCsv').onclick = () => saveFile(`${safeName(C.name)}_raci_${stamp()}.csv`, pmCsv(raciTable()), 'text/csv');
    if ($('rcMd')) $('rcMd').onclick = () => { const d = raciTable(), c2 = v => String(v).replace(/\|/g, '\\|') || ' '; const md = ['## RACI — ' + C.name, '', '| ' + d[0].map(c2).join(' | ') + ' |', '| ' + d[0].map((_, i) => i ? ':---:' : '---').join(' | ') + ' |', ...d.slice(1).map(r => '| ' + r.map(c2).join(' | ') + ' |'), '', 'R = Responsible / A = Accountable / C = Consulted / I = Informed'].join('\n'); navigator.clipboard?.writeText(md).then(() => toast(L('コピーしました', 'Copied')), () => toast(L('コピーできませんでした', 'Copy failed'))); };
    $('pmAI').onclick = () => aiInline('pmAIBox', '案件のタスク一覧（期限切れ、7日以内の締め切り、重要度・緊急度、依存関係、RACIの指摘）から、今週の優先順位を5つと、遅れているタスクの立て直し策（誰が・何を・いつまでに）を書いてください。マイルストーンへの影響も書いてください。');
    $('pmAI2').onclick = () => dlg(L('タスクを洗い出す', 'Break down into tasks'), `<label class="fld"><span>${L('やりたいこと（例：QA評価シートを作り直す）', 'Goal (e.g. rebuild the QA scorecard)')}</span><input type="text" id="pmGoal"></label>`, [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('洗い出す', 'Break down'), cls: 'ai', fn: () => { const g = $('pmGoal').value.trim(); closeDlg(); if (g) aiInline('pmAIBox', `「${g}」を実行するためのタスクを、5〜10個に分けてください。各タスクに、順番（どのタスクのあとか）、目安の日数、R（実行）とA（説明責任）になる役割、完了の基準を付けてください。役割はこの案件のRACIの役割名を使ってください。`); }}]);
  },
  upd(p) {
    const m = /^pm\.tasks\.(\d+)\.(\w+)/.exec(p);
    if (m) { const t = pmState().tasks[+m[1]]; if (m[2] === 'status' && t) { t.doneAt = t.status === 'done' ? today() : ''; if (t.status === 'done') t.prog = 100; touch(); }
      if (m[2] === 'dep' && t) touch(); }
    if ($('pmChips')) $('pmChips').innerHTML = pmChips(); renderNav();
  },
  ai: () => [{ja: '今週の優先順位', en: 'This week’s priorities', p: 'タスク一覧から、今週の優先順位を5つと、遅れているタスクの立て直し策を書いてください。'}]
});
function pmCtx(c = C) {
  const P = pmState(c), p = pmCalc(c); if (!P.tasks.length) return '';
  const roleSet = new Set([...P.roles.map(r => r.name), ...PM_ROLES_TPL]), own = o => !o ? '-' : roleSet.has(o) || /alex|コンサル/i.test(o) ? o : '（担当者）';
  return `# タスク・スケジュール（${p.n}件、未完了${p.open}、期限切れ${p.over}、7日以内${p.soon}）\n` + P.tasks.filter(t => t.status !== 'done').slice(0, 40).map(t => { const rc = raciOf(t), d = P.tasks.find(x => x.id === t.dep); return `- [${t.phase || '-'}] ${t.title} / 重要度${lvName(t.imp)}・緊急度${lvName(t.urg)} / 担当${own(t.owner)} / ${t.start || '?'}〜${t.due || '?'}${dueState(t) === 'over' ? '（期限切れ）' : ''} / ${stName(t.status)} ${nz(t.prog)}%${t.ms ? ' / マイルストーン' : ''}${d ? ' / 前提: ' + d.title : ''} / A: ${rc.A.join('、') || 'なし'} R: ${rc.R.join('、') || 'なし'}`; }).join('\n') + (p.raciIss.length ? `\nRACIの指摘: ${p.raciIss.length}件` : '');
}
function pmRepHTML() {
  const p = pmCalc(); if (!p.n) return '';
  const ms = pmState().tasks.filter(t => t.ms).sort((a, b) => (a.due || '').localeCompare(b.due || ''));
  return `${ms.length ? `<h3>${L('マイルストーン', 'Milestones')}</h3><table><thead><tr><th>${L('日付', 'Date')}</th><th>${L('マイルストーン', 'Milestone')}</th><th>${L('状態', 'Status')}</th></tr></thead><tbody>${ms.map(t => `<tr><td style="white-space:nowrap">${esc(t.due || '')}</td><td>${esc(t.title)}</td><td style="white-space:nowrap">${esc(stName(t.status))}</td></tr>`).join('')}</tbody></table>` : ''}
    ${p.next30.length ? `<h3>${L('今後30日のタスク', 'Next 30 days')}</h3><table><thead><tr><th>${L('締め切り', 'Due')}</th><th>${L('タスク', 'Task')}</th><th>${L('担当', 'Owner')}</th><th>${L('状態', 'Status')}</th></tr></thead><tbody>${p.next30.slice(0, 12).map(t => `<tr><td class="${dueState(t) === 'over' ? 'od' : ''}" style="white-space:nowrap">${esc(t.due)}</td><td>${esc(t.title)}</td><td>${esc(t.owner || '')}</td><td style="white-space:nowrap">${esc(stName(t.status))}</td></tr>`).join('')}</tbody></table>` : ''}`;
}
