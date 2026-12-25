'use strict';
/* Intraday management (RTA) */
function erlangSL(N, A, ahtSec, T) {
  if (N <= A) return 0; let B = 1; for (let i = 1; i <= N; i++) B = A * B / (i + A * B);
  const Pw = N * B / (N - A * (1 - B)); return clamp(1 - Pw * Math.exp(-(N - A) * T / ahtSec), 0, 1);
}
function agentsFor(calls, ahtMin, slTarget, T, iv = 30) {
  if (!(calls > 0 && ahtMin > 0)) return {N: 0, A: 0, sl: NaN};
  const A = calls * ahtMin / iv; let N = Math.max(1, Math.ceil(A)); while (N < 1000 && erlangSL(N, A, ahtMin * 60, T) < slTarget / 100) N++;
  return {N, A, sl: erlangSL(N, A, ahtMin * 60, T) * 100};
}
function rtaEval(c = C) {
  const r = c.rta.cur, t = ST.pb.rta, lv = (v, [w, b], hi) => !isFinite(v) ? 'na' : (hi ? (v >= b ? 'bad' : v >= w ? 'warn' : 'ok') : 'ok');
  const login = num(r.login), plan = num(r.plan), tgtSL = nz(c.kpi.tgt.sl) || 80;
  const qp = login > 0 ? num(r.q) / login * 100 : NaN, fe = num(r.fc) > 0 ? Math.abs(num(r.act) / num(r.fc) - 1) * 100 : NaN, sg = plan > 0 ? (1 - login / plan) * 100 : NaN, sd = tgtSL - num(r.slI);
  const acw = num(r.acw), acwLv = !isFinite(acw) ? 'na' : acw >= Math.max(3, login * .1) ? 'bad' : acw >= 1 ? 'warn' : 'ok';
  const items = [
    {k: 'q', ja: '待ち呼', en: 'Queue', v: isFinite(qp) ? `${fx(num(r.q))}${L('件', '')}（${L('在席の', '')}${pc(qp, 0)}）` : '–', lv: lv(qp, t.queuePct, 1)},
    {k: 'wait', ja: '最長待ち時間', en: 'Longest wait', v: isFinite(num(r.wait)) ? fx(num(r.wait)) + L('秒', 's') : '–', lv: lv(num(r.wait), t.wait, 1)},
    {k: 'sl', ja: '30分のSL', en: 'Interval SL', v: pc(num(r.slI), 0) + L('（目標', ' (target ') + tgtSL + '%)', lv: lv(sd, t.slDrop, 1)},
    {k: 'fc', ja: '予測との差', en: 'Forecast error', v: isFinite(fe) ? (num(r.act) >= num(r.fc) ? '+' : '−') + pc(fe, 0) : '–', lv: lv(fe, t.fcErr, 1)},
    {k: 'staff', ja: '計画との人数差', en: 'Staff vs plan', v: isFinite(sg) ? (sg > 0 ? '−' : '+') + pc(Math.abs(sg), 0) : '–', lv: lv(sg, t.staffGap, 1)},
    {k: 'acw', ja: '後処理が長い人', en: 'Long ACW', v: isFinite(acw) ? fx(acw) + L('人', '') : '–', lv: acwLv}
  ];
  const rank = {na: 0, ok: 1, warn: 2, bad: 3}, worst = items.reduce((a, i) => rank[i.lv] > rank[a] ? i.lv : a, 'na');
  const aht = num(c.kpi.cur.aht) || num(c.kpi.base.aht) || 8, need = agentsFor(num(r.act) || num(r.fc), aht, tgtSL, nz(c.vol.slSec) || 20);
  const onPhone = login - nz(r.avail) >= 0 ? login : NaN;
  return {items, lv: worst === 'na' ? 'na' : worst, need, gap: isFinite(login) ? need.N - login : NaN, onPhone};
}
function rtaActs(e) {
  if (e.lv === 'ok' && isFinite(e.gap) && e.gap < -2 && !nz(C.rta.cur.q)) return {idle: true, list: ST.pb.rtaIdle};
  if (e.lv === 'ok' || e.lv === 'na') return {idle: false, list: []};
  const n = Math.max(0, e.gap || 0), list = ST.pb.rtaActs.map((a, i) => i === 2 && n ? `${a}（${L('あと約', 'about ')}${n}${L('人が必要', ' more agents needed')}）` : a);
  return {idle: false, list: e.lv === 'warn' ? list.slice(0, 3) : list};
}
function rtaRes() {
  const e = rtaEval(), a = rtaActs(e);
  return `<div class="g2"><div><div class="kpi big" style="margin-bottom:10px"><div class="l">${L('総合判定', 'Overall')}</div><div class="v">${chip(e.lv).replace('chip', 'chip').replace('>', ' style="font-size:20px;padding:4px 14px">')}</div>
    <div class="s">${L('この30分の実績呼量・AHT・目標SLから、必要な在席人数は', 'Agents needed for this interval: ')} <b class="num">${fx(e.need.N)}${L('人', '')}</b>${isFinite(e.gap) ? `（${L('今の在席', 'logged in')} ${fx(num(C.rta.cur.login))}${L('人', '')} / ${e.gap > 0 ? L('不足 ', 'short ') + e.gap : L('余裕 ', 'spare ') + (-e.gap)}${L('人', '')}）` : ''}</div></div>
    <table><tbody>${e.items.map(i => `<tr><td>${esc(L(i.ja, i.en))}</td><td class="num">${esc(i.v)}</td><td>${chip(i.lv)}</td></tr>`).join('')}</tbody></table></div>
    <div><h4>${a.idle ? L('人が余っているときにやること', 'When overstaffed') : L('今やること（この順番で）', 'Do now (in this order)')}</h4>
    ${a.list.length ? `<ol style="padding-left:1.3em;margin:0">${a.list.map(x => `<li style="margin:6px 0">${esc(x)}</li>`).join('')}</ol>` : `<p class="note">${L('しきい値の範囲内です。', 'Within thresholds.')}</p>`}
    <p class="note" style="margin-top:10px">${L('しきい値と打ち手の順番はプレイブック（E章）で変えられます。', 'Thresholds and action order live in the playbook.')}</p></div></div>`;
}
/* ---------- email alongside the phones (industries with email): backlog, overdue, capacity to clear by close ---------- */
function rtaEmEval(c = C) {
  const r = c.rta.cur, q = num(r.mq), over = num(r.mOver), inn = num(r.mIn), ag = num(r.mAg), aht = num(r.mAht) || 7, occ = (nz(c.vol.occT) || 85) / 100;
  const [, h1] = String(c.hours || '9:00-18:00').split(/[-〜~]/).map(hm), now = hm(r.slot), rem = isFinite(h1) && isFinite(now) ? Math.max(0, (h1 - now) / 60) : NaN;
  const cap = ag > 0 ? ag * 60 / aht * occ : 0, net = cap - (isFinite(inn) ? inn : 0), clear = q > 0 ? (net > 0 ? q / net : Infinity) : 0;
  const th = thFor('bl') || {good: 20, warn: 100}, overLv = !isFinite(over) ? 'na' : over > th.warn ? 'bad' : over > th.good ? 'warn' : 'ok';
  const clearLv = !isFinite(q) ? 'na' : !isFinite(rem) ? (clear === Infinity ? 'bad' : 'ok') : clear === Infinity ? 'bad' : clear > rem ? 'warn' : 'ok';
  const need = isFinite(rem) && rem > 0 && isFinite(q) ? Math.ceil(((q || 0) + (isFinite(inn) ? inn : 0) * rem) * aht / 60 / rem / occ) : NaN;
  const items = [
    {k: 'mq', ja: '未返信のメール', en: 'Unanswered emails', v: isFinite(q) ? fx(q) + L('件', '') : '–', lv: clearLv},
    {k: 'mOver', ja: 'うち期限切れ', en: 'Overdue', v: isFinite(over) ? fx(over) + L('件', '') : '–', lv: overLv},
    {k: 'cap', ja: '1時間に返せる件数', en: 'Replies per hour', v: ag > 0 ? fx(cap) + L('件（受信 ', ' (incoming ') + (isFinite(inn) ? fx(inn) : '–') + L('件）', ')') : '–', lv: ag > 0 && isFinite(inn) ? (net > 0 ? 'ok' : 'bad') : 'na'},
    {k: 'clear', ja: '未返信がなくなるまで', en: 'Time to clear', v: !isFinite(q) ? '–' : clear === Infinity ? L('このままでは減らない', 'not falling') : fx(clear, 1) + L('時間', ' h') + (isFinite(rem) ? L('（営業終了まで ', ' (until close ') + fx(rem, 1) + L('時間）', ' h)') : ''), lv: clearLv}];
  const rank = {na: 0, ok: 1, warn: 2, bad: 3}, lv = items.reduce((a, i) => rank[i.lv] > rank[a] ? i.lv : a, 'na');
  return {items, lv, need, gap: isFinite(need) && isFinite(ag) ? need - ag : NaN, rem};
}
const EM_ACTS = ['期限切れのメールから先に、古い順に返信する', 'テンプレートで返せる用件（配送状況・返品の手順など）をまとめて返す', '電話の待ちが少ない時間は、電話担当の一部をメールに回す', '同じ用件が多いときは、先回りの通知や一斉の案内で減らす', '今日中に返せない見込みなら、自動返信で返信の目安を伝える'];
function rtaEmRes() {
  const e = rtaEmEval(), ph = rtaEval(), phoneOk = ph.lv === 'ok' || (isFinite(ph.gap) && ph.gap < 0);
  const acts = e.lv === 'ok' || e.lv === 'na' ? [] : EM_ACTS.map((a, i) => i === 2 ? (phoneOk ? a + (e.gap > 0 ? L(`（あと約${e.gap}人）`, ` (about ${e.gap} more)`) : '') : L('電話も足りないので、メールは期限切れの古い順だけに絞り、電話の山が過ぎたら戻す', 'The phones are short too: work only overdue emails, oldest first, and switch back after the phone peak')) : a);
  return `<div class="g2"><div><table><tbody>${e.items.map(i => `<tr><td>${esc(L(i.ja, i.en))}</td><td class="num">${esc(i.v)}</td><td>${chip(i.lv)}</td></tr>`).join('')}</tbody></table>
    ${isFinite(e.need) ? `<p class="note" style="margin-top:8px">${L('営業終了までに未返信をなくすには、メール担当が約', 'To clear the backlog by close you need about ')}<b>${fx(e.need)}${L('人', '')}</b>${L('必要です（今の受信ペースが続く前提）。', ' email agents (if incoming stays at this pace).')}</p>` : ''}</div>
    <div><h4>${L('メールで今やること', 'Email: do now')}</h4>${acts.length ? `<ol style="padding-left:1.3em;margin:0">${acts.map(x => `<li style="margin:6px 0">${esc(x)}</li>`).join('')}</ol>` : `<p class="note">${L('期限内に返せるペースです。', 'On pace to reply within the deadline.')}</p>`}</div></div>`;
}
const rtaEmCard = () => { const f = (k, ja, en, u) => fld('rta.cur.' + k, L(ja, en), {t: 'num', unit: u});
  return `<div class="card"><h3>${L('メールの状況（今の時点）', 'Email right now')}</h3><p class="note">${L('メールは期限内（初期値24時間）に返せばよいので、待ち呼ではなく「未返信の件数」と「返せるペース」で見ます。営業終了の時刻は案件ハブの営業時間を使います。', 'Email only has to be answered within the deadline (24 h by default), so it is tracked by backlog and reply pace, not queue. Closing time comes from the case hours.')}</p>
    <div class="fg">${f('mq', '未返信のメール', 'Unanswered emails', L('件', ''))}${f('mOver', 'うち期限切れ', 'Of which overdue', L('件', ''))}${f('mIn', 'この1時間の受信', 'Received in the last hour', L('件', ''))}${f('mAg', 'メール担当の在席', 'Email agents logged in', L('人', ''))}${f('mAht', '1件の処理時間', 'Time per email', L('分', 'min'))}</div>
    <div id="rtEm" style="margin-top:12px">${rtaEmRes()}</div></div>`; };
/* ---------- outbound intraday: pace to today's appointment target ---------- */
const OB_ACTS = ['つながりの悪いリストから、資料請求・Web問い合わせや宿泊者・会員のリストに切り替える', 'つながりにくい時間帯は、検討中・かけ直しの約束を先に消化する', 'アポ率の低い担当者の通話を聞き、断り文句への切り返しをその場でコーチする',
  'ダイヤラーの発信比率を見直す（つながったのに担当者が出られない無言電話を増やさない）', '休憩・研修をずらして、つながりやすい時間帯に人を集める', '架電停止の依頼は、その場で架電禁止リストに入れる（再勧誘の禁止）'];
const OB_IDLE = ['来場前日・前々日の確認連絡を先に進める（来場率を上げる）', 'リストの整理と架電禁止リストの照合', '通話の振り返り・ロールプレイ'];
const hm = s => { const m = String(s || '').match(/(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : NaN; };
function rtaObEval(c = C) {
  const o = c.ob || {}, [h0, h1] = String(c.hours || '11:00-20:00').split(/[-〜~]/).map(hm), now = hm(o.slot), span = h1 - h0;
  const frac = isFinite(now) && span > 0 ? clamp((now - h0) / span, 0, 1) : NaN, elapsedH = isFinite(frac) ? frac * span / 60 : NaN;
  const dials = num(o.dials), conn = num(o.conn), rpc = num(o.rpc), appt = num(o.appt), tgtA = num(o.tgtA), login = num(o.login), plan = num(o.plan);
  const exp = tgtA * frac, pace = exp > 0 ? appt / exp * 100 : NaN, connR = dials > 0 ? conn / dials * 100 : NaN, rpcR = dials > 0 ? rpc / dials * 100 : NaN, convR = rpc > 0 ? appt / rpc * 100 : NaN;
  const dph = login > 0 && elapsedH > 0 ? dials / (login * elapsedH) : NaN, sg = plan > 0 ? (1 - login / plan) * 100 : NaN, t = ST.pb.rta;
  const paceLv = !isFinite(pace) ? 'na' : pace >= 95 ? 'ok' : pace >= 80 ? 'warn' : 'bad', sgLv = !isFinite(sg) ? 'na' : sg >= t.staffGap[1] ? 'bad' : sg >= t.staffGap[0] ? 'warn' : 'ok';
  const items = [
    {k: 'pace', ja: 'アポのペース', en: 'Appointment pace', v: isFinite(pace) ? `${fx(appt)} / ${L('予定', 'expected')} ${fx(exp, 1)}（${pc(pace, 0)}）` : '–', lv: paceLv},
    {k: 'conn', ja: '接続率', en: 'Connect rate', v: pc(connR, 0), lv: judge('conn', connR, c)},
    {k: 'rpc', ja: '本人接続率', en: 'Right-party contact', v: pc(rpcR, 0), lv: judge('rpc', rpcR, c)},
    {k: 'conv', ja: 'アポ獲得率（本人接続あたり）', en: 'Appointment rate', v: pc(convR, 1), lv: judge('conv', convR, c)},
    {k: 'dph', ja: '1時間あたりの架電数（1人）', en: 'Dials per agent-hour', v: isFinite(dph) ? fx(dph, 0) + L('件', '') : '–', lv: judge('dph', dph, c)},
    {k: 'staff', ja: '計画との人数差', en: 'Staff vs plan', v: isFinite(sg) ? (sg > 0 ? '−' : '+') + pc(Math.abs(sg), 0) : '–', lv: sgLv}];
  const rank = {na: 0, ok: 1, warn: 2, bad: 3}, worst = items.reduce((a, i) => rank[i.lv] > rank[a] ? i.lv : a, 'na');
  const leftH = isFinite(now) ? Math.max(0, (h1 - now) / 60) : NaN, perAppt = (rpcR > 0 && convR > 0) ? 1 / (rpcR / 100 * convR / 100) : NaN;
  const needDph = leftH > 0 && login > 0 && isFinite(perAppt) ? Math.max(0, tgtA - appt) * perAppt / (login * leftH) : NaN;
  return {items, lv: worst, pace, needDph, perAppt, leftH, over: isFinite(pace) && pace >= 120};
}
function rtaObRes() {
  const e = rtaObEval(), acts = e.over ? OB_IDLE : e.lv === 'warn' ? OB_ACTS.slice(0, 3) : e.lv === 'bad' ? OB_ACTS : [];
  return `<div class="g2"><div><div class="kpi big" style="margin-bottom:10px"><div class="l">${L('総合判定', 'Overall')}</div><div class="v">${chip(e.lv).replace('>', ' style="font-size:20px;padding:4px 14px">')}</div>
    <div class="s">${isFinite(e.needDph) ? L('目標まで、残り時間に1人あたり1時間 ', 'To reach today’s target: ') + `<b class="num">${fx(e.needDph, 0)}</b>` + L('件の架電が必要', ' dials per agent-hour for the rest of the day') + (isFinite(e.perAppt) ? L('（今の率では1アポに約', ' (≈') + fx(e.perAppt, 0) + L('件の架電）', ' dials per appointment at today’s rates)') : '') : L('時刻・目標アポ・架電数・本人接続・アポ・在籍を入れると、目標までに必要な架電のペースを出します。', 'Enter time, target, dials, RPCs, appointments and agents to see the pace needed.')}</div></div>
    <table><tbody>${e.items.map(i => `<tr><td>${esc(L(i.ja, i.en))}</td><td class="num">${esc(i.v)}</td><td>${chip(i.lv)}</td></tr>`).join('')}</tbody></table></div>
    <div><h4>${e.over ? L('ペースが上回っているときにやること', 'When ahead of pace') : L('今やること（この順番で）', 'Do now (in this order)')}</h4>
    ${acts.length ? `<ol style="padding-left:1.3em;margin:0">${acts.map(x => `<li style="margin:6px 0">${esc(x)}</li>`).join('')}</ol>` : `<p class="note">${L('しきい値の範囲内です。', 'Within thresholds.')}</p>`}
    <p class="note" style="margin-top:10px">${L('接続率・本人接続率・アポ率・架電数の判定は、プレイブックのKPI基準に従います。', 'Connect, RPC, appointment and dial thresholds follow the playbook KPI table.')}</p></div></div>`;
}
function rtaObView() {
  const f = (k, ja, en, u) => fld('ob.' + k, L(ja, en), {t: k === 'slot' ? 'text' : 'num', unit: u}), o = C.ob;
  return `<div class="hdr"><h2>${L('当日運用（アウトバウンド）', 'Intraday (outbound)')}</h2></div>
    <p class="lead">${L('今の時刻までの架電数・接続・本人接続・アポを入れると、今日の目標アポに対するペースと、残り時間に必要な架電数、今やることを出します。営業時間は案件ハブの「営業時間」を使います。', 'Enter dials, connects, right-party contacts and appointments so far to see pace against today’s target, the dials needed for the rest of the day and what to do now. Hours come from the case hub.')}</p>
    <div class="card"><div class="fg">${f('slot', '今の時刻', 'Time now')}${f('tgtA', '今日の目標アポ', 'Today’s target', L('件', ''))}${f('appt', 'ここまでのアポ', 'Appointments so far', L('件', ''))}${f('dials', 'ここまでの架電数', 'Dials so far', L('件', ''))}${f('conn', 'つながった数', 'Connects', L('件', ''))}${f('rpc', '本人と話せた数', 'Right-party contacts', L('件', ''))}${f('login', '今の在籍', 'Agents logged in', L('人', ''))}${f('plan', '計画の人数', 'Planned agents', L('人', ''))}</div>
      <div class="row" style="margin-top:12px"><button class="btn pri" id="rtLog">${L('この時刻を記録', 'Log now')}</button><button class="btn ai" id="rtAI">✦ ${L('状況をAIで説明', 'Explain with AI')}</button></div><div id="rtAIBox" class="aiBox" hidden></div></div>
    <div class="card" id="rtRes">${rtaObRes()}</div>
    <div class="card"><div class="hdr"><h3 style="margin:0">${L('記録', 'Log')}</h3><span class="sp"></span><button class="btn sm" id="rtCsv">${L('CSVで保存', 'Save CSV')}</button><button class="btn sm ghost" id="rtClr">${L('記録を消す', 'Clear log')}</button></div>
      <div class="scroll"><table><thead><tr><th>${L('時刻', 'Time')}</th><th class="r">${L('架電', 'Dials')}</th><th class="r">${L('本人接続', 'RPC')}</th><th class="r">${L('アポ', 'Appts')}</th><th class="r">${L('目標', 'Target')}</th><th class="r">${L('在籍', 'Agents')}</th><th>${L('判定', 'Status')}</th></tr></thead>
      <tbody>${(o.log || []).map(l => `<tr><td>${esc(l.t)}</td><td class="r num">${fx(l.dials)}</td><td class="r num">${fx(l.rpc)}</td><td class="r num">${fx(l.appt)}</td><td class="r num">${fx(l.tgtA)}</td><td class="r num">${fx(l.login)}</td><td>${chip(l.lv || 'na')}</td></tr>`).join('') || `<tr><td colspan="7" class="note">${L('まだ記録がありません。', 'Nothing logged yet.')}</td></tr>`}</tbody></table></div></div>`;
}
reg({
  id: 'rta', ja: '当日運用（RTA）', en: 'Intraday (RTA)',
  view() {
    if (isOb()) return rtaObView();
    const f = (k, ja, en, u) => fld('rta.cur.' + k, L(ja, en), {t: k === 'slot' ? 'text' : 'num', unit: u});
    return `<div class="hdr"><h2>${L('当日運用（リアルタイム管理）', 'Intraday management')}</h2></div>
    <p class="lead">${L('30分ごとの数字を入れると、しきい値の判定、必要な在席人数（アーランC）、今やることを順番に出します。記録した30分は一覧に残り、翌日の予測と配置の見直しに使えます。', 'Enter the current half-hour to get threshold status, Erlang C staffing need and ordered actions. Logged intervals help tomorrow’s forecast.')}</p>
    <div class="card"><div class="fg">${f('slot', '時間帯', 'Interval')}${f('fc', '予測呼量', 'Forecast calls', L('件', ''))}${f('act', '実績呼量', 'Actual calls', L('件', ''))}${f('plan', '計画の在席', 'Planned agents', L('人', ''))}${f('login', '今の在席', 'Logged in', L('人', ''))}${f('avail', '待機中', 'Available', L('人', ''))}${f('q', '待ち呼', 'In queue', L('件', ''))}${f('wait', '最長待ち', 'Longest wait', L('秒', 's'))}${f('slI', '30分のSL', 'Interval SL', '%')}${f('acw', '後処理が基準の1.5倍超', 'ACW over 1.5×', L('人', ''))}</div>
      <div class="row" style="margin-top:12px"><button class="btn pri" id="rtLog">${L('この30分を記録', 'Log this interval')}</button><button class="btn ai" id="rtAI">✦ ${L('状況をAIで説明', 'Explain with AI')}</button></div><div id="rtAIBox" class="aiBox" hidden></div></div>
    <div class="card" id="rtRes">${rtaRes()}</div>
    ${indT().email ? rtaEmCard() : ''}
    <div class="card"><div class="hdr"><h3 style="margin:0">${L('記録', 'Log')}</h3><span class="sp"></span><button class="btn sm" id="rtCsv">${L('CSVで保存', 'Save CSV')}</button><button class="btn sm ghost" id="rtClr">${L('記録を消す', 'Clear log')}</button></div>
      <div class="scroll"><table><thead><tr><th>${L('時間帯', 'Interval')}</th><th class="r">${L('予測', 'Fcst')}</th><th class="r">${L('実績', 'Actual')}</th><th class="r">${L('差', 'Err')}</th><th class="r">${L('在席', 'Agents')}</th><th class="r">${L('待ち呼', 'Queue')}</th><th class="r">SL</th><th>${L('判定', 'Status')}</th></tr></thead>
      <tbody>${C.rta.log.map(l => `<tr><td>${esc(l.t)}</td><td class="r num">${fx(l.fc)}</td><td class="r num">${fx(l.act)}</td><td class="r num">${l.fc ? pc((l.act / l.fc - 1) * 100, 0) : '–'}</td><td class="r num">${fx(l.login)}</td><td class="r num">${fx(l.q)}</td><td class="r num">${pc(l.slI, 0)}</td><td>${chip(l.lv || 'na')}</td></tr>`).join('') || `<tr><td colspan="8" class="note">${L('まだ記録がありません', 'No entries yet')}</td></tr>`}</tbody></table></div></div>`;
  },
  after() {
    if (isOb()) {
      const o = C.ob; o.log = o.log || [];
      $('rtLog').onclick = () => { const e = rtaObEval(); o.log.push({t: o.slot, dials: num(o.dials), rpc: num(o.rpc), appt: num(o.appt), tgtA: num(o.tgtA), login: num(o.login), lv: e.lv}); touch(); render(); };
      $('rtClr').onclick = () => dlg(L('記録を消しますか', 'Clear the log?'), '', [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('消す', 'Clear'), cls: 'bad', fn: () => { o.log = []; touch(); render(); }}]);
      $('rtCsv').onclick = () => saveFile(`${safeName(C.name)}_outbound_${stamp()}.csv`, '\ufefftime,dials,rpc,appointments,target,agents,status\n' + o.log.map(l => [l.t, l.dials, l.rpc, l.appt, l.tgtA, l.login, l.lv].join(',')).join('\n'), 'text/csv');
      $('rtAI').onclick = () => aiInline('rtAIBox', 'アウトバウンドの当日運用について、今の時刻までの架電数・接続・本人接続・アポと今日の目標から、何が起きているか（原因の仮説）、今から15分以内にSVがやること、残りの時間の進め方（リストの切り替え・時間帯・コーチング）、明日のリストと配置で直すことを、短く書いてください。再勧誘の禁止など特定商取引法に反する打ち手は出さないこと。', {tier: 'default'});
      return;
    }
    $('rtLog').onclick = () => { const r = C.rta.cur, e = rtaEval(); C.rta.log.push(Object.assign({t: r.slot, fc: num(r.fc), act: num(r.act), login: num(r.login), q: num(r.q), slI: num(r.slI), lv: e.lv}, indT().email ? {mq: num(r.mq), mOver: num(r.mOver)} : {})); const m = String(r.slot || '').match(/^(\d{1,2}):(\d{2})$/); if (m) { const t = (+m[1]) * 60 + (+m[2]) + 30; r.slot = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); } touch(); render(); toast(L('記録しました', 'Logged')); };
    $('rtClr').onclick = () => dlg(L('記録を消しますか', 'Clear the log?'), '', [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('消す', 'Clear'), cls: 'bad', fn: () => { C.rta.log = []; touch(); render(); }}]);
    $('rtCsv').onclick = () => saveFile(`${safeName(C.name)}_rta_${stamp()}.csv`, '\ufeffinterval,forecast,actual,agents,queue,sl,status\n' + C.rta.log.map(l => [l.t, l.fc, l.act, l.login, l.q, l.slI, l.lv].join(',')).join('\n'), 'text/csv');
    $('rtAI').onclick = () => aiInline('rtAIBox', '当日運用の今の30分について、何が起きているか（原因の仮説）と、今から15分以内にSVがやること、次の30分に備えること、翌日の予測と配置で直すことを、短く書いてください。', {tier: 'default'});
  },
  upd() { $('rtRes').innerHTML = isOb() ? rtaObRes() : rtaRes(); if ($('rtEm')) $('rtEm').innerHTML = rtaEmRes(); },
  ai: () => [{ja: '今の状況での打ち手', en: 'What to do now', p: '当日運用の今の30分の判定から、SVが今やることを順番に、理由とあわせて短く書いてください。'}]
});
