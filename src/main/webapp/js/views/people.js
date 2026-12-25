'use strict';
/* People: training throughput, attrition cost, labor-rule shift check */
function pplCalc(c = C) {
  const B = c.ppl.batches, hired = sum(B.map(b => nz(b.hired))), active = sum(B.map(b => nz(b.active))), fpy = sum(B.map(b => nz(b.fpy))), spy = sum(B.map(b => nz(b.spy)));
  const k = c.ppl.cost, wage = nz(k.wage), per = nz(k.rec) + nz(k.wk) * 40 * wage + nz(k.trn) * nz(k.trnRate) + nz(k.ramp) * nz(c.vol.fte) * nz(k.loss) / 100 + nz(k.vac);
  const hc = nz(k.hc) || nz(c.hc), attr = isFinite(num(k.attr)) ? num(k.attr) : num(c.kpi.cur.attr);
  return {hired, active, fpy, spy, fpyPct: active ? fpy / active * 100 : NaN, tput: hired ? active / hired * 100 : NaN, per, annual: per * hc * (attr || 0) / 100, per5: per * hc * .05, hc, attr};
}
/* ---- labor check ---- */
const tmin = s => { const m = String(s || '').trim().match(/^(\d{1,2}):(\d{2})$/); return m ? (+m[1]) * 60 + (+m[2]) : NaN; };
function parseShifts(txt) {
  const out = [], bad = [];
  String(txt || '').split(/\r?\n/).forEach((ln, i) => {
    const p = ln.split(/[,\t]/).map(x => x.trim()); if (!ln.trim() || /^name|^氏名|^名前/i.test(p[0])) return;
    const [n, d, s, e, br] = p, a = tmin(s); let b = tmin(e);
    if (!n || !/^\d{4}-\d{2}-\d{2}$/.test(d) || !isFinite(a) || !isFinite(b)) { bad.push(i + 1); return; }
    if (b <= a) b += 1440;
    const brk = nz(br), span = b - a, work = span - brk;
    let night = 0; for (let t = a; t < b; t++) { const h = (t % 1440) / 60; if (h >= 22 || h < 5) night++; }
    out.push({n, d, a, b, brk, span, work, night});
  });
  return {rows: out, bad};
}
function laborCheck(c = C) {
  const {rows, bad} = parseShifts(c.ppl.shifts), vari = !!c.ppl.vari, lim = nz(c.ppl.mlim) || 45, issues = [], per = {};
  const by = {}; rows.forEach(r => (by[r.n] = by[r.n] || []).push(r));
  Object.entries(by).forEach(([n, rs]) => {
    rs.sort((x, y) => x.d.localeCompare(y.d) || x.a - y.a);
    const P = per[n] = {days: rs.length, work: 0, ot: 0, night: 0, v: 0, w: 0}, otM = {}, wk = {};
    const add = (lv, d, ja, en) => { issues.push({n, d, lv, ja, en}); P[lv === 'bad' ? 'v' : 'w']++; };
    rs.forEach((r, i) => {
      P.work += r.work / 60; P.night += r.night / 60;
      if (r.work > 480 && r.brk < 60) add('bad', r.d, `休憩不足：労働${fx(r.work / 60, 1)}時間に休憩${r.brk}分（8時間超は60分以上）`, `Break too short: ${r.brk} min for ${fx(r.work / 60, 1)} h (needs 60)`);
      else if (r.work > 360 && r.brk < 45) add('bad', r.d, `休憩不足：労働${fx(r.work / 60, 1)}時間に休憩${r.brk}分（6時間超は45分以上）`, `Break too short: ${r.brk} min for ${fx(r.work / 60, 1)} h (needs 45)`);
      const dOT = vari ? 0 : Math.max(0, r.work - 480) / 60; P.ot += dOT; const mk = r.d.slice(0, 7); otM[mk] = (otM[mk] || 0) + dOT;
      const dt = new Date(r.d + 'T00:00:00'), mon = new Date(dt); mon.setDate(dt.getDate() - ((dt.getDay() + 6) % 7)); const wkey = mon.getFullYear() + '-' + String(mon.getMonth() + 1).padStart(2, '0') + '-' + String(mon.getDate()).padStart(2, '0');
      (wk[wkey] = wk[wkey] || {reg: 0, mk}).reg += Math.min(480, r.work) / 60;
      if (r.night) add('warn', r.d, `深夜労働 ${fx(r.night / 60, 1)}時間（22〜5時は25%以上の割増）`, `Night work ${fx(r.night / 60, 1)} h (25% premium)`);
      if (i > 0) { const pr = rs[i - 1], gap = (new Date(r.d + 'T00:00:00') - new Date(pr.d + 'T00:00:00')) / 6e4 + r.a - pr.b; if (gap >= 0 && gap < 660) add('warn', r.d, `勤務間インターバル ${fx(gap / 60, 1)}時間（11時間未満・努力義務）`, `Rest between shifts ${fx(gap / 60, 1)} h (< 11 h)`); }
    });
    if (!vari) Object.values(wk).forEach(w => { const x = Math.max(0, w.reg - 40); if (x) { P.ot += x; otM[w.mk] = (otM[w.mk] || 0) + x; } });
    else { const tot = {}; rs.forEach(r => { const mk = r.d.slice(0, 7); tot[mk] = (tot[mk] || 0) + r.work / 60; }); Object.entries(tot).forEach(([mk, h]) => { const [y, m] = mk.split('-').map(Number), dim = new Date(y, m, 0).getDate(), cap = 40 * dim / 7, x = Math.max(0, h - cap); P.ot += x; otM[mk] = (otM[mk] || 0) + x; }); }
    Object.entries(otM).forEach(([mk, h]) => { if (h >= 100) add('bad', mk, `時間外 ${fx(h, 1)}時間（単月100時間未満の上限を超過）`, `Overtime ${fx(h, 1)} h (≥100 h cap)`); else if (h > lim) add('warn', mk, `時間外 ${fx(h, 1)}時間（月${lim}時間超：特別条項が必要。年6回まで）`, `Overtime ${fx(h, 1)} h (> ${lim} h: special clause)`); });
    let run = 1; for (let i = 1; i < rs.length; i++) { const g = (new Date(rs[i].d) - new Date(rs[i - 1].d)) / 864e5; run = g === 1 ? run + 1 : g === 0 ? run : 1; if (run === 7) add('bad', rs[i].d, '7日連続勤務（法定休日：週1日、または4週4日を確認）', '7 straight days (check weekly legal day off)'); }
  });
  return {rows, bad, issues, per};
}
function laborRes() {
  const r = laborCheck(), P = Object.entries(r.per);
  if (!r.rows.length) return `<p class="note">${L('シフトを貼り付けると判定します。', 'Paste shifts to check.')}</p>`;
  return `${r.bad.length ? `<p class="note" style="color:var(--warn)">${L('読めなかった行：', 'Unreadable lines: ')}${r.bad.join(', ')}</p>` : ''}
  <div class="kpis" style="margin-bottom:12px"><div class="kpi"><div class="l">${L('人数', 'People')}</div><div class="v num">${P.length}</div></div><div class="kpi"><div class="l">${L('違反', 'Violations')}</div><div class="v num" style="color:var(--bad)">${r.issues.filter(i => i.lv === 'bad').length}</div></div><div class="kpi"><div class="l">${L('注意', 'Warnings')}</div><div class="v num" style="color:var(--warn)">${r.issues.filter(i => i.lv === 'warn').length}</div></div></div>
  <div class="scroll"><table><thead><tr><th>${L('氏名', 'Name')}</th><th class="r">${L('勤務日', 'Days')}</th><th class="r">${L('労働時間', 'Hours')}</th><th class="r">${L('時間外', 'OT')}</th><th class="r">${L('深夜', 'Night')}</th><th class="r">${L('違反', 'Viol.')}</th><th class="r">${L('注意', 'Warn')}</th></tr></thead><tbody>${P.map(([n, p]) => `<tr><td>${esc(n)}</td><td class="r num">${p.days}</td><td class="r num">${fx(p.work, 1)}</td><td class="r num">${fx(p.ot, 1)}</td><td class="r num">${fx(p.night, 1)}</td><td class="r num">${p.v ? `<span class="dn">${p.v}</span>` : 0}</td><td class="r num">${p.w}</td></tr>`).join('')}</tbody></table></div>
  <h4 style="margin-top:14px">${L('指摘', 'Findings')}</h4><div class="scroll"><table><tbody>${r.issues.map(i => `<tr><td>${chip(i.lv === 'bad' ? 'bad' : 'warn').replace(L('危険', 'At risk'), L('違反', 'Violation')).replace(L('注意', 'Watch'), L('注意', 'Warning'))}</td><td>${esc(i.n)}</td><td class="num">${esc(i.d)}</td><td>${esc(L(i.ja, i.en))}</td></tr>`).join('') || `<tr><td class="note">${L('指摘はありません', 'No findings')}</td></tr>`}</tbody></table></div>
  <div style="margin-top:10px">${discl('labor')}</div>`;
}
function trainRes() {
  const p = pplCalc();
  return `<div class="kpis"><div class="kpi"><div class="l">${L('入社', 'Hired')}</div><div class="v num">${fx(p.hired)}</div></div><div class="kpi"><div class="l">${L('在籍（修了者）', 'Active')}</div><div class="v num">${fx(p.active)}</div></div>
    <div class="kpi"><div class="l">${L('初回合格率', 'First-pass yield')}</div><div class="v num">${pc(p.fpyPct, 0)}</div><div class="s">${L('初回合格 ÷ 在籍', 'first pass ÷ active')}</div></div><div class="kpi"><div class="l">${L('通過率', 'Throughput')}</div><div class="v num">${pc(p.tput, 0)}</div><div class="s">${L('在籍 ÷ 入社', 'active ÷ hired')}</div></div></div>
    <div style="margin-top:12px">${bars(C.ppl.batches.map(b => ({l: b.n, v: nz(b.hired) ? nz(b.active) / nz(b.hired) * 100 : 0, cls: (nz(b.hired) && nz(b.active) / nz(b.hired) < .5) ? 'bad' : 'ok', txt: pc(nz(b.hired) ? nz(b.active) / nz(b.hired) * 100 : NaN, 0)})), 100)}</div>`;
}
function costRes() {
  const p = pplCalc();
  return `<div class="kpis"><div class="kpi"><div class="l">${L('離職1人あたりのコスト', 'Cost per leaver')}</div><div class="v num">${man(p.per)}</div></div><div class="kpi"><div class="l">${L('年間の離職コスト', 'Annual attrition cost')}</div><div class="v num">${man(p.annual)}</div><div class="s">${fx(p.hc)}${L('人 × 離職率', ' ppl × ')}${pc(p.attr, 0)}</div></div><div class="kpi"><div class="l">${L('離職率を5pt下げると', 'If attrition −5 pt')}</div><div class="v num up">${man(p.per5)}</div><div class="s">${L('年間の削減', 'saved per year')}</div></div></div>`;
}
reg({
  id: 'people', ja: '人材・労務', en: 'People & labor',
  view() {
    const tab = C.ppl.tab || 'train', T = [['train', L('研修の修了率', 'Training throughput')], ['cost', L('離職コスト', 'Attrition cost')], ['labor', L('シフトの労務チェック', 'Shift labor check')]];
    let body = '';
    if (tab === 'train') body = `<div class="g2"><div class="card"><h3>${L('修了グリッド', 'Graduation grid')}</h3><p class="note">${lbl('gNote', '段階ごとに、1日の応対時間・件数・既存メンバーとの品質差の上限を決めます（過去のQBRの型）。', 'Per phase: daily handling hours, contacts and max quality gap vs tenured staff.')}</p>
        <div class="scroll"><table><thead><tr><th>${L('段階', 'Phase')}</th>${(indT().lbl?.gH || [['応対時間/日', 'Hrs/day'], ['件数', 'Contacts'], ['品質差の上限', 'Max gap']]).map((h, j) => `<th>${L(h[0], h[1])}${j === 2 ? ' pt' : ''}</th>`).join('')}</tr></thead><tbody>${C.ppl.grid.map((g, i) => `<tr><td>${cin(`ppl.grid.${i}.n`)}</td><td>${cin(`ppl.grid.${i}.hrs`, {t: 'num', w: '60px'})}</td><td>${cin(`ppl.grid.${i}.cnt`, {t: 'num', w: '60px'})}</td><td>−${cin(`ppl.grid.${i}.gap`, {t: 'num', w: '60px'})}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h3>${L('バッチ別の結果', 'By batch')}</h3><div class="scroll"><table><thead><tr><th>${L('バッチ', 'Batch')}</th><th>${L('入社', 'Hired')}</th><th>${L('在籍', 'Active')}</th><th>${L('初回合格', '1st pass')}</th><th>${L('再判定合格', '2nd pass')}</th><th></th></tr></thead><tbody>${C.ppl.batches.map((b, i) => `<tr><td>${cin(`ppl.batches.${i}.n`, {w: '90px'})}</td>${['hired', 'active', 'fpy', 'spy'].map(k => `<td>${cin(`ppl.batches.${i}.${k}`, {t: 'num', w: '56px'})}</td>`).join('')}<td><button class="btn sm ghost" data-bdel="${i}" aria-label="delete">×</button></td></tr>`).join('')}</tbody></table></div>
        <button class="btn sm" id="bAddB" style="margin-top:8px">＋ ${L('バッチを追加', 'Add batch')}</button></div></div>
      <div class="card" id="pRes">${trainRes()}</div>
      <div class="card"><h3>${L('離職の理由', 'Reasons for leaving')}</h3><table><tbody>${C.ppl.why.map((w, i) => `<tr><td>${cin(`ppl.why.${i}.n`)}</td><td style="width:90px">${cin(`ppl.why.${i}.c`, {t: 'num', w: '70px'})}</td><td style="width:50px"><button class="btn sm ghost" data-wdel="${i}" aria-label="delete">×</button></td></tr>`).join('')}</tbody></table><button class="btn sm" id="bAddW" style="margin-top:8px">＋ ${L('理由を追加', 'Add reason')}</button>
        <div class="row" style="margin-top:12px"><button class="btn ai" id="pAI">✦ ${L('離職の要因仮説と対策をAIで', 'Attrition hypotheses with AI')}</button></div><div id="pAIBox" class="aiBox" hidden></div></div>`;
    if (tab === 'cost') body = `<div class="card"><h3>${L('離職コストの計算', 'Attrition cost')}</h3><div class="fg">${fld('ppl.cost.hc', L('対象人数', 'Headcount'), {t: 'num', unit: L('人', '')})}${fld('ppl.cost.attr', L('年間離職率', 'Annual attrition'), {t: 'num', unit: '%'})}${fld('ppl.cost.rec', L('採用費/人', 'Hiring cost / hire'), {t: 'num', unit: L('円', 'JPY')})}${fld('ppl.cost.wk', L('研修期間', 'Training weeks'), {t: 'num', unit: L('週', 'wk')})}${fld('ppl.cost.wage', L('研修中の時給', 'Trainee hourly wage'), {t: 'num', unit: L('円', 'JPY')})}${fld('ppl.cost.trn', L('トレーナー工数/人', 'Trainer hours / hire'), {t: 'num', unit: L('時間', 'h')})}${fld('ppl.cost.trnRate', L('トレーナー時間単価', 'Trainer rate'), {t: 'num', unit: L('円', 'JPY')})}${fld('ppl.cost.ramp', L('立ち上がり期間', 'Ramp months'), {t: 'num', unit: L('か月', 'mo')})}${fld('ppl.cost.loss', L('立ち上がり中の生産性の差', 'Ramp productivity loss'), {t: 'num', unit: '%'})}${fld('ppl.cost.vac', L('欠員の穴埋め/人', 'Vacancy cover / leaver'), {t: 'num', unit: L('円', 'JPY')})}</div>
      <p class="note">${L('立ち上がりのロス＝期間 × 1人の月額人件費（案件の前提）× 生産性の差。年収の30〜50%が目安（仮）。', 'Ramp loss = months × loaded monthly cost × loss %.')}</p></div><div class="card" id="pRes">${costRes()}</div>`;
    if (tab === 'labor') body = `<div class="card"><h3>${L('シフトを貼り付け', 'Paste shifts')}</h3><p class="note">${L('CSV（氏名,日付,開始,終了,休憩分）。WFMプランナーやExcelからコピーできます。', 'CSV: name,date,start,end,break_min')}</p>
      ${fld('ppl.shifts', '', {t: 'area', rows: 8, ph: 'name,date,start,end,break_min'})}
      <div class="row" style="margin-top:8px">${fld('ppl.vari', L('1か月単位の変形労働時間制', '1-month flexible hours system'), {t: 'chk'})}${fld('ppl.mlim', L('月の時間外の上限（36協定）', 'Monthly OT limit'), {t: 'num', unit: L('時間', 'h')})}<button class="btn sm ghost" id="pSmp">${L('サンプルを入れる', 'Insert sample')}</button></div></div>
      <div class="card" id="pRes">${laborRes()}</div>`;
    return `<div class="hdr"><h2>${L('人材・労務', 'People & labor')}</h2></div><p class="lead">${L('研修の修了率、離職のコスト、シフトの労務チェックを一か所で。研修の型と労務のルールはヒアリングシート（F章・H章・I章）から。', 'Training throughput, attrition cost and labor checks in one place.')}</p>
    <div class="tabs">${T.map(([k, l]) => `<button class="tab${tab === k ? ' on' : ''}" data-ptab="${k}">${l}</button>`).join('')}</div>${body}`;
  },
  after() {
    document.querySelectorAll('[data-ptab]').forEach(b => b.onclick = () => { C.ppl.tab = b.dataset.ptab; touch(); render(); });
    document.querySelectorAll('[data-bdel]').forEach(b => b.onclick = () => { C.ppl.batches.splice(+b.dataset.bdel, 1); touch(); render(); });
    document.querySelectorAll('[data-wdel]').forEach(b => b.onclick = () => { C.ppl.why.splice(+b.dataset.wdel, 1); touch(); render(); });
    if ($('bAddB')) $('bAddB').onclick = () => { C.ppl.batches.push({n: L('第', 'B') + (C.ppl.batches.length + 1) + L('期', ''), hired: null, active: null, fpy: null, spy: null}); touch(); render(); };
    if ($('bAddW')) $('bAddW').onclick = () => { C.ppl.why.push({n: '', c: 0}); touch(); render(); };
    if ($('pSmp')) $('pSmp').onclick = () => { C.ppl.shifts = DEMO_SHIFTS; touch(); render(); };
    if ($('pAI')) $('pAI').onclick = () => aiInline('pAIBox', '研修の修了率と離職の理由、KPI（90日定着率・離職率・SME比率）から、離職の要因の仮説を3つ（根拠つき）と、それぞれの対策（研修・配置・コーチング・働き方）を書いてください。修了グリッドの見直し案も。');
  },
  upd() { const t = C.ppl.tab || 'train'; $('pRes').innerHTML = t === 'train' ? trainRes() : t === 'cost' ? costRes() : laborRes(); },
  ai: () => [{ja: '離職の要因仮説と対策', en: 'Attrition hypotheses', p: '研修と離職のデータから、要因の仮説と対策を書いてください。'}, {ja: '労務チェック結果の説明', en: 'Explain labor findings', p: '労務チェックの結果（人数と違反・注意の件数）をもとに、シフトの組み方で直すべき点を書いてください。個人名は出さないでください。', extra: () => { const r = laborCheck(); return `# 労務チェック集計\n違反${r.issues.filter(i => i.lv === 'bad').length}件 / 注意${r.issues.filter(i => i.lv === 'warn').length}件\n` + [...new Set(r.issues.map(i => i.ja.split('：')[0].split(' ')[0]))].join('、'); }}]
});
