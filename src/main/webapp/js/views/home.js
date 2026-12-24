'use strict';
/* Case hub */
const HEAD_K = ['sl', 'aht', 'fcr', 'csat', 'aban', 'attr'];
function kpiRow(d) {
  const b = num(C.kpi.base[d.k]), c = num(C.kpi.cur[d.k]), lv = judge(d.k, c);
  return `<tr><td>${esc(L(d.ja, d.en))}</td><td>${cin('kpi.base.' + d.k, {t: 'num', w: '76px', lab: 'base'})}</td><td>${cin('kpi.cur.' + d.k, {t: 'num', w: '76px', lab: 'current'})}</td><td>${cin('kpi.tgt.' + d.k, {t: 'num', w: '76px', lab: 'target'})}</td><td id="kj_${d.k}">${chip(lv)}</td><td id="kd_${d.k}" class="num r">${kdelta(d, b, c)}</td></tr>`;
}
function kdelta(d, b, c) {
  if (!isFinite(b) || !isFinite(c)) return '';
  const t = thFor(d.k); const dif = c - b; if (!dif) return '±0';
  let good = d.hi ? dif > 0 : dif < 0; if (t && t.dir === 'band') good = Math.abs(c - (t.good[0] + t.good[1]) / 2) < Math.abs(b - (t.good[0] + t.good[1]) / 2);
  return `<span class="${good ? 'up' : 'dn'}">${dif > 0 ? '+' : ''}${fx(dif, d.d ?? 1)}</span>`;
}
function stageList() {
  const s = C.sum || {}, rm = Object.values(C.rmap || {}).filter(Boolean).length;
  return [
    [L('診断', 'Diagnose'), !!s.wb], [L('改善設計', 'Design'), !!s.navi], [L('要員', 'Staffing'), !!s.wfm],
    [L('実行', 'Execute'), rm >= 6], [L('効果測定', 'Measure'), !!(C.imp.data[C.imp.metric] || []).length], [L('QBR', 'QBR'), !!(C.rep.hi || C.rep.exec)]
  ];
}
function pmHomeCard() {
  const p = pmCalc(), T = pmState().tasks, td = today();
  const hot = T.filter(t => t.status !== 'done' && dueState(t)).sort((a, b) => (a.due || '').localeCompare(b.due || '')).slice(0, 6), ms = p.ms[0];
  const row = t => `<li><span class="chip ${dueState(t) === 'over' ? 'bad' : 'warn'}">${dueState(t) === 'over' ? L('期限切れ', 'Overdue') : L('7日以内', '≤7 days')}</span> ${esc(t.title)} <span class="note">${esc(t.owner || '')} · ${esc(t.due)}</span></li>`;
  return `<div class="card"><div class="hdr"><h3 style="margin:0">${L('タスクとマイルストーン', 'Tasks & milestones')}</h3><span class="sp"></span><button class="btn sm" data-go="tasks">${L('タスク・スケジュールを開く', 'Open tasks & schedule')}</button></div>
    ${p.n ? `<p class="note" style="margin-top:4px">${L('未完了 ', 'Open ')}<b>${p.open}</b>${L('件 · 期限切れ ', ' · overdue ')}<b class="${p.over ? 'od' : ''}">${p.over}</b>${L('件 · 7日以内 ', ' · due ≤7d ')}<b>${p.soon}</b>${L('件', '')}${ms ? L(' · 次のマイルストーン：', ' · next milestone: ') + esc(ms.title) + '（' + esc(ms.due) + '）' : ''}${p.raciIss.length ? L(' · RACIの指摘 ', ' · RACI issues ') + p.raciIss.length + L('件', '') : ''}</p>
      ${hot.length ? `<ul class="cl">${hot.map(row).join('')}</ul>` : `<p class="note">${L('期限切れと7日以内の締め切りはありません。', 'Nothing overdue or due within 7 days.')}</p>`}`
    : `<p class="note">${L('この案件のタスクはまだありません。30・60・90日の進め方からタスクとスケジュールを作れます。', 'No tasks yet. You can build tasks and a schedule from the 30/60/90 plan.')}</p><button class="btn sm" id="pmHomeSeed">${L('30・60・90日をタスクにする', 'Turn 30/60/90 into tasks')}</button>`}</div>`;
}
/* after the industry changes: offer the new template's contact reasons and targets */
function indSwitch(from) {
  const T = indT(), keep = () => { C.kpi.tgt = Object.assign({}, clone(T.tgt), C.kpi.tgt); touch(); render(); };
  dlg(L('業種テンプレートに合わせますか', 'Use the new industry template?'), `<p>${L(`業種を「${esc(T.ja)}」にしました。${isOb() ? '架電の結果の表' : '問い合わせ理由の表'}と目標値も、この業種のテンプレートに置き換えますか？基準値・現在値と、ほかの入力はそのまま残ります。`, `Industry set to “${esc(T.en)}”. Replace the ${isOb() ? 'call-outcome' : 'contact-reason'} table and targets with this template? Baseline, current values and other inputs stay.`)}</p>`,
    [{t: L('今のまま（目標は足りない分だけ足す）', 'Keep (only add missing targets)'), cls: 'ghost', fn: keep},
     {t: L('置き換える', 'Replace'), cls: 'pri', fn: () => { if (typeof snapTake === 'function') snapTake('before-industry'); const b = blankCase(C.industry); C.reasons.rows = b.reasons.rows; C.kpi.tgt = clone(T.tgt); if (T.hours) C.hours = T.hours; if (!C.ob?.lists?.length) C.ob = b.ob; touch(); render(); toast(L('テンプレートに合わせました', 'Template applied')); }}]);
}
reg({
  id: 'home', ja: '案件ハブ', en: 'Case hub',
  view() {
    const d0 = daysSince(C.start), ph = d0 <= 30 ? 30 : d0 <= 60 ? 60 : 90, st = stageList(), cur = st.findIndex(x => !x[1]);
    const hk = (indT().head || HEAD_K).map(k => { const v = num(C.kpi.cur[k]), b = num(C.kpi.base[k]); return `<div class="kpi"><div class="l">${esc(kname(k))}</div><div class="v num" id="hv_${k}">${kval(k, v)}</div><div class="s" id="hs_${k}">${chip(judge(k, v))} ${isFinite(b) ? L('基準 ', 'base ') + kval(k, b) : ''}</div></div>`; }).join('');
    const tools = Object.entries(TOOLS).map(([k, t]) => { const s = C.sum?.[k]; return `<button class="card" data-go="${t.view}" style="text-align:left;cursor:pointer;margin:0"><b>${esc(L(t.ja, t.en))}</b><div class="note">${s ? L('結果を受信済み', 'Results received') + ' ✓' : L('まだ使っていません', 'Not used yet')}</div></button>`; }).join('');
    const rm = ST.pb.rmap.map((r, i) => ({...r, i}));
    return `<div class="hdr"><h2>${esc(C.name || L('（無題の案件）', '(Untitled case)'))}</h2>${C.demo ? `<span class="tag">${L('架空のデモ案件', 'Fictional demo case')}</span>` : ''}<span class="sp"></span>
      <span class="note">${esc(L((TPL[C.industry] || TPL.gen).ja, (TPL[C.industry] || TPL.gen).en))} · ${L('開始から', 'Day ')}${d0}${L('日目', '')}</span><button class="btn sm bad" id="bDel">${L('案件を削除', 'Delete case')}</button></div>
    <div class="steps" style="margin:6px 0 16px">${st.map(([n, ok], i) => `<span class="${ok ? 'done' : i === cur ? 'on' : ''}">${ok ? '✓ ' : ''}${esc(n)}</span>`).join('')}</div>
    <div class="kpis" style="margin-bottom:14px">${hk}</div>
    ${indT().note ? `<div class="card" id="indNote" style="border-left:3px solid var(--warn)"><h3 style="margin-top:0">${L('この業種の注意', 'Industry notes')}</h3><p class="note" style="margin:0">${esc(L(indT().note, indT().noteEn || indT().note))}</p></div>` : ''}
    <div class="g2 wide">
      <div class="card"><h3>${L('KPIスコアカード', 'KPI scorecard')}</h3><p class="note">${L('判定はプレイブックの基準（業種の調整込み）。AHTは目標との差で判定します。', 'Status uses your playbook thresholds (with industry overrides). AHT is judged vs. target.')}${isOb() ? L('アウトバウンドなので、サービスレベル・放棄率などの受電の指標は出していません。', ' Outbound: inbound metrics such as service level and abandonment are not shown.') : indT().email ? L('メールの期限内返信率と、期限を過ぎた未返信メールも見ます。', ' Email on-time replies and overdue backlog are included.') : ''}</p>
        <div class="scroll"><table class="kt"><thead><tr><th>KPI</th><th>${L('基準', 'Base')}</th><th>${L('現在', 'Now')}</th><th>${L('目標', 'Target')}</th><th>${L('判定', 'Status')}</th><th class="r">${L('変化', 'Δ')}</th></tr></thead><tbody>${kset().map(kpiRow).join('')}</tbody></table></div></div>
      <div>
        <div class="card"><h3>${L('案件の前提', 'Case basics')}</h3><div class="fg">
          ${fld('name', L('クライアント名', 'Client'))}${fld('industry', L('業種テンプレート', 'Industry'), {t: 'sel', opts: Object.entries(TPL).map(([k, t]) => [k, L(t.ja, t.en)])})}
          ${fld('seats', L('席数', 'Seats'), {t: 'num'})}${fld('hc', L('在籍人数', 'Headcount'), {t: 'num'})}${fld('hours', L('営業時間', 'Hours'))}${fld('start', L('支援の開始日', 'Start date'), {t: 'date'})}${fld('temp', L('派遣・契約社員が中心（離職率の判定を30%／45%にする）', 'Mostly temp/contract staff (attrition thresholds 30%/45%)'), {t: 'chk'})}
          ${fld('vol.month', lbl('vol', '月間呼量', 'Monthly volume'), {t: 'num', unit: L('件', '')})}${fld('vol.agents', L('今のオペレーター（FTE）', 'Current agents (FTE)'), {t: 'num', unit: L('人', '')})}${fld('vol.shrink', L('シュリンケージ', 'Shrinkage'), {t: 'num', unit: '%'})}${fld('vol.occT', L('目標稼働率', 'Target occupancy'), {t: 'num', unit: '%'})}${fld('vol.hpf', L('1人の月間勤務', 'Paid hrs / FTE / month'), {t: 'num', unit: L('時間', 'h')})}${fld('vol.fte', L('1人の月額人件費', 'Loaded cost / FTE / month'), {t: 'num', unit: L('円', 'JPY')})}
        </div></div>
        <div class="card"><h3>${L('ツール', 'Tools')}</h3><div class="g2">${tools}</div></div>
      </div>
    </div>
    <div class="card"><div class="hdr"><h3 style="margin:0">${L('30・60・90日の進め方', '30/60/90-day plan')}</h3><span class="sp"></span><span class="note">${L('今は', 'Now: ')}${ph}${L('日までの段階', '-day phase')}</span></div>
      <div class="g3">${[30, 60, 90].map(p => `<div><h4>${L('〜' + p + '日', 'Days ' + (p - 29) + '–' + p)}</h4><ul class="cl">${rm.filter(r => r.ph === p).map(r => `<li>${cin('rmap.' + r.i, {t: 'chk', lab: L(r.ja, r.en)})}<span style="${p === ph ? '' : 'color:var(--mute)'}">${esc(L(r.ja, r.en))}</span></li>`).join('')}</ul></div>`).join('')}</div></div>
    ${pmHomeCard()}
    <div class="g2">
      <div class="card"><h3>${L('案件メモ', 'Case notes')}</h3>${fld('notes', '', {t: 'area', rows: 5, ph: L('依頼内容、制約、関係者など', 'Ask, constraints, stakeholders')})}</div>
      <div class="card"><h3>${L('聞き取り・現場メモ', 'Interview & floor notes')}</h3>${fld('itv', '', {t: 'area', rows: 5, ph: L('【役割】発言… の形で書くと整理しやすくなります。個人名は書かないでください。', '[Role] quote… — no personal names')})}
        <div class="row" style="margin-top:8px"><button class="btn ai sm" id="aiItv">✦ ${L('メモから課題を抽出', 'Extract issues from notes')}</button></div><div id="aiItvBox" class="aiBox" hidden></div></div>
    </div>`;
  },
  after() {
    $('bDel').onclick = deleteCaseDialog;
    if ($('pmHomeSeed')) $('pmHomeSeed').onclick = () => { pmSeedRmap(); go('tasks'); };
    $('f_industry').dataset.rerender = '';
    const ind0 = C.industry; $('f_industry').addEventListener('change', () => setTimeout(() => { if (C.industry !== ind0) indSwitch(ind0); }, 0));
    $('aiItv').onclick = () => aiInline('aiItvBox', '「聞き取り・現場メモ」から課題を抽出し、領域（戦略・KPI／需要予測・シフト／人材・教育／品質／ナレッジ／システム／顧客の声／自動化）に分類してください。各課題に、根拠となる発言の要約（個人名なし）、影響するKPI、最初の一手を付けてください。最後に、追加で確かめるべき質問を3つ。', {extra: '# 聞き取り・現場メモ（ユーザーが送信を指示）\n' + (C.itv || '（なし）').slice(0, 4000), insert: {ja: '案件メモの末尾に追加', en: 'Append to notes', path: 'notes'}});
  },
  upd(p) {
    if (p.startsWith('kpi.')) { const k = p.split('.')[2], d = kdef(k), b = num(C.kpi.base[k]), c = num(C.kpi.cur[k]);
      if ($('kj_' + k)) $('kj_' + k).innerHTML = chip(judge(k, c)); if ($('kd_' + k)) $('kd_' + k).innerHTML = kdelta(d, b, c);
      if ($('hv_' + k)) { $('hv_' + k).textContent = kval(k, c); $('hs_' + k).innerHTML = chip(judge(k, c)) + ' ' + (isFinite(b) ? L('基準 ', 'base ') + kval(k, b) : ''); } }
    if (p === 'name') renderCaseSel();
    if (p === 'temp') { const y = window.scrollY; render(); window.scrollTo(0, y); }
  },
  ai: () => [
    {ja: '聞き取りメモから課題を抽出', en: 'Issues from interview notes', p: '聞き取り・現場メモから課題を抽出し、領域ごとに分類、根拠、影響するKPI、最初の一手を書いてください。', extra: () => '# 聞き取り・現場メモ（ユーザーが送信を指示）\n' + (C.itv || '（なし）').slice(0, 4000)},
    {ja: '今の段階で次にやること', en: 'Next moves for this phase', p: `支援開始から${daysSince(C.start)}日目です。プレイブックの30・60・90日の進め方と、チェック済みの項目、KPIの判定から、今週と来週にやることを優先順に5つ書いてください。`}
  ]
});
