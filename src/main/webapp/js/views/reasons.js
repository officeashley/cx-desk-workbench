'use strict';
/* Contact reasons, contact reduction and AI automation ROI */
const srcPill = src => src === 'alex' ? `<span class="pill ok" style="margin-left:6px">${L('経験値', 'Experience')}</span>` : src === 'market' ? `<span class="pill mk" style="margin-left:6px">${L('相場', 'Market')}</span>` : src === 'case' ? `<span class="pill" style="margin-left:6px">${L('案件', 'Case')}</span>` : `<span class="pill" style="margin-left:6px">${L('仮', 'Placeholder')}</span>`;
function roiWhy(a = autoCalc(), c = C) {
  const v = c.vol, f = nz(v.hpf) * (1 - nz(v.shrink) / 100) * (nz(v.occT) / 100 || .85), hc = nz(c.hc), attr = num(c.kpi.cur.attr), yen0 = n => isFinite(n) ? fx(Math.round(n)) + L('円', ' JPY') : '–';
  const st = [
    [L('月の処理時間', 'Monthly handling hours'), L('件数×構成比×AHT を用件ごとに足す。改善後は件数×(1−削減%)、AHT×(1−短縮%)', 'Σ volume × share × AHT; after = volume × (1 − deflection), AHT × (1 − cut)'), `${fx(a.hb)} → ${fx(a.ha)} ${L('時間', 'h')}`],
    [L('1人が月に処理できる時間', 'Handling hours per FTE'), `${v.hpf}${L('時間', 'h')} × (1 − ${L('シュリンケージ', 'shrinkage')} ${v.shrink}%) × ${L('目標稼働率', 'occupancy')} ${v.occT}%`, `${fx(f, 1)} ${L('時間', 'h')}`],
    [L('必要人数（FTE）', 'Required FTE'), '① ÷ ②', `${fx(a.fteB, 1)} → ${fx(a.fteA, 1)} ${L('人', '')}`],
    [L('月の効果（人件費）', 'Monthly labor benefit'), L(`人数の差 × 1人の月額人件費 ${fx(nz(v.fte))}円`, `FTE gap × cost per FTE ${fx(nz(v.fte))}`), yen0(a.gross)],
    [L('月の正味の効果', 'Monthly net benefit'), L('④ − 打ち手の月額運用費 ', '④ − run cost ') + yen0(a.mon), yen0(a.net)],
    [L('回収期間', 'Payback'), L('初期投資 ', 'Initial ') + yen0(a.init) + ' ÷ ⑤', isFinite(a.payback) ? fx(a.payback, 1) + L('か月', ' mo') : '–'],
    [L('3年ROI', '3-yr ROI'), L('(⑤ × 36か月 − 初期投資) ÷ 初期投資', '(⑤ × 36 − initial) ÷ initial'), pc(a.roi3, 0)],
    [L('自然減で届くまで', 'Months via attrition'), L(`人数の差 ÷ 月の退職者数（在籍${hc || '?'}人 × 離職率${isFinite(attr) ? attr : '?'}% ÷ 12）`, `FTE gap ÷ monthly leavers (headcount ${hc || '?'} × attrition ${isFinite(attr) ? attr : '?'}% ÷ 12)`), isFinite(a.monthsNatural) ? fx(a.monthsNatural, 0) + L('か月', ' mo') : '–']
  ];
  const fteSrc = nz(v.fte) === COST_BASIS.fte.v ? 'market' : 'case';
  const inputs = [
    [L('月間呼量・用件の構成比・AHT', 'Volume, reason mix, AHT'), L('この案件の入力（空欄は業種テンプレート）', 'This case’s inputs (template where blank)'), 'case'],
    [L('月160時間・シュリンケージ30%・目標稼働率85%', '160 h, 30% shrinkage, 85% occupancy'), L('一般的な前提。稼働率は判定基準（80〜88%）の中ほど', 'Common assumptions; occupancy mid-band of your 80–88% standard'), ''],
    [L('1人の月額人件費 ', 'Cost per FTE ') + fx(nz(v.fte)) + L('円', ''), fteSrc === 'market' ? L(COST_BASIS.fte.ja, COST_BASIS.fte.en) : L('この案件で入力した値', 'Entered for this case'), fteSrc],
    ...a.used.map(k => { const lv = leverOf(k, c); return [L(LEVERS[k].ja, LEVERS[k].en) + L('（効果・費用）', ' (effect, cost)'), lv.src === 'alex' ? L('Alexの実績（EC・SaaS）。効果は1つの数字から保守・積極を±5ポイント', 'Alex’s track record (EC, SaaS); low/high = ±5 points') : k === 'genai' ? L(COST_BASIS.genai.ja, COST_BASIS.genai.en) : L('目安。見積もりが出たら置き換える', 'Rough guide; replace with quotes'), lv.src || 'ph'] ; })
  ];
  return `<h3>${L('ROIの計算と根拠', 'How the ROI is calculated')}</h3>
    <p class="note">${L('ROIは「必要人数が減る分の人件費」から打ち手の運用費を引いて出しています。待ち時間（サービスレベル）は「要員・シフト」でErlang Cを使って確かめます。', 'ROI = labor saved from fewer required FTE minus lever run costs. Check service level (wait times) with Erlang C in Staffing.')}</p>
    <div class="scroll"><table style="min-width:640px"><thead><tr><th>#</th><th>${L('計算', 'Step')}</th><th>${L('式', 'Formula')}</th><th class="r">${L('この案件', 'This case')}</th></tr></thead><tbody>${st.map((r, i) => `<tr><td>${'①②③④⑤⑥⑦⑧'[i]}</td><td style="white-space:nowrap">${r[0]}</td><td class="note">${r[1]}</td><td class="r num" style="white-space:nowrap">${r[2]}</td></tr>`).join('')}</tbody></table></div>
    <h4 style="margin-top:14px">${L('入力の出どころ', 'Where the inputs come from')}</h4>
    <div class="scroll"><table style="min-width:640px"><tbody>${inputs.map(r => `<tr><td style="min-width:200px">${r[0]}${r[2] ? srcPill(r[2]) : `<span class="pill" style="margin-left:6px">${L('目安', 'Guide')}</span>`}</td><td class="note">${r[1]}</td></tr>`).join('')}</tbody></table></div>
    <p class="note" style="margin-top:8px">${L('含めていないもの（控えめに見るため）：SV・席・システムの削減、採用・研修費の削減、CSATや売上への効果。', 'Not included (to stay conservative): SV, seat and system savings; hiring and training savings; CSAT or revenue effects.')}</p>
    <p class="note">${L('相場の出典：', 'Market sources: ')}<a href="https://www.gartner.com/en/newsroom/press-releases/2024-08-19-gartner-survey-finds-only-14-percent-of-customer-service-issues-are-fully-resolved-in-self-service" target="_blank" rel="noopener">Gartner（2024）</a>、<a href="https://www.issoh.co.jp/column/details/15804/" target="_blank" rel="noopener">${L('生成AIチャットボットの費用', 'GenAI chatbot cost')}</a>、<a href="https://biz.moneyforward.com/payroll/basic/121335/" target="_blank" rel="noopener">${L('法定福利費の割合', 'Employer social insurance')}</a>、<a href="https://www.mhlw.go.jp/content/11600000/000634367.pdf" target="_blank" rel="noopener">${L('派遣のマージン率（厚生労働省）', 'Dispatch margin (MHLW)')}</a>、<a href="https://www.crex-data.com/industry/bpo/bpo-service/workforce" target="_blank" rel="noopener">${L('SV1人あたりの人数（CCAJ調査）', 'Agents per SV (CCAJ)')}</a>、<a href="https://it-trend.jp/callcenter-system/article/245-0014" target="_blank" rel="noopener">${L('SVの平均年収', 'SV salary')}</a>、<a href="https://dime.jp/company_news/detail/?pr=2784333" target="_blank" rel="noopener">${L('オフィス賃料', 'Office rent')}</a>、<a href="https://boxil.jp/mag/a8422/" target="_blank" rel="noopener">${L('コールセンターシステムの費用', 'Contact-center system cost')}</a>${L('（2026年12月24日に確認）', ' (checked 2026-12-24)')}</p>`;
}
function levCost(k, c = C) { const o = c.reasons.inv?.[k] || {}, b = leverOf(k, c); return {init: isFinite(num(o.init)) ? num(o.init) : b.init, mon: isFinite(num(o.mon)) ? num(o.mon) : b.mon}; }
function autoCalc(c = C) {
  const V = nz(c.vol.month), scn = c.reasons.scn ?? 1, f = nz(c.vol.hpf) * (1 - nz(c.vol.shrink) / 100) * (nz(c.vol.occT) / 100 || .85);
  const rows = c.reasons.rows.map(r => {
    const lev = leverOf(r.lv, c), dfl = isFinite(num(r.dfl)) ? num(r.dfl) : lev.dfl[scn], cut = isFinite(num(r.cut)) ? num(r.cut) : lev.cut[scn];
    const vb = V * nz(r.sh) / 100, va = vb * (1 - dfl / 100), ab = nz(r.aht), aa = ab * (1 - cut / 100);
    return {r, lev, dfl, cut, vb, va, ab, aa, hb: vb * ab / 60, ha: va * aa / 60};
  });
  const hb = sum(rows.map(x => x.hb)), ha = sum(rows.map(x => x.ha)), vb = sum(rows.map(x => x.vb)), va = sum(rows.map(x => x.va));
  const fteB = f ? hb / f : NaN, fteA = f ? ha / f : NaN;
  const used = [...new Set(c.reasons.rows.map(r => r.lv).filter(k => k && k !== 'none'))];
  const init = sum(used.map(k => levCost(k, c).init)), mon = sum(used.map(k => levCost(k, c).mon));
  const gross = (fteB - fteA) * nz(c.vol.fte), net = gross - mon, payback = net > 0 ? init / net : NaN;
  const hc = nz(c.hc), attr = num(c.kpi.cur.attr), leaversM = hc && isFinite(attr) ? hc * attr / 100 / 12 : NaN;
  const ag = num(c.vol.agents), payDelta = isFinite(ag) ? (fteA - ag) * nz(c.vol.fte) * 12 + mon * 12 : NaN;
  return {rows, hb, ha, vb, va, fteB, fteA, init, mon, gross, net, save: net * 12, payback, roi3: init ? (net * 36 - init) / init * 100 : NaN, ag, gapB: isFinite(ag) ? fteB - ag : NaN, gapA: isFinite(ag) ? fteA - ag : NaN, payDelta,
    ahtB: vb ? hb * 60 / vb : NaN, ahtA: va ? ha * 60 / va : NaN, shareSum: sum(c.reasons.rows.map(r => nz(r.sh))), fdShare: sum(c.reasons.rows.filter(r => r.fd).map(r => nz(r.sh))), used,
    monthsNatural: isFinite(leaversM) && leaversM > 0 ? (fteB - fteA) / leaversM : NaN};
}
function autoRes() {
  const a = autoCalc();
  const k = (l, v, s) => `<div class="kpi"><div class="l">${l}</div><div class="v num">${v}</div><div class="s">${s || ''}</div></div>`;
  return `<div class="kpis">
    ${k(L('必要人数（FTE）', 'Required FTE'), `${fx(a.fteB, 1)} → ${fx(a.fteA, 1)}`, `<span class="up">−${fx(a.fteB - a.fteA, 1)}${L('人', '')}</span>`)}
    ${k(L('月間の対応件数', 'Monthly handled'), `${fx(a.vb)} → ${fx(a.va)}`, `−${pc(a.vb ? (1 - a.va / a.vb) * 100 : NaN)}`)}
    ${k(L('平均AHT', 'Avg AHT'), `${fx(a.ahtB, 1)} → ${fx(a.ahtA, 1)}`, L('分', 'min'))}
    ${isFinite(a.ag) ? k(L('今のオペレーターとの差', 'Gap vs current agents'), `${a.gapB > 0 ? '−' : '+'}${fx(Math.abs(a.gapB), 1)} → ${a.gapA > 0 ? '−' : '+'}${fx(Math.abs(a.gapA), 1)}`, L('現在 ', 'now ') + fx(a.ag, 1) + L('人（−は不足）', ' (− = short)')) : ''}
    ${k(L('年間の効果（運用費控除後）', 'Annual net benefit'), man(a.save), L('必要人数の減少分の人件費 ', 'Avoided labor ') + man(a.gross * 12) + L(' − 運用費 ', ' − run cost ') + man(a.mon * 12))}
    ${isFinite(a.payDelta) ? k(L('今の人件費からの増減（年）', 'Change vs current payroll (yr)'), (a.payDelta > 0 ? '+' : '−') + man(Math.abs(a.payDelta)), a.payDelta > 0 ? L('SLを満たすにはまだ増員が必要', 'Still need hires to meet SL') : L('今より減らせる', 'Below current payroll')) : ''}
    ${k(L('初期投資', 'Initial investment'), man(a.init), L('回収 ', 'Payback ') + (isFinite(a.payback) ? fx(a.payback, 1) + L('か月', ' mo') : '—'))}
    ${k(L('3年ROI', '3-yr ROI'), pc(a.roi3, 0), isFinite(a.monthsNatural) ? L('自然減で約', '≈') + fx(a.monthsNatural, 0) + L('か月で到達', ' months via attrition') : '')}
  </div>
  <p class="note">${L('必要人数はサービスレベルを満たす人数（稼働率とシュリンケージから計算）。効果には「人を増やさずに済む分（採用回避）」を含みます。今の人件費との差は別に表示しています。', 'Required FTE meets the service level. Benefit includes avoided hiring; the change vs current payroll is shown separately.')}</p>
  ${Math.abs(a.shareSum - 100) > .5 ? `<p class="note" style="color:var(--warn)">${L('構成比の合計が', 'Shares add up to ')}${fx(a.shareSum, 1)}%${L('です。100%にそろえてください。', '. Make them total 100%.')}</p>` : ''}
  <div class="g2" style="margin-top:14px"><div><h4>${L('用件別の必要人数（前→後）', 'FTE by reason (before → after)')}</h4>${bars(a.rows.flatMap(x => [{l: x.r.n, v: x.hb, cls: 'b', txt: fx(x.hb / (a.hb / (a.fteB || 1)), 1)}, {l: '', v: x.ha, txt: fx(x.ha / (a.hb / (a.fteB || 1)), 1)}]), Math.max(...a.rows.map(x => x.hb)))}
    <div class="legend" style="margin-top:6px"><span><i style="background:#3a4658"></i>${L('現状', 'Now')}</span><span><i style="background:var(--acc)"></i>${L('打ち手の後', 'After')}</span></div></div>
    <div><h4>${L('なくすべき問い合わせ', 'Failure demand')}</h4><div class="kpi"><div class="v num">${pc(a.fdShare, 0)}</div><div class="s">${L('状況確認・再連絡・自社起因の問い合わせの構成比。ここは自動化の前に「発生させない」ことを考える。', 'Status checks, repeats and self-inflicted contacts: prevent before automating.')}</div></div>
    ${TPL[C.industry]?.note ? `<p class="note" style="margin-top:10px">⚠ ${esc(TPL[C.industry].note)}</p>` : ''}</div></div>`;
}
reg({
  id: 'automation', ja: '呼量削減・AI自動化', en: 'Deflection & AI ROI',
  view() {
    const scn = [L('保守', 'Conservative'), L('標準', 'Base'), L('積極', 'Aggressive')], a = autoCalc();
    const lopts = Object.entries(LEVERS).map(([k, v]) => [k, L(v.ja, v.en)]);
    return `<div class="hdr"><h2>${L('呼量削減・AI自動化のROI', 'Contact reduction & AI automation ROI')}</h2><span class="sp"></span>${fld('reasons.scn', L('シナリオ', 'Scenario'), {t: 'sel', opts: scn.map((s, i) => [i, s])})}</div>${discl('calc')}
    <p class="lead">${L('問い合わせ理由ごとに打ち手を選ぶと、減る件数と短くなるAHTから必要人数と投資対効果を出します。効果の幅はヒアリングシートC-3の目安（保守・標準・積極）。上書きもできます。', 'Pick a lever per contact reason to see volume and AHT impact, staffing and ROI. Effect ranges follow your playbook (C-3); override any cell.')}</p>
    <div class="card"><div class="fg">${fld('vol.month', L('月間呼量', 'Monthly volume'), {t: 'num', unit: L('件', '')})}${fld('vol.agents', L('今のオペレーター（FTE）', 'Current agents (FTE)'), {t: 'num', unit: L('人', '')})}${fld('vol.shrink', L('シュリンケージ', 'Shrinkage'), {t: 'num', unit: '%'})}${fld('vol.occT', L('目標稼働率', 'Target occupancy'), {t: 'num', unit: '%'})}${fld('vol.hpf', L('1人の月間勤務', 'Paid hrs / FTE'), {t: 'num', unit: L('時間', 'h')})}${fld('vol.fte', L('1人の月額人件費', 'Cost / FTE / month'), {t: 'num', unit: L('円', 'JPY')})}</div></div>
    <div class="card scroll"><table><thead><tr><th style="min-width:200px">${L('問い合わせ理由', 'Reason')}</th><th>${L('構成比%', 'Share %')}</th><th>${L('AHT分', 'AHT min')}</th><th title="${L('なくすべき問い合わせ', 'Failure demand')}">${L('なくすべき', 'Failure')}</th><th style="min-width:190px">${L('打ち手', 'Lever')}</th><th>${L('削減%', 'Deflect %')}</th><th>${L('AHT短縮%', 'AHT cut %')}</th><th class="r">${L('月件数', 'Vol/mo')}</th><th class="r">${L('後', 'After')}</th><th></th></tr></thead>
    <tbody>${C.reasons.rows.map((r, i) => { const x = a.rows[i]; return `<tr><td>${cin(`reasons.rows.${i}.n`, {lab: 'reason'})}</td><td>${cin(`reasons.rows.${i}.sh`, {t: 'num', w: '64px'})}</td><td>${cin(`reasons.rows.${i}.aht`, {t: 'num', w: '64px'})}</td><td style="text-align:center">${cin(`reasons.rows.${i}.fd`, {t: 'chk', lab: 'failure demand'})}</td><td>${cin(`reasons.rows.${i}.lv`, {t: 'sel', opts: lopts})}</td>
      <td><input type="text" inputmode="decimal" data-k="reasons.rows.${i}.dfl" data-t="num" value="${esc(r.dfl ?? '')}" placeholder="${x.dfl}" style="width:60px"></td><td><input type="text" inputmode="decimal" data-k="reasons.rows.${i}.cut" data-t="num" value="${esc(r.cut ?? '')}" placeholder="${x.cut}" style="width:60px"></td>
      <td class="r num" id="ar_vb_${i}">${fx(x.vb)}</td><td class="r num" id="ar_va_${i}">${fx(x.va)}</td><td><button class="btn sm ghost" data-del="${i}" aria-label="delete">×</button></td></tr>`; }).join('')}</tbody></table>
    <div class="row" style="margin-top:10px"><button class="btn sm" id="arAdd">＋ ${L('行を追加', 'Add row')}</button><button class="btn sm ghost" id="arTpl">${L('業種テンプレートに戻す', 'Reset to template')}</button><span class="note">${L('空欄の削減%・AHT短縮%はシナリオの目安（薄い数字）を使います。', 'Blank cells use the scenario default shown in grey.')}</span></div></div>
    <div class="card" id="arRes">${autoRes()}</div>
    <div class="card" id="arWhy">${roiWhy(a)}</div>
    <div class="card"><h3>${L('打ち手の費用', 'Lever costs')}</h3><p class="note">${L('「経験値」はAlexの実績（EC・SaaS）、「相場」は公開情報から出した値、「仮」は目安です。見積もりが出たら置き換えてください。この案件だけの値は欄に直接入れます。', '“Experience” = Alex’s own track record (EC, SaaS); “placeholder” = rough guide. Replace with quotes; values typed here apply to this case only.')}</p>
      <div class="scroll"><table><thead><tr><th>${L('打ち手', 'Lever')}</th><th>${L('初期費用（円）', 'Initial (JPY)')}</th><th>${L('月額（円）', 'Monthly (JPY)')}</th></tr></thead><tbody>${a.used.map(k => { const lc = levCost(k); const srcTag = srcPill(leverOf(k, C).src); return `<tr><td>${esc(L(LEVERS[k].ja, LEVERS[k].en))}${srcTag}</td><td><input type="text" inputmode="decimal" data-k="reasons.inv.${k}.init" data-t="num" value="${esc(C.reasons.inv?.[k]?.init ?? '')}" placeholder="${lc.init}"></td><td><input type="text" inputmode="decimal" data-k="reasons.inv.${k}.mon" data-t="num" value="${esc(C.reasons.inv?.[k]?.mon ?? '')}" placeholder="${lc.mon}"></td></tr>`; }).join('') || `<tr><td colspan="3" class="note">${L('打ち手を選ぶと表示されます', 'Choose levers above')}</td></tr>`}</tbody></table></div></div>
    <div class="card"><div class="row"><button class="btn ai" id="arAI">✦ ${L('自動化ロードマップをAIで作る', 'Draft an automation roadmap with AI')}</button></div><div id="arAIBox" class="aiBox" hidden></div></div>`;
  },
  after() {
    $('f_reasons_scn').dataset.rerender = '';
    document.querySelectorAll('[data-k$=".lv"]').forEach(e => e.dataset.rerender = '');
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { C.reasons.rows.splice(+b.dataset.del, 1); touch(); render(); });
    $('arAdd').onclick = () => { C.reasons.rows.push({n: L('新しい理由', 'New reason'), sh: 0, aht: 8, fd: false, lv: 'none', dfl: null, cut: null}); touch(); render(); };
    $('arTpl').onclick = () => dlg(L('テンプレートに戻しますか', 'Reset to template?'), `<p>${L('問い合わせ理由の表を業種テンプレートの初期値に置き換えます。', 'Replaces the table with the template defaults.')}</p>`, [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('戻す', 'Reset'), cls: 'pri', fn: () => { C.reasons.rows = blankCase(C.industry).reasons.rows; touch(); render(); }}]);
    $('arAI').onclick = () => aiInline('arAIBox', '呼量削減・自動化の試算をもとに、導入ロードマップ（0〜3か月／3〜6か月／6〜12か月）を書いてください。各段階で、対象の用件、打ち手、期待効果（件数・AHT・人数）、前提条件、リスクと対策。最後に、人員の減らし方（自然減のペース）と、経営に説明する一文。業種固有の注意点も入れてください。');
  },
  upd(p) {
    if (/\.lv$/.test(p)) return;
    const a = autoCalc(); a.rows.forEach((x, i) => { if ($('ar_vb_' + i)) { $('ar_vb_' + i).textContent = fx(x.vb); $('ar_va_' + i).textContent = fx(x.va); } });
    $('arRes').innerHTML = autoRes(); if ($('arWhy')) $('arWhy').innerHTML = roiWhy(a);
  },
  ai: () => [{ja: '自動化ロードマップ', en: 'Automation roadmap', p: '呼量削減・自動化の試算から、0〜3か月／3〜6か月／6〜12か月のロードマップと、経営向けの説明を書いてください。'},
    {ja: '「なくすべき問い合わせ」の削り方', en: 'How to remove failure demand', p: '「なくすべき問い合わせ」に印の付いた用件について、自動化の前に発生そのものを減らす方法（案内文、通知、手続きの見直し、他部署への依頼）を具体的に挙げてください。'}]
});
