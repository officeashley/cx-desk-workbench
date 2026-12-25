'use strict';
/* Outsourcing (BPO) comparison: TCO, SLA set, transition plan, RFP scoring */
const RFP_W = [['品質と実績', 'Quality & track record', 30], ['体制と定着率', 'Staffing & retention', 20], ['セキュリティ', 'Security', 20], ['価格', 'Price', 20], ['改善提案力', 'Improvement capability', 10]];
const SLA_SET = [['sl', 'サービスレベル：電話は80%を20秒以内（月次）、放棄率5%以下', 'SL 80/20 monthly, abandon ≤ 5%'], ['mail', 'メールは24時間以内に90%返信、チャットは60秒以内に80%応答', 'Email 90% in 24h; chat 80% in 60s'], ['qa', 'QAの平均85点以上。重大ミス（誤案内・個人情報の誤送付）は月0件', 'QA ≥ 85; zero critical errors'], ['rep', '日次の速報、週次報告、月次の報告会', 'Daily flash, weekly report, monthly review'], ['pen', '未達の翌月に改善計画。大きく外れた月は月額の2〜5%を減額', 'Improvement plan; 2–5% credit on major misses'], ['bon', '目標を大きく上回ったら月額の2〜5%を加算', '2–5% bonus on major over-achievement'], ['def', '重大ミスの定義を契約書に書く', 'Define critical errors in the contract']];
/* email industries: the email part of the SLA in more detail */
const SLA_EM = [['erl', 'メールは受付から24時間以内に90%以上返信（月次）。期限切れの未返信は常に20件以下', 'Emails: 90%+ answered within 24 hours (monthly); overdue backlog always 20 or fewer'], ['eqa', 'メールの品質評価（結論先頭・手順・期日・ポリシーどおりの案内）を月に1人10件以上', 'Email QA (answer first, steps, dates, policy-accurate) 10+ per agent a month'], ['pol', 'ポリシー（返品・返金・補償）の変更は当日中に反映し、確認テストの結果を報告', 'Policy changes (returns, refunds, compensation) applied the same day, with quiz results reported']];
const TRANS = [['要件定義', 'Requirements', 2, 4], ['採用', 'Hiring', 4, 6], ['研修', 'Training', 3, 4], ['並行稼働', 'Parallel run', 2, 4], ['本稼働の判定', 'Go-live decision', 0.2, 0.2], ['安定化', 'Stabilization', 9, 13]];
/* outbound: vendors are paid per hour or per appointment, and the SLA is about dial productivity, appointment quality and solicitation rules */
const SLA_OB = [['dph', '1人1時間あたりの架電数と稼働時間（日次報告）', 'Dials per agent-hour and paid hours (daily)'], ['appt', 'アポの定義（本人の関心・日程・同伴者の確認）と、来場しなかったアポの扱い（成果報酬の対象外など）', 'Appointment definition (interest, date, companion) and how no-shows are treated'],
  ['law', '特定商取引法の順守：名乗りと勧誘目的の明示、再勧誘の禁止、録音の全件保存と抜き取り確認', 'Solicitation law: name and purpose up front, no re-solicitation, record every call and spot-check'],
  ['dnc', '架電停止の依頼は当日中に架電禁止リストへ反映し、委託元と共有', 'Do-not-call requests added to the list the same day and shared'], ['list', 'リストの入手元・利用目的の確認と、契約終了時のリストの返却・消去', 'List source and purpose checked; lists returned or deleted at the end'],
  ['rep', '日次の速報（架電・本人接続・アポ）、週次報告、月次の報告会', 'Daily flash (dials, RPC, appointments), weekly report, monthly review'], ['pen', '苦情・ルール違反の月は減額、来場率の目標を上回ったら加算', 'Credits for complaints or rule breaches; bonus above the show-rate target']];
function bpoCalc(c = C) {
  const b = c.bpo, ft = nz(b.ft), mg = 1 + nz(b.mgmt) / 100;
  const inM = ft * nz(b.fte) + (nz(b.svr) ? ft / nz(b.svr) : 0) * nz(b.svc) + nz(b.seats) * nz(b.fac);
  const em = indT(c).email ? nz(b.evol) * nz(b.ecpc) : 0; /* email industries: emails priced per email on top of calls */
  const hrM = ft * nz(b.hrs) * nz(b.hr) * mg, seatM = nz(b.seats) * nz(b.seat), cpcM = (nz(b.vol) * nz(b.cpc) + em) * mg, part = nz(b.part) / 100;
  const partM = inM * (1 - part) + (nz(b.vol) * nz(b.cpc) + em) * part * mg;
  return {inM, hrM, seatM, cpcM, partM, in3: inM * 36, hr3: hrM * 36 + nz(b.init), seat3: seatM * 36 + nz(b.init), cpc3: cpcM * 36 + nz(b.init), part3: partM * 36 + nz(b.init) * .5};
}
function bpoRes() {
  const r = bpoCalc(), items = [[L('自社運営', 'In-house'), r.inM, r.in3], [L('時間単価', 'Hourly'), r.hrM, r.hr3], [L('席単価', 'Per seat'), r.seatM, r.seat3], [isOb() ? L('成果報酬（1アポあたり）', 'Per appointment') : L('件数単価', 'Per contact'), r.cpcM, r.cpc3], [L('一部委託（あふれ）', 'Partial (overflow)'), r.partM, r.part3]];
  const min = Math.min(...items.map(i => i[2]).filter(v => v > 0));
  return `<div class="scroll"><table><thead><tr><th>${L('方式', 'Model')}</th><th class="r">${L('月額', 'Monthly')}</th><th class="r">${L('3年総額', '3-yr total')}</th><th class="r">${L('自社比', 'vs in-house')}</th></tr></thead><tbody>${items.map(([n, m, t]) => `<tr${t === min ? ' style="color:var(--ok)"' : ''}><td>${n}</td><td class="r num">${man(m)}</td><td class="r num">${man(t)}</td><td class="r num">${r.in3 ? pc((t / r.in3 - 1) * 100, 0) : '–'}</td></tr>`).join('')}</tbody></table></div>
  <div style="margin-top:12px">${bars(items.map(([n, , t]) => ({l: n, v: t, cls: t === min ? 'ok' : '', txt: man(t)})))}</div>
  <p class="note">${L('委託の3年総額には初期費用を含みます（一部委託は半額で試算）。管理費は時間単価と件数単価に上乗せ。単価の初期値は市場相場の中間（席単価 月20万〜50万円、件数単価 150〜600円：PRONIアイミツ、2026年6月更新）。相場の単価は管理費込みなので管理費は0%。保険など専門性が高い業務は上限寄りで見てください。', 'Vendor totals include initial cost (half for partial). Default rates are mid-market (seat 200–500k JPY/month, 150–600 JPY per contact; PRONI imitsu, June 2026). Market rates include management, so the fee is 0%. Use the upper end for specialized work such as insurance.')}</p>`;
}
function rfpRes() {
  const tw = sum(RFP_W.map(w => w[2]));
  return C.bpo.vend.map(v => ({n: v.n, s: sum(v.s.map((x, i) => nz(x) * RFP_W[i][2])) / (5 * tw) * 100})).sort((a, b) => b.s - a.s).map((v, i) => `<div class="bar"><span>${i === 0 ? '★ ' : ''}${esc(v.n)}</span><span class="t"><i class="${i === 0 ? 'ok' : ''}" style="width:${v.s}%"></i></span><span class="num">${fx(v.s, 0)}${L('点', '')}</span></div>`).join('');
}
reg({
  id: 'bpo', ja: '委託比較', en: 'Outsourcing',
  view() {
    const b = C.bpo; let w = 0;
    return `<div class="hdr"><h2>${L('委託比較（BPO）', 'Outsourcing comparison')}</h2></div>${discl('calc')}
    <p class="lead">${L('自社運営と委託の3年総額、SLAの標準セット、立ち上げ工程、RFPの評価をまとめます。自社運営の案件でも「あふれ呼だけ委託」を比較案として出せます。', 'Compare in-house vs vendor 3-year cost, SLA set, transition plan and RFP scoring.')}</p>
    <div class="g2"><div class="card"><h3>${L('自社運営', 'In-house')}</h3><div class="fg">${fld('bpo.ft', L('オペレーター（FTE）', 'Agents (FTE)'), {t: 'num', unit: L('人', '')})}${fld('bpo.fte', L('1人の月額人件費', 'Cost / FTE / month'), {t: 'num', unit: L('円', 'JPY')})}${fld('bpo.svr', L('SV1人あたりの人数', 'Agents per SV'), {t: 'num', unit: L('人', '')})}${fld('bpo.svc', L('SVの月額人件費', 'SV monthly cost'), {t: 'num', unit: L('円', 'JPY')})}${fld('bpo.seats', L('席数', 'Seats'), {t: 'num'})}${fld('bpo.fac', L('1席の設備・システム/月', 'Facility & systems / seat'), {t: 'num', unit: L('円', 'JPY')})}</div><details class="note" style="margin-top:8px"><summary>${L('初期値の根拠（相場）', 'Basis of defaults (market)')}</summary><ul class="cl" style="margin-top:6px">${['fte', 'svr', 'svc', 'fac'].map(k => `<li>${esc(L(COST_BASIS[k].ja, COST_BASIS[k].en))}</li>`).join('')}</ul></details></div>
      <div class="card"><h3>${L('委託の条件（初期値は市場相場）', 'Vendor terms (defaults = market rates)')}</h3><div class="fg">${fld('bpo.hr', L('時間単価', 'Hourly rate'), {t: 'num', unit: L('円', 'JPY')})}${fld('bpo.hrs', L('1人の月間稼働', 'Paid hrs / FTE'), {t: 'num', unit: L('時間', 'h')})}${fld('bpo.seat', L('席単価/月', 'Seat price / month'), {t: 'num', unit: L('円', 'JPY')})}${fld('bpo.cpc', isOb() ? L('成果報酬（1アポあたり）', 'Price per appointment') : L('件数単価', 'Per-contact price'), {t: 'num', unit: L('円', 'JPY')})}${fld('bpo.vol', isOb() ? L('月間のアポ数', 'Monthly appointments') : indT().email ? L('月間の電話の対応件数', 'Monthly calls handled') : L('月間の対応件数', 'Monthly handled'), {t: 'num', unit: L('件', '')})}${indT().email ? fld('bpo.evol', L('月間のメール件数', 'Monthly emails'), {t: 'num', unit: L('件', '')}) + fld('bpo.ecpc', L('メール1件の単価', 'Price per email'), {t: 'num', unit: L('円', 'JPY')}) : ''}${fld('bpo.mgmt', L('管理費', 'Mgmt fee'), {t: 'num', unit: '%'})}${fld('bpo.init', L('初期費用', 'Initial cost'), {t: 'num', unit: L('円', 'JPY')})}${fld('bpo.part', L('一部委託の割合', 'Partial share'), {t: 'num', unit: '%'})}</div></div></div>
    <div class="card" id="bRes">${bpoRes()}</div>
    <div class="g2"><div class="card"><h3>${L('SLAの標準セット', 'Standard SLA set')}</h3><ul class="cl">${(isOb() ? SLA_OB : indT().email ? SLA_SET.concat(SLA_EM) : SLA_SET).map(([k, ja, en]) => `<li>${cin('bpo.sla.' + k, {t: 'chk', lab: ja})}<span>${esc(L(ja, en))}</span></li>`).join('')}</ul></div>
      <div class="card"><h3>${L('立ち上げ（移管）の標準工程', 'Transition plan')}</h3><p class="note">${L('全体で約', 'About ')}${fx(sum(TRANS.map(t => t[2])), 0)}〜${fx(sum(TRANS.map(t => t[3])), 0)}${L('週（仮）', ' weeks')}</p>
        ${TRANS.map(([ja, en, a, z]) => { const s = w; w += z; const tot = sum(TRANS.map(t => t[3])); return `<div class="bar"><span>${esc(L(ja, en))}</span><span class="t"><i style="left:${s / tot * 100}%;width:${Math.max(1.5, z / tot * 100)}%"></i></span><span class="num">${a === z ? '1' + L('日', 'd') : a + '–' + z + L('週', 'w')}</span></div>`; }).join('')}</div></div>
    <div class="card"><h3>${L('RFPの評価', 'RFP scoring')}</h3><div class="scroll"><table><thead><tr><th>${L('委託先', 'Vendor')}</th>${RFP_W.map(([ja, en, wt]) => `<th>${esc(L(ja, en))}<br><span class="note">${wt}${L('点', 'pts')}</span></th>`).join('')}</tr></thead><tbody>${b.vend.map((v, i) => `<tr><td>${cin(`bpo.vend.${i}.n`, {w: '150px'})}</td>${RFP_W.map((_, j) => `<td>${cin(`bpo.vend.${i}.s.${j}`, {t: 'sel', opts: [1, 2, 3, 4, 5].map(x => [x, String(x)])})}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="bars" id="rfpRes" style="margin-top:12px">${rfpRes()}</div>
      <div class="row" style="margin-top:12px"><button class="btn ai" id="bpAI">✦ ${L('委託判断メモをAIで', 'Draft a sourcing memo with AI')}</button></div><div id="bAIBox" class="aiBox" hidden></div></div>`;
  },
  after() { $('bpAI').onclick = () => aiInline('bAIBox', '委託比較の結果から、経営向けの「委託判断メモ」を書いてください。結論（自社運営／一部委託／全面委託）、3年総額の比較、委託に向く業務と社内に残す業務、SLAで必ず押さえる点、移管のリスクと対策。'); },
  upd(p) { $('bRes').innerHTML = bpoRes(); if (p.startsWith('bpo.vend')) $('rfpRes').innerHTML = rfpRes(); },
  ai: () => [{ja: '委託判断メモ', en: 'Sourcing memo', p: '委託比較から、経営向けの委託判断メモを書いてください。'}]
});
