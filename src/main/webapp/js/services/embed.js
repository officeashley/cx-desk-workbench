'use strict';
/* Live embeds of the four tools + data exchange (input → tool, emit → suite) */
const TOOLS = {
  wb: {view: 'diagnose', slug: 'd853c73b-6276-4f18-ae95-fd4835f65062', url: '/tools/workbench/', ja: 'CX診断ワークベンチ', en: 'CX Diagnostic Workbench',
    rja: '受注前の現地診断、成熟度の評価、ビジネスケース（3年の投資対効果）、提案書の作成まで。', ren: 'Pre-sale on-site diagnosis, maturity scoring, 3-year business case and proposal.'},
  navi: {view: 'design', slug: '5615074c-64c4-4f17-b356-295b8878ae4b', url: '/tools/navi/', ja: 'センター課題ナビ VER2', en: 'Center Issue Navigator v2',
    rja: '受注後の課題の特定、データ分析（相関・ドライバー・層別・上位25%）、打ち手の設計、タスクとリスクの管理。', ren: 'Post-sale issue finding, data analysis, initiative design, tasks and risks.'},
  wfm: {view: 'staffing', slug: '3d4b21be-7821-4b36-af33-b1aeb02c7837', url: '/tools/wfm/', ja: 'WFMプランナー', en: 'WFM Planner',
    rja: '需要予測、アーランCでの要員計算、シフト作成、人件費の試算。', ren: 'Forecasting, Erlang C staffing, scheduling and labor cost.'},
  trn: {view: 'training', slug: '94311af2-262c-4040-858d-d5b96dfd4166', url: '/tools/trainer/', ja: 'エージェントトレーニング', en: 'Agent Training',
    rja: '新人オペレーターの研修（章ごとの教材、AIロールプレイ、修了テスト）と、トレーナーによる修了グリッドの評価。', ren: 'New-hire training with AI role-play and graduation-grid evaluation.'},
  scr: {view: 'scripts', slug: '45547536-9ba6-462e-b705-88fe981cf932', url: '/tools/scripts/', ja: 'トークスクリプト', en: 'Talk Scripts',
    rja: '応対の流れをツリーで設計し、オペレーター画面で分岐をたどりながら使う。AIで下書き、言い回しの改善、コンプライアンス点検。', ren: 'Design call flows as a branching tree, run them step by step, with AI drafting and compliance checks.'}
};
let EMBED = undefined; const EH = {}, EHP = {}; /* EHP: last payload sent to each tool */
async function getEmbed() { if (EMBED !== undefined) return EMBED; try { EMBED = (await window.claude?.use?.('embed')) || null; } catch (e) { EMBED = null; } return EMBED; }
/* VOC for the Training and Talk script tools: masked aggregates and the saved drafts only */
function embedVoc() {
  const v = C.voc; if (!v || !v.n || typeof VOC_TK === 'undefined') return null;
  const cut = s => String(s || '').slice(0, 3000), lab = k => VOC_TK[k]?.ja || k;
  return {n: v.n, from: v.from, to: v.to, cls: v.CL,
    reasons: v.R.slice(0, 8).map(r => { const p = Object.entries(r.th).filter(([k]) => k !== 'none').sort((a, b) => b[1] - a[1])[0];
      return {n: r.n, cnt: r.cnt, share: Math.round(r.cnt / v.n * 1000) / 10, prevent: Math.round(r.cls.prevent / r.cnt * 100), self: Math.round(r.cls.self / r.cnt * 100), pain: p ? lab(p[0]) : '', q: (v.Q[r.n] || []).slice(0, 3)}; }),
    themes: v.T.filter(t => t.k !== 'none').slice(0, 6).map(t => ({k: t.k, ja: lab(t.k), cnt: t.cnt, ex: (v.EX[t.k] || []).slice(0, 2)})),
    out: {faq: cut(v.out?.faq), script: cut(v.out?.script), train: cut(v.out?.train)}};
}
/* outbound plan for the WFM planner and the other tools: dials, rates and lists (starting guides unless the case has actuals) */
function embedOb() {
  const k = x => { const v = num(C.kpi.cur[x]); return isFinite(v) ? v : num(C.kpi.tgt[x]); }, r = typeof obCalc === 'function' ? obCalc() : null;
  return {dialsMonth: nz(C.vol.month), dph: k('dph'), rpc: isFinite(k('rpc')) ? k('rpc') : r?.rpcR, conv: isFinite(k('conv')) ? k('conv') : r?.convR, show: isFinite(k('show')) ? k('show') : r?.showR, aht: k('aht'), hours: C.hours,
    apptMonth: r ? Math.round(r.appt) : null, close: num(C.ob?.close) || k('close'), deal: num(C.ob?.deal), stay: num(C.ob?.stay), other: num(C.ob?.other), agents: num(C.vol.agents), fte: num(C.vol.fte), cmpl: k('cmpl'),
    tgt: {rpc: num(C.kpi.tgt.rpc), conv: num(C.kpi.tgt.conv), show: num(C.kpi.tgt.show), close: num(C.kpi.tgt.close)}, lists: (C.ob?.lists || []).map(l => ({n: String(l.n || '').slice(0, 40), sh: num(l.sh), rpc: num(l.rpc), conv: num(l.conv), show: num(l.show)})),
    perDial: (C.reasons.rows || []).map(x => ({n: String(x.n || '').slice(0, 40), sh: num(x.sh), aht: num(x.aht)}))};
}
function embedPayload() {
  return {suite: 'cx-suite', v: 1, caseId: C.id, lang: LANG,
    case: {name: C.name, industry: C.industry, industryName: (TPL[C.industry] || TPL.gen).ja, ob: isOb(), email: !!indT().email, seats: C.seats, hc: C.hc, hours: C.hours, demo: !!C.demo},
    kpi: {base: C.kpi.base, cur: C.kpi.cur, tgt: C.kpi.tgt}, vol: C.vol, voc: embedVoc(), obm: isOb() ? embedOb() : null};
}
function embedHosts() {
  const host = $('embeds'); if (host.children.length) return;
  host.innerHTML = Object.entries(TOOLS).map(([k, t]) => `<div id="emb_${k}" class="emb" title="${esc(t.ja)}">${t.url ? `<a href="${t.url}" target="_blank" rel="noopener">${esc(t.ja)}を開く</a>` : `<p class="note">${L('このツールはまだ公開されていません。', 'Not published yet.')}</p>`}</div>`).join('');
}
function embedShow(tool) {
  embedHosts();
  Object.keys(TOOLS).forEach(k => $('emb_' + k).parentElement && $('emb_' + k).classList.toggle('on', k === tool));
  if (tool && !EH[tool]) embedRender(tool); else if (tool) embedSync(tool);
}
/* send the case again when a tool is shown and the data changed since (e.g. a new VOC analysis) */
function embedSync(tool) {
  const h = EH[tool]; if (!h || h === 'pending' || !h.update) return;
  const p = embedPayload(), j = JSON.stringify(p); if (EHP[tool] === j) return; EHP[tool] = j;
  try { h.update({server: 'Artifacts', tool: 'render_artifact', input: {slug: TOOLS[tool].slug, input: p}, theme: 'dark'}); } catch (e) {}
}
async function embedRender(tool) {
  const t = TOOLS[tool]; if (!t.slug) return;
  EH[tool] = 'pending';
  const E = await getEmbed();
  if (!E || !E.render) { EH[tool] = null; return; }
  try {
    const p0 = embedPayload(); EHP[tool] = JSON.stringify(p0);
    const h = await E.render($('emb_' + tool), {server: 'Artifacts', tool: 'render_artifact', input: {slug: t.slug, input: p0}, theme: 'dark'});
    EH[tool] = h;
    h.onMessage?.(m => onToolMsg(tool, m));
    h.onStatus?.(s => { if (s && s.status === 'blocked') toast(L(t.ja + 'を表示できません：' + (s.reason || ''), 'Cannot show ' + t.en)); });
  } catch (e) { EH[tool] = null; }
}
function embedCaseChanged() {
  Object.entries(EH).forEach(([tool, h]) => { if (h && h !== 'pending' && h.update) { const p = embedPayload(); EHP[tool] = JSON.stringify(p); try { h.update({server: 'Artifacts', tool: 'render_artifact', input: {slug: TOOLS[tool].slug, input: p}, theme: 'dark'}); } catch (e) {} } });
}
/* untrusted message from a tool */
function onToolMsg(tool, m) {
  try {
    if (typeof m === 'string') m = JSON.parse(m);
    if (!m || m.suite !== 'cx-suite' || typeof m.caseId !== 'string') return;
    const c = ST.cases.find(x => x.id === m.caseId); if (!c) return;
    const json = JSON.stringify(m.data || {}); if (json.length > 30000) return;
    c.sum = c.sum || {}; c.sum[tool] = {at: Date.now(), data: JSON.parse(json)};
    if (c === C) { touch(); if (MODS[VIEW]?.embed === tool) { const el = $('embSum'); if (el) el.innerHTML = embedSummary(tool); } renderNav(); }
    else { c.updated = Date.now(); lsSave(); dbSaveCase(c); }
  } catch (e) {}
}
const tline = (l, v) => `<div class="kpi"><div class="l">${esc(l)}</div><div class="v" style="font-size:20px">${esc(v)}</div></div>`;
function embedSummary(tool) {
  const s = C.sum?.[tool]; if (!s) return `<p class="note">${L('まだ結果を受け取っていません。下のツールで作業すると、主な結果がここと案件ハブ・レポートに反映されます。', 'No results received yet. Work in the tool below; key results flow to the hub and reports.')}</p>`;
  const d = s.data || {}, t = new Date(s.at), when = `${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  let cells = '';
  if (tool === 'wb') { cells += (d.maturity || []).slice(0, 4).map(a => tline(String(a.name || a.k), L('成熟度 ', 'Maturity ') + fx(num(a.avg), 1))).join(''); if (d.biz) cells += tline(L('3年の効果', '3-yr benefit'), man(num(d.biz.save3y))) + tline('ROI', pc(num(d.biz.roi), 0)); }
  if (tool === 'navi') { cells += tline(L('選んだ課題', 'Issues'), fx(num(d.issues?.length ?? d.issueCount))) + tline(L('未完了タスク', 'Open tasks'), fx(num(d.tasks?.open))) + tline(L('未対応リスク', 'Open risks'), fx(num(d.risks?.open))); }
  if (tool === 'wfm') { cells += tline(L('必要人数（ピーク）', 'Agents needed (peak)'), fx(num(d.agentsPeak))) + tline(L('必要FTE', 'FTE'), fx(num(d.fte), 1)) + tline(L('予測SL', 'Forecast SL'), pc(num(d.sl))) + tline(L('月額人件費', 'Monthly cost'), man(num(d.cost))); }
  if (tool === 'scr') { cells += tline(L('スクリプト数', 'Scripts'), fx(num(d.scripts))) + tline(L('ステップ合計', 'Total steps'), fx(num(d.steps))); if (d.names?.length) cells += `<div class="kpi" style="grid-column:span 2"><div class="l">${L('スクリプト', 'Scripts')}</div><div class="note">${d.names.slice(0, 6).map(esc).join(' / ')}</div></div>`; }
  if (tool === 'trn') { cells += tline(L('受講者', 'Learners'), fx(num(d.learners))) + tline(L('修了', 'Completed'), fx(num(d.completed))) + tline(L('平均点', 'Avg score'), fx(num(d.avg), 0)) + tline(L('ロールプレイ回数', 'Role-plays'), fx(num(d.roleplays))); }
  const imp = tool === 'wb' && d.kpi ? `<button class="btn sm" id="embImp">${L('ワークベンチのKPIを案件の「基準」に取り込む', 'Use workbench KPIs as case baseline')}</button>` : '';
  return `<div class="kpis">${cells || `<p class="note">${L('受信しました', 'Received')}</p>`}</div><p class="note" style="margin-top:8px">${L('最終受信', 'Last received')} ${when} ${imp}</p>`;
}
function embedView(tool) {
  const t = TOOLS[tool];
  return () => `<div class="hdr"><h2>${esc(L(t.ja, t.en))}</h2><span class="sp"></span>${t.url ? `<a class="btn sm" href="${t.url}" target="_blank" rel="noopener">${L('単独で開く', 'Open on its own')}</a>` : ''}</div>
  <p class="lead">${esc(L(t.rja, t.ren))} ${L('この案件（', 'Linked to case “')}${esc(C.name)}${L('）の情報を渡して動いています。', '”.')}</p>
  <div class="card" id="embSum">${embedSummary(tool)}</div>`;
}
function embedAfter(tool) {
  return () => { const b = $('embImp'); if (b) b.onclick = () => { const k = C.sum.wb.data.kpi || {}; const map = {fcr: 'fcr', csat: 'csat', aht: 'aht', sl: 'sl', aban: 'aban'}; Object.entries(map).forEach(([a, z]) => { if (isFinite(num(k[a]))) C.kpi.base[z] = num(k[a]); }); touch(); toast(L('取り込みました', 'Imported')); }; };
}
[['diagnose', 'wb', '診断', 'Diagnose'], ['design', 'navi', '改善設計', 'Improve'], ['staffing', 'wfm', '要員・シフト', 'Staffing'], ['training', 'trn', 'トレーニング', 'Training'], ['scripts', 'scr', 'トークスクリプト', 'Talk scripts']].forEach(([id, tool, ja, en]) => reg({
  id, ja, en, embed: tool, view: embedView(tool), after: embedAfter(tool),
  ai: () => [{ja: 'このツールの結果を解説', en: 'Explain this tool’s results', p: `${TOOLS[tool].ja}の結果（コンテキストにあれば）を、クライアントに説明する言葉で要約し、次にやることを3つ挙げてください。結果がなければ、このツールで最初に入力すべきことを案件に合わせて挙げてください。`}]
}));
