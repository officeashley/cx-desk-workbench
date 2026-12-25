'use strict';
/* Persistence: localStorage cache + db (private per user) + JSON backup */
const LSK = 'cxs.v1';
let DB = null, UID = null, dbTimers = {}, saveTimer = null;

function normCase(c) {
  const b = blankCase(c.industry || 'gen');
  for (const k of Object.keys(b)) if (c[k] === undefined) c[k] = b[k];
  ['kpi', 'vol', 'reasons', 'rta', 'ppl', 'bpo', 'imp', 'rep'].forEach(k => { for (const kk of Object.keys(b[k])) if (c[k][kk] === undefined) c[k][kk] = b[k][kk]; });
  ['base', 'cur', 'tgt'].forEach(k => { c.kpi[k] = c.kpi[k] || {}; });
  /* demos added before 1.12: email intraday, email outsourcing and the industry training grid */
  if ((c.id === 'demo-tsob' || c.id === 'demo-temu') && (c.demoV || 1) < 2) { const T = TPL[c.industry]; if (T?.grid) c.ppl.grid = clone(T.grid); if (c.id === 'demo-temu') { Object.assign(c.rta.cur, {mq: 420, mOver: 60, mIn: 75, mAg: 8, mAht: 7}); Object.assign(c.bpo, {vol: 25000, evol: 14000, ecpc: 300}); } c.demoV = 2; }
  c.sum = c.sum || {}; c.rmap = c.rmap || {}; if (c.temp === undefined) c.temp = c.industry === 'ins'; if (typeof pmState === 'function') { pmState(c); if (c.demo && !c.pmSeeded && !c.pm.tasks.length) pmDemo(c); }
  /* replace untouched old placeholders with the values confirmed on 2026-12-22 */
  const bp = c.bpo; if (bp.hr === 3600 && bp.seat === 650000 && bp.cpc === 1000) Object.assign(bp, {hr: 2200, seat: 350000, cpc: 400});
  if (bp.mgmt === 15 && bp.init === 3000000) Object.assign(bp, {mgmt: 0, init: 2000000});
  /* in-house cost placeholders replaced with market values on 2026-12-24 */
  if (c.vol && c.vol.fte === 380000) c.vol.fte = 300000;
  if (bp.fte === 380000 && bp.svr === 12 && bp.svc === 550000) Object.assign(bp, {fte: 300000, svr: 10, svc: 400000});
  const pc0 = c.ppl.cost; if (pc0 && pc0.rec === 200000 && pc0.wk === 3 && pc0.wage === 1600) Object.assign(pc0, {rec: 400000, wk: 2, wage: 1580});
  return c;
}
function lsLoad() { try { return JSON.parse(localStorage.getItem(LSK) || 'null'); } catch (e) { return null; } }
function lsSave() { try { localStorage.setItem(LSK, JSON.stringify(ST)); } catch (e) {} }

function touch() {
  if (!C) return; C.updated = Date.now();
  clearTimeout(saveTimer); saveTimer = setTimeout(() => { lsSave(); dbSaveCase(C); }, 700);
}
function saveNow() { clearTimeout(saveTimer); lsSave(); if (C) dbSaveCase(C); }

async function dbInit() {
  try {
    const db = await window.claude?.use?.('db'); const user = await window.claude?.use?.('user');
    if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    DB = db; UID = id;
    const done = new Promise(r => setTimeout(r, 10000));
    const snap = await Promise.race([DB.collection('data/users/' + UID + '/cases').get(), done]);
    if (!snap || !snap.docs) { setStatus(L('この端末に保存しています', 'Saved on this device')); return; }
    let changed = false;
    const map = new Map(ST.cases.map(c => [c.id, c]));
    snap.docs.forEach(d => {
      try { const body = d.data(); if (!body || !body.json) return; const r = normCase(JSON.parse(body.json)); const l = map.get(r.id); if (!l || (r.updated || 0) > (l.updated || 0)) { map.set(r.id, r); changed = true; } } catch (e) {}
    });
    const pbDoc = await DB.doc('data/users/' + UID + '/meta/playbook').get().catch(() => null);
    if (pbDoc && pbDoc.exists) { try { const p = JSON.parse(pbDoc.data().json); if ((p.updated || 0) > (ST.pb.updated || 0)) { ST.pb = fixPB(p); changed = true; } } catch (e) {} }
    if (changed) { ST.cases = [...map.values()]; C = ST.cases.find(c => c.id === ST.cur) || ST.cases[0]; ST.cur = C.id; lsSave(); render(); }
    // push local-only cases up
    ST.cases.forEach(c => dbSaveCase(c));
    setStatus(L('クラウドに保存しています（あなた専用）', 'Saving to your private cloud store'));
  } catch (e) { setStatus(L('この端末に保存しています', 'Saved on this device')); }
}
function dbSaveCase(c) {
  if (!DB || !UID || !c) return;
  clearTimeout(dbTimers[c.id]);
  dbTimers[c.id] = setTimeout(async () => {
    const json = JSON.stringify(c);
    if (json.length > 240000) { setStatus(L('案件データが大きいため、この端末にのみ保存しました', 'Case is too large for cloud; saved on this device')); return; }
    try { await DB.doc('data/users/' + UID + '/cases/' + c.id).set({v: 1, updated: c.updated || Date.now(), json}); } catch (e) {}
  }, 1200);
}
async function dbDeleteCase(id) { if (DB && UID) { try { await DB.doc('data/users/' + UID + '/cases/' + id).delete(); } catch (e) {} } }
function savePB() { ST.pb.updated = Date.now(); lsSave(); if (DB && UID) DB.doc('data/users/' + UID + '/meta/playbook').set({v: 1, json: JSON.stringify(ST.pb)}).catch(() => {}); }

function switchCase(id) { const c = ST.cases.find(x => x.id === id); if (!c) return; saveNow(); C = c; ST.cur = id; lsSave(); embedCaseChanged(); render(); }
function addCase(c) { normCase(c); ST.cases.push(c); C = c; ST.cur = c.id; saveNow(); embedCaseChanged(); render(); }

function newCaseDialog() {
  dlg(L('新しい案件', 'New case'), `<div class="fg" style="grid-template-columns:1fr">
    <label class="fld"><span>${L('クライアント名（社名は伏せてもOK）', 'Client name')}</span><input type="text" id="ncName" placeholder="${L('例：A社・保険・コールセンター', 'e.g. Company A – insurance')}"></label>
    <label class="fld"><span>${L('業種テンプレート', 'Industry template')}</span><select id="ncInd">${Object.entries(TPL).map(([k, t]) => `<option value="${k}">${esc(L(t.ja, t.en))}</option>`).join('')}</select></label>
    <p class="note">${L('業種に合わせて、問い合わせ理由の初期値と判定基準の一部が入ります。あとから変えられます。', 'The template pre-fills contact reasons and adjusts a few thresholds. You can change everything later.')}</p>
    <p class="note">${L('「デモ案件を追加」は、選んだ業種のデモ（架空のデータ一式）を追加します。デモがある業種：保険、アウトバウンド（タイムシェア）、越境EC（TEMU）。ほかの業種は保険のデモになります。', '“Add demo case” adds a fully filled, fictional demo for the selected industry: insurance, outbound timeshare or cross-border e-commerce (Temu). Other industries get the insurance demo.')}</p></div>`,
    [{t: L('デモ案件を追加', 'Add demo case'), cls: 'ghost', fn: () => { const k = $('ncInd').value; addCase((DEMO_BY_IND[k] || DEMO_BY_IND.ins)()); go('home'); }}, {t: L('キャンセル', 'Cancel'), cls: 'ghost'},
     {t: L('作成', 'Create'), cls: 'pri', fn: () => { const c = blankCase($('ncInd').value); c.name = $('ncName').value.trim() || L('新しい案件', 'New case'); addCase(c); go('home'); }}]);
}
function deleteCaseDialog() {
  dlg(L('この案件を削除しますか', 'Delete this case?'), `<p>${L('「' + esc(C.name) + '」を削除します。元に戻せません。先にバックアップを取ることをおすすめします。', '“' + esc(C.name) + '” will be deleted. This can’t be undone.')}</p>`,
    [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('削除する', 'Delete'), cls: 'bad', fn: () => {
      const id = C.id; ST.cases = ST.cases.filter(c => c.id !== id); dbDeleteCase(id);
      if (!ST.cases.length) ST.cases.push(normCase(demoCase()));
      C = ST.cases[0]; ST.cur = C.id; saveNow(); embedCaseChanged(); render();
    }}]);
}

/* ---- backup ---- */
function backupDialog() {
  dlg(L('バックアップ（JSON）', 'Backup (JSON)'), `<p class="note">${L('案件とプレイブックをJSONファイルで保存・復元します。別の端末への移行や、クライアント別の保管に使えます。', 'Save or restore cases and your playbook as a JSON file.')}</p>
    <div class="row" style="margin:10px 0"><button class="btn" id="bkOne">${L('この案件を保存', 'Save this case')}</button><button class="btn" id="bkAll">${L('すべて保存（プレイブック含む）', 'Save all (incl. playbook)')}</button></div>
    <div class="row"><button class="btn" id="bkIn">${L('ファイルから読み込む', 'Load from file')}</button><span class="note" id="bkMsg"></span></div>`, [{t: L('閉じる', 'Close'), cls: 'ghost'}]);
  $('bkOne').onclick = () => saveFile(`${safeName(C.name)}_cx-suite_${stamp()}.json`, JSON.stringify({app: 'cx-suite', v: 1, kind: 'cases', cases: [C]}, null, 1), 'application/json').then(ok => $('bkMsg').textContent = ok ? L('保存しました', 'Saved') : L('保存できませんでした', 'Could not save'));
  $('bkAll').onclick = () => saveFile(`cx-suite_all_${stamp()}.json`, JSON.stringify({app: 'cx-suite', v: 1, kind: 'all', cases: ST.cases, pb: ST.pb}, null, 1), 'application/json').then(ok => $('bkMsg').textContent = ok ? L('保存しました', 'Saved') : L('保存できませんでした', 'Could not save'));
  $('bkIn').onclick = () => $('fileIn').click();
}
async function importFile(f) {
  try {
    const o = JSON.parse(await f.text());
    if (!o || o.app !== 'cx-suite' || !Array.isArray(o.cases)) throw new Error('format');
    try { snapTake('before-import'); } catch (e) {}
    let added = 0;
    o.cases.forEach(c => { if (!c || typeof c !== 'object') return; normCase(c); const i = ST.cases.findIndex(x => x.id === c.id); if (i >= 0) { c.id = uid(); c.name = (c.name || '') + L('（読込）', ' (imported)'); } ST.cases.push(c); dbSaveCase(c); added++; });
    if (o.pb && o.pb.th) { ST.pb = fixPB(o.pb); savePB(); }
    if (added) { C = ST.cases[ST.cases.length - 1]; ST.cur = C.id; }
    saveNow(); closeDlg(); embedCaseChanged(); render(); toast(L(`${added}件の案件を読み込みました`, `Loaded ${added} case(s)`));
  } catch (e) { toast(L('このファイルは読み込めません（CX Advisory SuiteのJSONではありません）', 'This file is not a CX Advisory Suite backup')); }
}
