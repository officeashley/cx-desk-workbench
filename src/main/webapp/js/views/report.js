'use strict';
/* QBR / monthly report (structure from past QBR, hearing sheet I-1) */
const REP_KPI = ['sl', 'aban', 'aht', 'fcr', 'rcr', 'tr', 'csat', 'occ', 'adh', 'abs', 'attr', 'ret90', 'sme', 'qacs', 'hold'];
function repHTML() {
  const r = C.rep, T = r.type === 'qbr' ? L('四半期ビジネスレビュー（QBR）', 'Quarterly Business Review') : L('月次レビュー（MBR）', 'Monthly Business Review');
  let no = 0; const sec = (h, b, n = true) => b ? `<h2>${n ? (++no) + '. ' : ''}${h}</h2>${b}` : '';
  const kt = `<table><thead><tr><th>KPI</th><th>${L('基準', 'Base')}</th><th>${L('現在', 'Now')}</th><th>${L('目標', 'Target')}</th><th>${L('判定', 'Status')}</th></tr></thead><tbody>${(isOb() ? kkeys() : REP_KPI.concat(indT().email ? ['erl', 'bl'] : [])).filter(k => isFinite(num(C.kpi.cur[k])) || isFinite(num(C.kpi.base[k]))).map(k => `<tr><td>${esc(kname(k))}</td><td>${kval(k, num(C.kpi.base[k]))}</td><td><b>${kval(k, num(C.kpi.cur[k]))}</b></td><td>${kval(k, num(C.kpi.tgt[k]))}</td><td>${chip(judge(k, num(C.kpi.cur[k])))}</td></tr>`).join('')}</tbody></table>`;
  const a = autoCalc(), w = C.sum?.wfm?.data, im = impCalc(), p = pplCalc(), nv = C.sum?.navi?.data, tr = C.sum?.trn?.data;
  const cap = `<ul><li>${L('呼量削減と自動化の試算：必要人数 ', 'Deflection & automation: required FTE ')}${fx(a.fteB, 1)} → ${fx(a.fteA, 1)}${L('（年間の効果 ', ' (annual benefit ')}${man(a.save)}${L('、初期投資 ', ', investment ')}${man(a.init)}）</li>${isFinite(a.ag) ? `<li>${L('今のオペレーター ', 'Current agents ')}${fx(a.ag, 1)}${L('人：打ち手の前は', ': ')}${fx(Math.abs(a.gapB), 1)}${a.gapB > 0 ? L('人不足', ' short before') : L('人余裕', ' spare before')}${L('、打ち手の後は', ', after: ')}${fx(Math.abs(a.gapA), 1)}${a.gapA > 0 ? L('人不足', ' short') : L('人余裕', ' spare')}</li>` : ''}${w ? `<li>${L('WFMプランナー：ピークの必要人数 ', 'WFM: peak agents ')}${esc(fx(num(w.agentsPeak)))}${L('人、必要FTE ', ', FTE ')}${esc(fx(num(w.fte), 1))}${L('、予測SL ', ', forecast SL ')}${esc(pc(num(w.sl)))}</li>` : ''}${isFinite(a.monthsNatural) ? `<li>${L('自然減で到達する目安：約', 'Reachable via attrition in about ')}${fx(a.monthsNatural, 0)}${L('か月（解雇はしない）', ' months (no layoffs)')}</li>` : ''}</ul>`;
  const imp = im ? `<p>${esc(kname(C.imp.metric))}：${kval(C.imp.metric, im.mb)} → ${kval(C.imp.metric, im.ma)}（${im.diff > 0 ? '+' : ''}${fx(im.diff, 1)}、σ${L('の', ' ×')}${fx(Math.abs(im.z), 1)}${L('倍', '')}）— <b>${esc(im.verdict)}</b>${isFinite(im.did) ? `${L('。差の差 ', '. Diff-in-diff ')}${fx(im.did, 1)}` : ''}</p>` : '';
  const trn = C.ppl.batches.length ? `<p>${L('入社 ', 'Hired ')}${fx(p.hired)}${L('名、初回合格率 ', ', first-pass yield ')}${pc(p.fpyPct, 0)}${L('、通過率 ', ', throughput ')}${pc(p.tput, 0)}${L('。年間の離職コスト ', '. Annual attrition cost ')}${man(p.annual)}。</p><table><thead><tr><th>${L('バッチ', 'Batch')}</th><th>${L('入社', 'Hired')}</th><th>${L('在籍', 'Active')}</th><th>${L('初回合格率', 'FPY')}</th><th>${L('通過率', 'Throughput')}</th></tr></thead><tbody>${C.ppl.batches.map(b => `<tr><td>${esc(b.n)}</td><td>${fx(nz(b.hired))}</td><td>${fx(nz(b.active))}</td><td>${pc(nz(b.active) ? nz(b.fpy) / nz(b.active) * 100 : NaN, 0)}</td><td>${pc(nz(b.hired) ? nz(b.active) / nz(b.hired) * 100 : NaN, 0)}</td></tr>`).join('')}</tbody></table>${tr ? `<p class="mute">${L('トレーニングツール：受講 ', 'Training tool: learners ')}${esc(fx(num(tr.learners)))}${L('名、修了 ', ', completed ')}${esc(fx(num(tr.completed)))}${L('名、平均点 ', ', avg ')}${esc(fx(num(tr.avg), 0))}</p>` : ''}` : '';
  const risks = (r.risks ? md(r.risks) : '') + (nv ? `<p class="mute">${L('センター課題ナビ：未完了タスク ', 'Navigator: open tasks ')}${esc(fx(num(nv.tasks?.open)))}${L('件、未対応リスク ', ', open risks ')}${esc(fx(num(nv.risks?.open)))}${L('件', '')}</p>` : '');
  return `<h1>${esc(C.name)} ${T}</h1><p class="mute">${esc(r.period || '')} · Alex CX Advisory · ${today()}</p>
    ${sec(L('エグゼクティブサマリー', 'Executive summary'), r.exec ? md(r.exec) : '', false)}
    ${sec(L('体制', 'Organization'), r.org ? md(r.org) : '')}
    ${sec(L('ハイライト／ローライト', 'Highlights / lowlights'), (r.hi ? `<h3>${L('ハイライト', 'Highlights')}</h3>${md(r.hi)}` : '') + (r.lo ? `<h3>${L('ローライト', 'Lowlights')}</h3>${md(r.lo)}` : ''))}
    ${sec(L('運用指標', 'Operational metrics'), kt)}
    ${sec(L('要員の見通し', 'Capacity outlook'), cap)}
    ${sec(L('効果測定', 'Impact'), imp)}
    ${sec(L('顧客の声（VOC）', 'Voice of the customer (VOC)'), typeof vocRepHTML === 'function' ? vocRepHTML() : '')}
    ${sec(L('研修と定着', 'Training & retention'), trn)}
    ${sec(L('課題とリスク', 'Issues & risks'), risks)}
    ${sec(L('スケジュールとタスク', 'Schedule & tasks'), pmRepHTML())}
    ${sec(L('次の期間の計画', 'Next-period plan'), r.plan ? md(r.plan) : '')}
    ${sec(L('従業員エンゲージメント', 'Employee engagement'), r.eng ? md(r.eng) : '')}<p class="mute" style="margin-top:28px;font-size:12px;border-top:1px solid #ccd5df;padding-top:8px">${L('注記：本レポートの試算（必要人数、費用、ROIなど）は、入力値と一般的な前提にもとづく目安で、結果を保証するものではありません。AIで下書きした文章は、提供者が確認したうえで掲載しています。', 'Note: estimates in this report (staffing, cost, ROI) are guides based on inputs and general assumptions and do not guarantee results. AI-drafted text has been reviewed by the provider.')}</p>`;
}
const REP_AI = {
  exec: '案件全体の数字から、経営向けのエグゼクティブサマリーを5行以内で書いてください。結論、主要KPIの変化、効いた打ち手、次期の重点、お願いしたいこと。',
  hi: 'KPIの変化と各モジュールの結果から、ハイライト（良かった点）を3〜5個、数字つきで書いてください。箇条書きのみ。',
  lo: 'KPIの判定と課題から、ローライト（悪かった点）を3〜5個、原因と対策を一言ずつ添えて書いてください。箇条書きのみ。',
  plan: '次の期間の計画を、優先順に5つ。各項目に、狙うKPIと目標値、担当（役割名）、期限の目安を付けてください。プレイブックの順番（立て直し→呼量削減と自動化→人員の最適化）を守ること。箇条書きのみ。'
};
reg({
  id: 'report', ja: 'レポート（QBR）', en: 'Report (QBR)',
  view() {
    const ta = (k, ja, en, rows = 4, ai = true) => `<div class="card"><div class="hdr"><h3 style="margin:0">${L(ja, en)}</h3><span class="sp"></span>${ai ? `<button class="btn ai sm" data-rai="${k}">✦ ${L('AIで下書き', 'Draft with AI')}</button>` : ''}</div>${fld('rep.' + k, '', {t: 'area', rows})}<div id="rai_${k}" class="aiBox" hidden></div></div>`;
    return `<div class="hdr"><h2>${L('レポート（QBR・月次）', 'Report (QBR / monthly)')}</h2><span class="sp"></span><button class="btn" id="repCopy">${L('テキストをコピー', 'Copy text')}</button><button class="btn pri" id="repDl">${L('HTMLで保存', 'Save HTML')}</button></div>
    <p class="lead">${L('過去のQBRの章立て（体制→ハイライト／ローライト→運用指標→要員→品質・研修→課題→計画→エンゲージメント）で組み立てます。数字は案件ハブと各モジュール、連携したツールから自動で入ります。', 'Built on your past QBR structure; numbers flow in from the hub, modules and linked tools.')}</p>
    <div class="g2 wide"><div>
      <div class="card"><div class="fg">${fld('rep.type', L('種類', 'Type'), {t: 'sel', opts: [['qbr', L('四半期（QBR）', 'Quarterly (QBR)')], ['mbr', L('月次（MBR）', 'Monthly (MBR)')]]})}${fld('rep.period', L('対象期間', 'Period'), {ph: L('例：2027年1〜3月', 'e.g. Jan–Mar 2027')})}</div></div>
      ${ta('exec', 'エグゼクティブサマリー', 'Executive summary', 4)}${ta('org', '体制', 'Organization', 4, false)}${ta('hi', 'ハイライト', 'Highlights')}${ta('lo', 'ローライト', 'Lowlights')}${ta('risks', '課題とリスク', 'Issues & risks', 4, false)}${ta('plan', '次の期間の計画', 'Next-period plan')}${ta('eng', '従業員エンゲージメント', 'Employee engagement', 3, false)}
    </div><div><div class="doc" id="repDoc">${repHTML()}</div></div></div>`;
  },
  after() {
    $('f_rep_type').dataset.rerender = '';
    document.querySelectorAll('[data-rai]').forEach(b => b.onclick = () => { const k = b.dataset.rai; aiInline('rai_' + k, REP_AI[k], {insert: {ja: 'この欄に入れる', en: 'Use this', path: 'rep.' + k}}); });
    $('repDl').onclick = () => { const css = [...document.querySelectorAll('link[rel=stylesheet],style')].length; const html = `<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8"><title>${esc(C.name)} QBR</title><style>body{font:15px/1.6 "Noto Sans JP",system-ui,sans-serif;background:#fff;color:#14202e;max-width:960px;margin:0 auto;padding:32px}h1{font-size:26px;color:#0b2a4a}h2{font-size:19px;color:#0b2a4a;border-bottom:2px solid #0b2a4a;padding-bottom:4px;margin-top:26px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e3e9f0}th{color:#4a5d75}.chip{display:inline-block;font-size:12px;padding:1px 8px;border-radius:999px;border:1px solid #ccc}.chip.ok{color:#11744a;border-color:#9fd8bf}.chip.warn{color:#8a5a00;border-color:#e8c77f}.chip.bad{color:#b02a2a;border-color:#efb1b1}.mute{color:#5a6b80}@media print{body{padding:0}}</style></head><body>${repHTML()}</body></html>`; saveFile(`${safeName(C.name)}_${C.rep.type}_${stamp()}.html`, html, 'text/html').then(ok => toast(ok ? L('保存しました', 'Saved') : L('保存できませんでした', 'Could not save'))); void css; };
    $('repCopy').onclick = () => navigator.clipboard?.writeText($('repDoc').innerText).then(() => toast(L('コピーしました', 'Copied')), () => toast(L('コピーできませんでした', 'Copy failed')));
  },
  upd() { $('repDoc').innerHTML = repHTML(); },
  ai: () => Object.entries(REP_AI).map(([k, p]) => ({ja: {exec: 'エグゼクティブサマリー', hi: 'ハイライト', lo: 'ローライト', plan: '次期計画'}[k], en: {exec: 'Executive summary', hi: 'Highlights', lo: 'Lowlights', plan: 'Next plan'}[k], p, insert: [{ja: 'レポートに入れる', en: 'Insert into report', path: 'rep.' + k}]}))
});
