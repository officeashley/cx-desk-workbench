'use strict';
/* AI copilot (sample capability) */
let SAMPLE = undefined, AIHIST = [], aiBusy = null, AIQ = Promise.resolve();
/* Free AI tiers (Groq: 8,000 tokens per minute, 10 requests per minute, 100 per day) need small requests sent one at a time */
const aiTpm = () => +(window.SUITE_PLATFORM?.cfg?.aiTpm || window.SUITE_CONFIG?.aiTpm || 0);
const aiOut = tier => Math.min({quick: 1500, default: 3500, complex: 6000}[tier] || 3500, +(window.SUITE_CONFIG?.aiMaxTokens || 0) || 1e9);
const estTok = s => { const t = typeof s === 'string' ? s : (s || []).map(m => m.content).join('\n'), ja = (t.match(/[^\x00-\x7f]/g) || []).length; return Math.ceil(ja * 1.05 + (t.length - ja) / 3.2) + 60; };
const aiSleep = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); no(Object.assign(Error('aborted'), {code: 'aborted'})); }, {once: true}); });
async function getSample() {
  if (SAMPLE !== undefined) return SAMPLE;
  try { SAMPLE = (await window.claude?.use?.('sample')) || null; } catch (e) { SAMPLE = null; }
  return SAMPLE;
}
/* shorter playbook knowledge for small AI budgets */
function pbKnowledgeLite() {
  const P = ST.pb, li = a => (a || []).map(x => '- ' + x).join('\n');
  return (P.plays?.length ? '\n\n# 効いた打ち手（優先して提案する）\n' + li(P.plays.slice(0, 6)) : '') + (P.pits?.length ? '\n\n# 落とし穴\n' + li(P.pits.slice(0, 4)) : '');
}
function pbKnowledge() {
  const P = ST.pb, li = a => (a || []).map(x => '- ' + x).join('\n');
  let t = '';
  if (P.plays?.length) t += '\n\n# 効いた打ち手（コンサルタント自身の経験。優先して提案する）\n' + li(P.plays.slice(0, 13));
  if (P.pits?.length) t += '\n\n# 落とし穴（提案に関係するものは必ず注意として添える）\n' + li(P.pits);
  if (P.cases?.length) t += '\n\n# コンサルタントの改善実績（提案の根拠として引用してよい。会社名は出さず「外資EC」などの書き方を守る）\n' + P.cases.map((c, i) => `${i + 1}. ${c.seg}（${c.per}）課題：${c.iss}／打ち手：${c.act}／結果：${c.kpi}`).join('\n');
  const T = P.train; if (T) t += `\n\n# 研修の知見\n経験：${T.exp}\n効いた研修：${(T.worked || []).join('、')}\n新人がつまずく点：${(T.stumble || []).join('、')}\n教材：${(T.mat || []).join('、')}`;
  return t;
}
function sysPrompt(lite = false) {
  return (LANG === 'en'
    ? 'You assist a senior CX consultant (Alex CX Advisory) improving contact centers. Follow this playbook strictly:\n'
    : 'あなたは「Alex CX Advisory」のシニアCXコンサルタントのアシスタントです。コールセンター・カスタマーサービスの改善を、データと現場の声にもとづいて支援します。次のプレイブック（Alexの方針）に必ず従ってください：\n')
    + ST.pb.principles.map(p => '- ' + p).join('\n')
    + (lite ? pbKnowledgeLite() : pbKnowledge())
    + (LANG === 'en'
      ? '\nWrite in English. Lead with the conclusion. Use short headings and bullets. Quote numbers from the data; show short formulas for computed numbers. Label anything not in the data as a hypothesis. Never name the client or individuals. Labor-law points are a quick check; final judgment rests with a licensed labor consultant and the work rules.'
      : '\n書き方：日本語。結論を先に書く。短い見出しと箇条書き。数字はデータから引用し、計算した値は短い式も示す。データにないことは「仮説」と明記する。クライアント名・個人名は出さない。法令の判断は簡易チェックであり、最終判断は社労士と就業規則による。前置きや挨拶は書かない。');
}
function ctxCase(c = C, aggOnly = true, lite = false) {
  const T = TPL[c.industry] || TPL.gen, out = [];
  out.push(`# 案件\n業種: ${T.ja} / 席数: ${c.seats ?? '?'} / 在籍: ${c.hc ?? '?'} / 営業時間: ${c.hours} / 開始から${daysSince(c.start)}日目${c.demo ? ' / デモ案件' : ''}`);
  if (T.ai) out.push('# 業種の前提（必ず従う）\n' + T.ai + (T.note ? '\n注意：' + T.note : ''));
  const rows = kset(c).filter(d => isFinite(num(c.kpi.base[d.k])) || isFinite(num(c.kpi.cur[d.k])) || isFinite(num(c.kpi.tgt[d.k])))
    .map(d => `${d.ja}: 基準${kval(d.k, num(c.kpi.base[d.k]))} → 現在${kval(d.k, num(c.kpi.cur[d.k]))} / 目標${kval(d.k, num(c.kpi.tgt[d.k]))} / 判定${JL[judge(d.k, num(c.kpi.cur[d.k]), c)][0]}`);
  if (rows.length) out.push('# KPI\n' + rows.join('\n'));
  if (T.ob && c.ob) { try { const r = obCalc(c); out.push(`# アポから成約までの試算（リスト別・目安）\n${(c.ob.lists || []).map(l => `${l.n}: 架電の${l.sh}% / 本人接続率${l.rpc}% / アポ率${l.conv}% / 来場率${l.show}%`).join('\n')}\n月のアポ ${fx(r.appt, 0)}件 / 来場 ${fx(r.shows, 0)}件 / 成約 ${fx(r.deals, 1)}件 / 売上 ${yen(r.rev)} / 1アポあたりの費用 ${yen(r.cpa)}`); } catch (e) {} }
  out.push(`# ${T.ob ? '架電' : '呼量'}・要員の前提\n${T.ob ? '月間の架電数' : '月間呼量'} ${fx(nz(c.vol.month))}件 / シュリンケージ ${c.vol.shrink}% / 目標稼働率 ${c.vol.occT}% / 1人の月間勤務 ${c.vol.hpf}時間 / 1人の月額人件費 ${yen(nz(c.vol.fte))}`);
  try { const a = autoCalc(c); out.push(`# 呼量削減・自動化の試算（シナリオ: ${['保守', '標準', '積極'][c.reasons.scn]}）\n` + c.reasons.rows.map((r, i) => `${r.n}: 構成比${r.sh}% AHT${r.aht}分 ${r.fd ? '［なくすべき問い合わせ］' : ''} 打ち手=${leverOf(r.lv, c).ja}`).join('\n') + `\n必要人数（SLを満たす人数） ${fx(a.fteB, 1)} → ${fx(a.fteA, 1)}（${fx(a.fteB - a.fteA, 1)}人減）/ 今のオペレーター ${fx(a.ag, 1)}人 / 年間の効果（採用回避を含む） ${yen(a.save)} / 今の人件費からの増減 ${yen(a.payDelta)} / 初期投資 ${yen(a.init)} / 回収 ${isFinite(a.payback) ? fx(a.payback, 1) + 'か月' : '—'}`); } catch (e) {}
  try { const r = impCalc(c); if (r) out.push(`# 効果測定（${kname(c.imp.metric)}）\n導入前平均 ${fx(r.mb, 2)} / 導入後平均 ${fx(r.ma, 2)} / 変化 ${fx(r.diff, 2)} / 導入前の週次標準偏差 ${fx(r.sdb, 2)} / 判定 ${r.verdict}${isFinite(r.did) ? ` / 差の差（パイロット−対照） ${fx(r.did, 2)}` : ''}`); } catch (e) {}
  try { const p = pplCalc(c); out.push(`# 研修・定着\n入社 ${p.hired}名 / 初回合格率 ${pc(p.fpyPct)} / 通過率 ${pc(p.tput)} / 離職1人あたりコスト ${yen(p.per)} / 年間離職コスト ${yen(p.annual)} / 離職理由: ${c.ppl.why.map(w => w.n + w.c).join('、')}`); } catch (e) {}
  try { const b = bpoCalc(c); out.push(`# 委託比較（3年総額）\n自社運営 ${yen(b.in3)} / 時間単価 ${yen(b.hr3)} / 席単価 ${yen(b.seat3)} / 件数単価 ${yen(b.cpc3)} / 一部委託（あふれ${c.bpo.part}%） ${yen(b.part3)}`); } catch (e) {}
  try { const e = rtaEval(c); out.push(`# 当日運用（${c.rta.cur.slot}）\n総合判定 ${JL[e.lv][0]} / ` + e.items.map(i => `${i.ja}${JL[i.lv][0]}`).join('、')); } catch (e) {}
  try { if (indT(c).email && isFinite(num(c.rta.cur.mq))) { const m = rtaEmEval(c); out.push('メールの状況 ' + m.items.map(i => `${i.ja} ${i.v}（${JL[i.lv][0]}）`).join('、')); } } catch (e) {}
  try { const f = c.sfdc?.last?.sum; if (f) out.push(`# Salesforceから取り込んだ実績（${f.from}〜${f.to}、${f.rows}件、集計値のみ）\n月換算件数 ${fx(f.month)} / SL ${pc(f.sl ?? NaN)}（${f.slSec}秒） / 放棄率 ${pc(f.aban ?? NaN)} / AHT ${fx(f.aht ?? NaN, 1)}分 / ASA ${fx(f.asa ?? NaN, 0)}秒 / FCR ${pc(f.fcr ?? NaN)} / 転送率 ${pc(f.tr ?? NaN)} / CSAT ${pc(f.csat ?? NaN)}\n週次: ` + (c.sfdc.last.weekly || []).slice(-8).map(w => `${w.w} 件数${w.n} SL${w.sl ?? '-'} AHT${w.aht ?? '-'}`).join(' / ')); } catch (e) {}
  if (!lite) ['wb', 'navi', 'wfm', 'trn', 'scr'].forEach(t => { const s = c.sum?.[t]; if (s && s.data) out.push(`# ${({wb: '診断ワークベンチ', navi: 'センター課題ナビ', wfm: 'WFMプランナー', trn: 'トレーニングツール', scr: 'トークスクリプト'})[t]}の結果\n` + JSON.stringify(s.data).slice(0, 1500)); });
  try { if (typeof vocCtx === 'function') { const t = vocCtx(c); if (t) out.push(lite ? t.slice(0, 900) : t); } } catch (e) {}
  if (!aggOnly) { if (c.notes) out.push('# メモ\n' + c.notes.slice(0, 1500)); if (c.itv) out.push('# 聞き取り・現場メモ\n' + c.itv.slice(0, 3000)); }
  if (!lite && typeof pmCtx === 'function') { const t = pmCtx(c); if (t) out.push(t); }
  return out.join('\n\n');
}
/* run one AI request; target: element to stream into; returns text */
async function aiRun(question, {extra = '', el = null, tier = 'default', chat = false} = {}) {
  const s = await getSample();
  if (!s) { if (el) el.innerHTML = `<p class="note">${L('AIはまだ使えません。「保守・サポート」の「クラウド保存とAI」で、ログインかアクセスコードを設定してください（サーバー側でAIが設定されている場合）。', 'AI is not available yet. Sign in or set the access code under Maintenance → Cloud save & AI (if AI is set up on the server).')}</p>`; return null; }
  /* one request at a time: the chat panel replaces its own request; drafts on the screens wait their turn */
  if (chat && aiBusy) aiBusy.abort();
  const prev = AIQ; let done; AIQ = new Promise(r => done = r);
  let lite = false, input, waits = 0, sig;
  try {
  if (!chat) { if (el) el.innerHTML = `<p class="note">${L('順番待ち…（AIは1件ずつ送ります）', 'Waiting for the previous AI request…')}</p>`; await prev; }
  aiBusy = new AbortController(); sig = aiBusy.signal;
  const agg = $('aiAgg') ? $('aiAgg').checked : true, tpm = aiTpm();
  const build = lite => {
    const head = sysPrompt(lite) + '\n\n' + ctxCase(C, lite ? true : agg, lite) + (extra ? '\n\n' + (lite ? extra.slice(0, 1500) : extra) : '');
    if (chat) { if (!AIHIST.length) AIHIST.push({role: 'user', content: head + '\n\n# 依頼\n' + question}); else AIHIST.push({role: 'user', content: question}); let inp = AIHIST.slice(-12); if (inp[0].role !== 'user') inp.shift(); return inp; }
    let inp = head + '\n\n# 依頼\n' + question;
    if (lite && tpm) { const room = tpm * .9 - aiOut(tier) - estTok('# 依頼\n' + question); if (estTok(head) > room && room > 800) inp = head.slice(0, Math.floor(head.length * room / estTok(head))) + '\n…（無料枠に合わせて、ここから先のデータは省きました）\n\n# 依頼\n' + question; }
    return inp;
  };
  input = build(false);
  if (tpm && estTok(input) + aiOut(tier) > tpm * .9) { if (chat && AIHIST.at(-1)?.role === 'user') AIHIST.pop(); lite = true; input = build(true); } /* too big for the free tier: send a summary of the data */
    for (;;) {
      try {
        if (el) el.innerHTML = `<p class="note">${L('考えています…', 'Thinking…')}</p>`;
        const r = await s(input, {modelTier: tier, signal: sig, cache: false, onText: ({text}) => { if (el) el.innerHTML = md(text); }});
        if (el) el.innerHTML = md(r.text) + (lite ? `<p class="note">${L('（AIの無料枠に合わせて、データを要約して送りました）', '(Data was summarized to fit the free AI tier)')}</p>` : '');
        if (chat) AIHIST.push({role: 'assistant', content: r.text});
        return r.text;
      } catch (e) {
        if (e?.code === 'rate_limited' && !e.daily && waits < 2) { /* per-minute limit: wait, then go on by itself */
          waits++; let sec = Math.ceil(Math.max(5, Math.min(70, e.retryAfter || 25 + 20 * waits)));
          while (sec > 0) { if (el) el.innerHTML = `<p class="note">${L(`AIの無料枠の1分あたりの上限に達しました。${sec}秒後に自動で続けます…`, `Hit the free AI tier’s per-minute limit. Continuing in ${sec} s…`)}</p>`; await aiSleep(1000, sig); sec--; }
          continue;
        }
        if (e?.code === 'too_large' && !lite) { if (chat && AIHIST.at(-1)?.role === 'user') AIHIST.pop(); lite = true; input = build(true); continue; }
        throw e;
      }
    }
  } catch (e) {
    if (chat && AIHIST.at(-1)?.role === 'user') AIHIST.pop();
    if (e?.code === 'not_granted' && el && aiCodeMode()) { aiCodeForm(el, Boolean(window.SUITE_PLATFORM.hasCode()), () => aiRun(question, {extra, el, tier, chat})); return null; }
    const srv = typeof e?.message === 'string' && /[ぁ-んァ-ヶ一-龥]/.test(e.message) && LANG !== 'en' ? e.message : '';
    const msg = e?.code === 'not_granted' ? L('AIを使う権限がありません。「保守・サポート」でログインかアクセスコードを確認してください。', 'Not allowed to use AI. Check sign-in or the access code under Maintenance.')
      : e?.code === 'rate_limited' ? (srv || L('AIの利用上限に達しました。時間をおいてもう一度送ってください。', 'AI limit reached — please try again later.'))
      : e?.code === 'too_large' ? L('データを要約しても、AIの無料枠で一度に送れる量（1分あたり）を超えました。「AIに渡すのは集計値だけ」のまま、案件のメモを短くするか、有料のAIに切り替えてください。', 'Even summarized, the request is over the free AI tier’s per-minute size. Shorten the case notes or switch to a paid AI.')
      : e?.name === 'AbortError' || e?.code === 'aborted' ? L('中止しました。', 'Stopped.') : (srv || L('AIの応答を受け取れませんでした。', 'No AI response.'));
    if (el) el.innerHTML = `<p class="note">${esc(msg)}</p>` + (e?.text ? md(e.text) : '');
    return e?.text || null;
  } finally { aiBusy = null; done(); }
}
/* access-code mode (Vercel build): ask for the code right where AI is used, then retry */
function aiCodeMode() { return window.SUITE_PLATFORM?.cfg?.aiMode === 'code'; }
function aiCodeForm(el, wrong, retry) {
  el.innerHTML = `<p class="note">${wrong ? L('アクセスコードが違います。Vercelの AI_ACCESS_CODE と同じ合言葉を入れてください。', 'Wrong access code. Enter the same code as AI_ACCESS_CODE in Vercel.') : L('AIを使うには、アクセスコード（Vercelに入れた合言葉）を一度だけ入れてください。この端末に保存されます。', 'Enter the access code (the one set in Vercel) once to use AI. It is kept on this device.')}</p>
    <div class="row" style="gap:6px;align-items:center"><input type="password" class="aiCodeIn" autocomplete="off" placeholder="${L('アクセスコード', 'Access code')}" style="flex:1;min-width:0"><button type="button" class="btn ai aiCodeOk">${L('保存して送る', 'Save and send')}</button></div>`;
  const inp = el.querySelector('.aiCodeIn'), ok = el.querySelector('.aiCodeOk');
  const go = () => { const v = inp.value.trim(); if (v.length < 8) { inp.focus(); return; } window.SUITE_PLATFORM.setCode(v); SAMPLE = undefined; retry && retry(); };
  ok.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } };
  setTimeout(() => inp.focus(), 0);
}
/* drawer */
function aiOpen(on = true) {
  $('ai').hidden = !on; $('wrap').classList.toggle('aiOn', on); $('bAI').setAttribute('aria-expanded', on);
  if (on) { aiQuick(); getSample().then(s => { if (!s && !$('aiLog').children.length) aiNote(L('AIを使うには、「保守・サポート」でログインかアクセスコードの設定が必要です。それ以外の機能はすべて使えます。', 'To use AI, sign in or set the access code under Maintenance. Everything else works now.')); }); }
}
function aiNote(t) { const d = document.createElement('div'); d.className = 'msg a'; d.innerHTML = `<p class="note">${esc(t)}</p>`; $('aiLog').appendChild(d); }
function aiQuick() {
  if ($('ai').hidden) return;
  const m = MODS[VIEW], qs = [...(m?.ai ? m.ai() : []), ...GEN_AI()];
  $('aiQuick').innerHTML = qs.map((q, i) => `<button data-q="${i}">${esc(L(q.ja, q.en))}</button>`).join('');
  $('aiQuick').querySelectorAll('button').forEach(b => b.onclick = () => { const q = qs[+b.dataset.q]; aiChat(L(q.ja, q.en), q); });
}
const GEN_AI = () => [
  {ja: '案件サマリーと優先課題3つ', en: 'Case summary + top 3 priorities', p: '現状のKPIと各ツールの結果から、案件サマリー（3行）と優先課題3つ（それぞれ根拠の数字と最初の一手）を書いてください。'},
  {ja: 'クライアントへの週次報告メール', en: 'Weekly client update email', p: 'クライアントのセンター長に送る週次報告メールを書いてください。今週の数字、効いたこと、来週やること、お願いしたいこと。200〜300字。'}
];
async function aiChat(label, q = null) {
  aiOpen(true);
  const u = document.createElement('div'); u.className = 'msg u'; u.textContent = label; $('aiLog').appendChild(u);
  const a = document.createElement('div'); a.className = 'msg a'; const body = document.createElement('div'); a.appendChild(body); $('aiLog').appendChild(a);
  $('aiLog').scrollTop = 1e9;
  const text = await aiRun(q?.p || label, {el: body, chat: !q, extra: q?.extra ? q.extra() : '', tier: q?.tier || 'default'});
  if (text) {
    const acts = document.createElement('div'); acts.className = 'acts';
    const cp = document.createElement('button'); cp.className = 'btn sm'; cp.textContent = L('コピー', 'Copy'); cp.onclick = () => navigator.clipboard?.writeText(text).then(() => toast(L('コピーしました', 'Copied')), () => {}); acts.appendChild(cp);
    (q?.insert || []).forEach(ins => { const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = L(ins.ja, ins.en); b.onclick = () => { dset(C, ins.path, text); touch(); render(); toast(L('反映しました', 'Inserted')); }; acts.appendChild(b); });
    a.appendChild(acts);
  }
  $('aiLog').scrollTop = 1e9;
}
/* inline AI box inside a module */
async function aiInline(boxId, prompt, {insert = null, extra = '', tier = 'default'} = {}) {
  const box = $(boxId); if (!box) return;
  box.hidden = false; box.innerHTML = '<div class="out"></div>';
  const out = box.querySelector('.out');
  const text = await aiRun(prompt, {el: out, extra, tier});
  if (text && insert) {
    const b = document.createElement('button'); b.className = 'btn sm'; b.style.marginTop = '8px'; b.textContent = L(insert.ja, insert.en);
    b.onclick = () => { dset(C, insert.path, text); touch(); render(); toast(L('反映しました', 'Inserted')); };
    box.appendChild(b);
  }
}
