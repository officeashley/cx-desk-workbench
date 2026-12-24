'use strict';
/* Playbook: Alex's standards that drive status, actions and AI */
function pbIn(path, v, w = '70px') { return `<input type="text" data-pb="${path}" value="${esc(Array.isArray(v) ? v.join('-') : v)}" style="width:${w}" aria-label="${esc(path)}">`; }
function pbList(key, rows = 6) { return `<textarea data-pbl="${key}" rows="${rows}">${esc((ST.pb[key] || []).join('\n'))}</textarea>`; }
reg({
  id: 'playbook', ja: 'プレイブック', en: 'Playbook',
  view() {
    const P = ST.pb, dirL = {hi: L('高いほど良い', 'higher better'), lo: L('低いほど良い', 'lower better'), band: L('範囲内が良い', 'within band'), rel: L('目標との差%', '% off target')};
    return `<div class="hdr"><h2>${L('プレイブック', 'Playbook')}</h2><span class="sp"></span><button class="btn ghost" id="pbReset">${L('初期値に戻す', 'Reset to defaults')}</button></div>
    <p class="lead">${L('あなたの判定基準と型です。KPIの判定、当日運用の打ち手、AIの書き方はすべてここに従います。初期値はヒアリングシートの回答（A〜I章）から作っています。変更はすべての案件に効きます。', 'Your standards. Status chips, intraday actions and the AI all follow this. Defaults come from your hearing sheet. Changes apply to every case.')}</p>
    <div class="card"><h3>${L('KPIの判定基準', 'KPI thresholds')}</h3><p class="note">${L('一部は案件の条件で上書きします。保険：AHTは目標の＋10%／＋25%（上振れだけを見る）、転送率8%／15%。派遣・契約社員が中心の案件：離職率30%／45%（案件ハブで設定）。それ以外のAHTは目標の±10%／±20%で、短すぎても注意になります。範囲は「80-88」の形で入力。アウトバウンド（架電数・接続率・アポ率・来場率など）とメールの基準は、業界の目安から置いた初期値です。クライアントの実績が出たら直してください。', 'Some are overridden per case. Insurance: AHT +10%/+25% (overruns only), transfer 8/15. Mostly temp/contract staff: attrition 30/45 (set on the case hub). Other AHT: ±10%/±20%, so too short is flagged too. Bands as “80-88”. Outbound (dials, connect, appointment, show rates) and email thresholds are starting guides; adjust them to the client’s history.')}</p>
      <div class="scroll"><table><thead><tr><th>KPI</th><th>${L('考え方', 'Rule')}</th><th>${L('良い', 'Good')}</th><th>${L('注意まで', 'Watch up to')}</th></tr></thead><tbody>${KPI_DEF.filter(d => P.th[d.k]).map(d => { const t = P.th[d.k]; return `<tr><td>${esc(L(d.ja, d.en))}</td><td class="note">${dirL[t.dir]}</td><td>${pbIn('th.' + d.k + '.good', t.good)}</td><td>${pbIn('th.' + d.k + '.warn', t.warn)}</td></tr>`; }).join('')}</tbody></table></div></div>
    <div class="card"><h3>${L('方針（AIはこれに必ず従います）', 'Principles (the AI always follows these)')}</h3><p class="note">${L('1行に1つ。', 'One per line.')}</p>${pbList('principles', 10)}</div>
    <div class="g2"><div class="card"><h3>${L('効いた打ち手', 'Plays that work')}</h3>${pbList('plays', 8)}</div><div class="card"><h3>${L('落とし穴', 'Pitfalls')}</h3>${pbList('pits', 8)}</div></div>
    <div class="card"><h3>${L('改善実績（提案の根拠）', 'Track record (evidence for proposals)')}</h3><p class="note">${L('AIは提案やレポートで、この実績を根拠として引用します。会社名は出しません。', 'The AI cites these as evidence in proposals and reports, without company names.')}</p>
      <div class="scroll"><table><thead><tr><th style="min-width:180px">${L('業種・規模', 'Segment')}</th><th style="min-width:240px">${L('課題', 'Issues')}</th><th style="min-width:300px">${L('打ち手', 'Actions')}</th><th>${L('期間', 'Period')}</th><th style="min-width:200px">${L('結果', 'Results')}</th></tr></thead>
      <tbody>${(P.cases || []).map((c, i) => `<tr><td><textarea data-pbt="cases.${i}.seg" rows="3">${esc(c.seg)}</textarea></td><td><textarea data-pbt="cases.${i}.iss" rows="3">${esc(c.iss)}</textarea></td><td><textarea data-pbt="cases.${i}.act" rows="3">${esc(c.act)}</textarea></td><td>${pbIn('cases.' + i + '.per', c.per, '72px')}</td><td><textarea data-pbt="cases.${i}.kpi" rows="3">${esc(c.kpi)}</textarea></td></tr>`).join('')}</tbody></table></div>
      <button class="btn sm" id="pbCaseAdd" style="margin-top:8px">＋ ${L('実績を追加', 'Add case')}</button></div>
    <div class="card"><h3>${L('研修の知見', 'Training know-how')}</h3><p class="note">${L('トレーニングの提案とAIの回答に使います。1行に1つ。', 'Used in training proposals and AI answers. One per line.')}</p>
      <div class="fg" style="grid-template-columns:1fr"><label class="fld"><span>${L('経験', 'Experience')}</span><input type="text" data-pbs="train.exp" value="${esc(P.train?.exp || '')}"></label></div>
      <div class="g3"><div><h4>${L('効いた研修', 'What worked')}</h4><textarea data-pbl2="train.worked" rows="4">${esc((P.train?.worked || []).join('\n'))}</textarea></div><div><h4>${L('新人がつまずく点', 'Where new hires struggle')}</h4><textarea data-pbl2="train.stumble" rows="4">${esc((P.train?.stumble || []).join('\n'))}</textarea></div><div><h4>${L('教材', 'Materials')}</h4><textarea data-pbl2="train.mat" rows="4">${esc((P.train?.mat || []).join('\n'))}</textarea></div></div></div>
    <div class="g3"><div class="card"><h3>${L('現場で必ず見る点', 'On-site checks')}</h3>${pbList('site', 8)}</div><div class="card"><h3>${L('聞き取りで必ず聞く質問', 'Interview questions')}</h3>${pbList('itv', 8)}</div><div class="card"><h3>${L('必ず出すデータ', 'Data to request')}</h3>${pbList('data', 8)}</div></div>
    <div class="g2"><div class="card"><h3>${L('当日運用：しきい値を超えたときの打ち手（順番）', 'Intraday: actions in order')}</h3>${pbList('rtaActs', 6)}<h4 style="margin-top:12px">${L('人が余っているとき', 'When overstaffed')}</h4>${pbList('rtaIdle', 4)}</div>
      <div class="card"><h3>${L('当日運用：しきい値（注意-対応）', 'Intraday thresholds (watch-act)')}</h3><table><tbody>${[['queuePct', '待ち呼（在席比%）', 'Queue (% of agents)'], ['wait', '最長待ち（秒）', 'Longest wait (s)'], ['slDrop', '30分SLの目標割れ（pt）', 'Interval SL below target (pt)'], ['fcErr', '予測との差（%）', 'Forecast error (%)'], ['staffGap', '計画との人数差（%）', 'Staff short of plan (%)']].map(([k, ja, en]) => `<tr><td>${L(ja, en)}</td><td>${pbIn('rta.' + k, P.rta[k], '90px')}</td></tr>`).join('')}</tbody></table>
      <h4 style="margin-top:12px">${L('会議体', 'Meeting cadence')}</h4><ul class="cl">${P.meet.map(m => `<li><b style="min-width:140px">${esc(m.n)}</b><span class="note">${esc(m.d)}</span></li>`).join('')}</ul></div></div>`;
  },
  after() {
    const main = $('main');
    main.oninput = e => {
      const t = e.target;
      if (t.dataset.pb && typeof dget(ST.pb, t.dataset.pb) === 'string') { dset(ST.pb, t.dataset.pb, t.value); savePB(); return; }
      if (t.dataset.pb) { const p = t.dataset.pb, cur = dget(ST.pb, p); let v;
        if (Array.isArray(cur)) { const m = t.value.split(/[-〜~]/).map(num); if (m.length !== 2 || !m.every(isFinite)) return; v = m; } else { v = num(t.value); if (!isFinite(v)) return; }
        dset(ST.pb, p, v); savePB(); }
      if (t.dataset.pbl) { ST.pb[t.dataset.pbl] = t.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean); savePB(); }
      if (t.dataset.pbl2) { dset(ST.pb, t.dataset.pbl2, t.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean)); savePB(); }
      if (t.dataset.pbt || t.dataset.pbs) { dset(ST.pb, t.dataset.pbt || t.dataset.pbs, t.value); savePB(); }
    };
    $('pbCaseAdd').onclick = () => { ST.pb.cases = ST.pb.cases || []; ST.pb.cases.push({id: 'c' + uid(), seg: '', per: '', iss: '', act: '', kpi: ''}); savePB(); render(); };
    $('pbReset').onclick = () => dlg(L('初期値に戻しますか', 'Reset playbook?'), `<p>${L('プレイブックをヒアリングシートの初期値に戻します。編集した内容は消えます。', 'Restores defaults; your edits are lost.')}</p>`, [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('戻す', 'Reset'), cls: 'bad', fn: () => { ST.pb = clone(PB_DEFAULT); savePB(); render(); }}]);
  },
  ai: () => [{ja: 'プレイブックの抜け漏れ点検', en: 'Review playbook gaps', p: 'このプレイブック（方針・判定基準）を、コールセンター改善コンサルの標準と照らして、抜けている観点や矛盾を指摘し、追加すべき方針を5つ提案してください。', extra: () => '# プレイブック\n' + JSON.stringify({th: ST.pb.th, plays: ST.pb.plays, pits: ST.pb.pits}).slice(0, 3000)}]
});
