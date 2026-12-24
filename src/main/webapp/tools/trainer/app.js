'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : NaN; };
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const KEY = 'agent-train.v1';
const GRID0 = [{n: 'ネスティング1週目', hrs: 4, cnt: 50, gap: 10}, {n: 'ネスティング2週目', hrs: 4, cnt: 50, gap: 7}, {n: '修了判定', hrs: 6, cnt: 75, gap: 7}, {n: '延長', hrs: 6, cnt: 75, gap: 7}];
let S, VIEW = 'home', SUITE = null, EMB = null;
let SET = SET_INS, ALLQ = CH.flatMap(c => c.quiz.map((q, i) => ({...q, ch: c.id, k: c.id + i})));
/* deterministic option order so the right answer is not always first */
const hsh = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const order = (k, n) => { const a = [...Array(n).keys()]; let h = hsh(k); for (let i = n - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* each suite case has its own learners: switching cases at the top swaps the cohort */
function linkCohort(inp) {
  const id = inp.caseId; if (S.caseNow === id) return false;
  S.byCase = S.byCase || {};
  if (S.caseNow) S.byCase[S.caseNow] = {L: S.L, cur: S.cur}; else S.solo = {L: S.L, cur: S.cur};
  let w = S.byCase[id]; delete S.byCase[id];
  if (!w && !S.adopted && (inp.case?.demo || !inp.case?.industry || inp.case.industry === 'ins')) { w = S.solo; S.adopted = id; } /* learners from before this change stay with the insurance / demo case */
  if (!w || !Array.isArray(w.L) || !w.L.length) { const L = sample(); w = {L, cur: L[0].id}; }
  if (w === S.solo) S.solo = null;
  S.L = w.L; S.cur = w.cur; S.caseNow = id; RPS = null; TEST = null; save(); return true;
}
function learner(name, batch) { return {id: uid(), name, batch: batch || '第1期', status: 'active', start: today(), prog: {}, rp: [], test: {best: null, last: null, pass: false, n: 0}, g: [{}, {}, {}, {}]}; }
function sample() {
  const L = [['受講者A', 8, [4, 3, 4, 3, 4, 4, 3], 86, [[3.6, 62, 82], [4.2, 58, 85], [6.1, 80, 86]]], ['受講者B', 12, [4, 4, 5, 4, 4, 5, 4], 93, [[4, 55, 84], [4.4, 60, 87], [6.3, 82, 88]]], ['受講者C', 6, [3, 2, 3, 3, 2, 3, 3], 73, [[3.2, 41, 74], [3.8, 48, 77], [5.5, 66, 76], [6, 76, 79]]], ['受講者D', 12, [4, 4, 4, 3, 4, 4, 4], 80, [[4.1, 52, 80], [4.3, 57, 81], [6, 76, 82]]], ['受講者E', 3, [3, 3, 3, 2, 3, 3, 3], null, []], ['受講者F', 9, [4, 3, 3, 3, 3, 4, 3], 66, [[3.5, 44, 71]]]];
  return L.map(([n, chs, rp, test, g], i) => { const l = learner(n, '第5期（サンプル）'); CH.slice(0, chs).forEach(c => l.prog[c.id] = {read: true, ok: 3, done: true}); l.rp = [{sc: (RP[0] && RP[0].id) || 'hosp', at: Date.now() - 864e5 * (6 - i), total: Math.round(rp.reduce((a, b) => a + b, 0) / 35 * 100), s: Object.fromEntries(RUBRIC.map(([k], j) => [k, rp[j]]))}]; if (test != null) l.test = {best: test, last: test, pass: test >= 80, n: 1}; g.forEach(([h, c, q], j) => l.g[j] = {hrs: h, cnt: c, qa: q}); if (i === 5) l.status = 'left'; return l; });
}
function load() { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && Array.isArray(o.L)) return o; } catch (e) {} const L = sample(); return {v: 1, mode: 'learner', cur: L[0].id, L, base: 85, grid: GRID0}; }
let saveT = null; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} emit(); }, 400); };
const cur = () => S.L.find(l => l.id === S.cur) || S.L[0];
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };
function dlg(t, b, btns) { $('dT').textContent = t; $('dB').innerHTML = b; $('dF').innerHTML = ''; btns.forEach(x => { const e = document.createElement('button'); e.className = 'btn ' + (x.c || ''); e.textContent = x.t; e.onclick = () => { if (!(x.f && x.f() === false)) $('dlg').hidden = true; }; $('dF').appendChild(e); }); $('dlg').hidden = false; }
async function use(n) { try { return (await window.claude?.use?.(n)) || null; } catch (e) { return null; } }
async function saveFile(name, data, mime) { const blob = new Blob([data], {type: mime}); const dl = await use('downloads'); if (dl) { try { await dl.save({filename: name, data: blob}); return true; } catch (e) { return false; } } try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); return true; } catch (e) { return false; } }

/* ---------- metrics ---------- */
/* switch the content set (chapters, role-plays, rubric, guide) by industry */
function useSet(k) {
  const s = SETS[k] || SETS.ins; if (SET === s) return false;
  SET = s; CH = s.CH; RP = s.RP; RUBRIC = s.RUBRIC; GUIDE = s.GUIDE; ALLQ = CH.flatMap(c => c.quiz.map((q, i) => ({...q, ch: c.id, k: c.id + i}))); RPS = null; TEST = null;
  const b = document.querySelector('.brand span'); if (b) b.textContent = s.name + ' · Alex CX Advisory';
  if (VIEW.startsWith('ch-') && !CH.some(c => 'ch-' + c.id === VIEW)) VIEW = 'home';
  return true;
}
const chDone = l => CH.filter(c => l.prog[c.id]?.done).length;
const pctL = l => Math.round((chDone(l) / CH.length) * 70 + (l.rp.length ? Math.min(3, l.rp.length) / 3 * 15 : 0) + (l.test.pass ? 15 : 0));
/* scenarios and notes from the suite's VOC analysis (masked aggregates only) */
const VLV = {agent: 3, repeat: 3, wait: 3, delay: 2, quality: 2, system: 2, price: 2, unclear: 1, effort: 1};
function vocRP() {
  const v = SUITE?.voc; if (!v?.themes?.length) return [];
  const ind = String(SUITE.case?.industryName || '').slice(0, 20);
  return v.themes.slice(0, 4).map(t => {
    const r = (v.reasons || []).find(x => x.pain === t.ja) || (v.reasons || [])[0] || {}, ex = (t.ex || []).slice(0, 2).map(e => String(e).slice(0, 90));
    return {id: 'voc-' + t.k, voc: true, t: 'VOC：' + t.ja, lv: VLV[t.k] || 2,
      brief: (r.n ? '用件「' + r.n + '」。' : '') + (ex[0] ? '実際の声（伏せ字）：「' + ex[0].slice(0, 60) + '」' : ''),
      persona: `あなたは${ind || 'この会社'}のお客さま。用件は「${r.n || 'お問い合わせ'}」で、困っていることは「${t.ja}」。実際に寄せられた声（個人情報は伏せ字）：${ex.map(e => '「' + e + '」').join('')}。この声に近い状況を、自分のこととして話す。名前や注文番号などは架空のものを自分で決め、聞かれたら答える。${['agent', 'repeat', 'wait'].includes(t.k) ? '最初は不満が強く、少しきつい口調。対応がよければ落ち着く。' : ''}`};
  });
}
const rpFind = id => RP.concat(vocRP()).find(r => r.id === id) || null;
const rpCard = r => `<button class="rpc" data-rp="${esc(r.id)}"><span class="lv">${'★'.repeat(r.lv)}${'☆'.repeat(3 - r.lv)}</span><h3 style="margin:4px 0">${esc(r.t)}</h3><span class="note">${esc(r.brief)}</span></button>`;
function vocHomeCard() {
  const v = SUITE?.voc; if (!v?.themes?.length) return '';
  return `<div class="card" style="margin-bottom:16px"><h3 style="margin-top:0">顧客の声（VOC）から</h3><p class="note">スイートのVOC分析（ケース${Number(v.n).toLocaleString()}件、${esc(v.from)}〜${esc(v.to)}、個人情報は伏せ字）で多い不満です。研修とロールプレイで重点的に練習してください。</p>
    <ul class="pts">${v.themes.slice(0, 3).map(t => `<li><b>${esc(t.ja)}</b>　${Number(t.cnt).toLocaleString()}件${t.ex?.[0] ? `<br><span class="note">「${esc(String(t.ex[0]).slice(0, 70))}」</span>` : ''}</li>`).join('')}</ul>
    ${v.out?.train ? `<h4>研修のテーマ（スイートで作った下書き）</h4><div class="vocTxt">${esc(v.out.train)}</div>` : `<p class="note">スイートのVOC分析で「研修のテーマ」を作って保存すると、ここに出ます。</p>`}
    <div style="margin-top:10px"><button class="btn ai" data-go="roleplay">✦ VOCのシナリオでロールプレイ</button></div></div>`;
}
const rpAvg = l => l.rp.length ? Math.round(l.rp.reduce((a, r) => a + r.total, 0) / l.rp.length) : null;
function gradeG(l, i) { const g = l.g[i] || {}, G = S.grid[i]; if (!isFinite(num(g.hrs)) || !isFinite(num(g.cnt)) || !isFinite(num(g.qa))) return null; return num(g.hrs) >= G.hrs && num(g.cnt) >= G.cnt && (S.base - num(g.qa)) <= G.gap; }
function stage(l) { if (l.status === 'left') return ['退職', 'bad']; const r = [0, 1, 2, 3].map(i => gradeG(l, i)); if (r[2] === true) return ['修了（初回）', 'ok']; if (r[3] === true) return ['修了（延長）', 'ok']; if (r[2] === false && r[3] !== true) return [r[3] === false ? '延長も未達' : '延長中', 'warn']; if (r[1] != null) return ['ネスティング2週目', 'warn']; if (r[0] != null) return ['ネスティング1週目', 'warn']; return [l.test.pass ? '座学修了' : '座学中', '']; }
function batchStats() {
  const by = {}; S.L.forEach(l => (by[l.batch] = by[l.batch] || []).push(l));
  return Object.entries(by).map(([b, ls]) => { const hired = ls.length, active = ls.filter(l => l.status !== 'left').length, fpy = ls.filter(l => gradeG(l, 2) === true).length, spy = ls.filter(l => gradeG(l, 2) !== true && gradeG(l, 3) === true).length; return {b, hired, active, fpy, spy, fpyPct: active ? fpy / active * 100 : NaN, tput: hired ? active / hired * 100 : NaN}; });
}
function summary() { const act = S.L.filter(l => l.status !== 'left'), tests = act.map(l => l.test.best).filter(v => v != null), bs = batchStats(), H = bs.reduce((a, b) => a + b.hired, 0), A = bs.reduce((a, b) => a + b.active, 0), F = bs.reduce((a, b) => a + b.fpy, 0);
  return {learners: S.L.length, active: act.length, completed: act.filter(l => l.test.pass).length, avg: tests.length ? tests.reduce((a, b) => a + b, 0) / tests.length : null, roleplays: S.L.reduce((a, l) => a + l.rp.length, 0), rpAvg: (() => { const v = S.L.map(rpAvg).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; })(), fpyPct: A ? F / A * 100 : null, tput: H ? A / H * 100 : null, batches: bs.map(b => ({n: b.b, hired: b.hired, active: b.active, fpy: b.fpy, spy: b.spy}))}; }
function emit() { if (EMB && SUITE?.caseId) { try { EMB.emit({suite: 'cx-suite', tool: 'trn', caseId: SUITE.caseId, data: summary()}); } catch (e) {} } }

/* ---------- views ---------- */
function vHome() {
  const l = cur(), p = pctL(l), next = CH.find(c => !l.prog[c.id]?.done);
  return `<h2>${esc(l.name)}さんの研修</h2><p class="note">座学3週 → ネスティング2週 → 修了判定 → 独り立ち後90日のフォロー。章を読んで確認クイズに答え、AIロールプレイで電話の練習をして、修了テスト（80%以上）に合格すると修了証が出ます。</p>
  <div class="kpis" style="margin:12px 0"><div class="kpi"><div class="l">進み具合</div><div class="v num">${p}%</div><div class="bar"><i style="width:${p}%"></i></div></div><div class="kpi"><div class="l">読んだ章</div><div class="v num">${chDone(l)}/${CH.length}</div></div><div class="kpi"><div class="l">ロールプレイ</div><div class="v num">${l.rp.length}回</div><div class="note">平均 ${rpAvg(l) ?? '—'}点</div></div><div class="kpi"><div class="l">修了テスト</div><div class="v num">${l.test.best ?? '—'}${l.test.best != null ? '点' : ''}</div><div class="note">${l.test.pass ? '合格' : '80点で合格'}</div></div></div>
  <div class="row" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">${next ? `<button class="btn pri" data-go="ch-${next.id}">次の章：${esc(next.t)}</button>` : ''}<button class="btn ai" data-go="roleplay">✦ AIロールプレイ</button><button class="btn" data-go="test">修了テスト</button>${l.test.pass ? '<button class="btn" id="certBtn">修了証を保存</button>' : ''}</div>
  ${SUITE ? '' : `<div class="card" style="margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>研修の内容</b><select id="setSel">${Object.values(SETS).map(x => `<option value="${x.k}"${x === SET ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select><span class="note">スイートとつながっているときは、案件の業種に合わせて自動で切り替わります。</span></div>`}${vocHomeCard()}<div class="chs">${CH.map((c, i) => { const pr = l.prog[c.id]; return `<button class="chc${pr?.done ? ' done' : ''}" data-go="ch-${c.id}"><span class="n">第${i + 1}章 · ${c.m}分</span><b>${esc(c.t)}</b><span class="note">${pr ? `クイズ ${pr.ok ?? 0}/3` : '未読'}</span></button>`; }).join('')}</div>`;
}
function vChapter(id) {
  const i = CH.findIndex(c => c.id === id), c = CH[i], l = cur(), pr = l.prog[c.id] || (l.prog[c.id] = {read: true, ans: {}});
  pr.read = true; pr.ans = pr.ans || {};
  const qs = c.quiz.map((q, qi) => { const o = order(c.id + qi, q.o.length), a = pr.ans[qi]; return `<div class="q"><p>Q${qi + 1}. ${esc(q.q)}</p>${o.map(oi => `<button class="opt${a != null ? (oi === 0 ? ' ok' : a === oi ? ' ng' : '') : ''}" data-q="${qi}" data-o="${oi}"${a != null ? ' disabled' : ''}>${esc(q.o[oi])}</button>`).join('')}${a != null ? `<div class="ex">${a === 0 ? '正解。' : '不正解。'}${esc(q.e)}</div>` : ''}</div>`; }).join('');
  return `<div class="crumb"><a data-go="home">研修のトップ</a> › 第${i + 1}章</div><h2>第${i + 1}章　${esc(c.t)}</h2><p class="note">目安 ${c.m}分</p>
  <div class="card"><h3>要点</h3><ul class="pts">${c.pts.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
  ${(c.say || []).map(([g, b]) => `<div class="say"><div class="g"><span>こう言う</span>${esc(g)}</div><div class="b"><span>こうは言わない</span>${esc(b)}</div></div>`).join('')}</div>
  <div class="card"><h3>確認クイズ</h3>${qs}</div>
  <div style="display:flex;gap:8px;flex-wrap:wrap">${i > 0 ? `<button class="btn" data-go="ch-${CH[i - 1].id}">← 前の章</button>` : ''}${i < CH.length - 1 ? `<button class="btn pri" data-go="ch-${CH[i + 1].id}">次の章 →</button>` : `<button class="btn pri" data-go="test">修了テストへ</button>`}<button class="btn ai" data-go="roleplay">✦ ロールプレイで練習</button></div>`;
}
let RPS = null; // {sc, msgs:[{r:'op'|'cu', t}], ended, result}
function vRoleplay() {
  if (!RPS) return `<div class="crumb"><a data-go="home">研修のトップ</a> › AIロールプレイ</div><h2>AIロールプレイ</h2><p class="note">AIが${SET.who}を演じます。あなたはオペレーターとして、最初の一言（名乗り）から始めてください。終わったら「終了して採点」を押すと、QAの評価シートの7項目で採点します。<span id="rpCap"></span></p>
    ${vocRP().length ? `<h3 style="margin:16px 0 0">スイートのVOCから（実際の声をもとにしたシナリオ）</h3><div class="g3" style="margin-top:10px">${vocRP().map(rpCard).join('')}</div><h3 style="margin:18px 0 0">基本のシナリオ</h3>` : ''}<div class="g3" style="margin-top:12px">${RP.map(r => `<button class="rpc" data-rp="${r.id}"><span class="lv">${'★'.repeat(r.lv)}${'☆'.repeat(3 - r.lv)}</span><h3 style="margin:4px 0">${esc(r.t)}</h3><span class="note">${esc(r.brief)}</span></button>`).join('')}</div>
    ${cur().rp.length ? `<div class="card" style="margin-top:14px"><h3>${esc(cur().name)}さんの記録</h3><table><thead><tr><th>日付</th><th>シナリオ</th><th>点数</th></tr></thead><tbody>${cur().rp.slice().reverse().slice(0, 10).map(r => `<tr><td class="num">${new Date(r.at).toLocaleDateString('ja-JP')}</td><td>${esc((rpFind(r.sc) || {}).t || r.sc)}</td><td class="num">${r.total}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  const sc = rpFind(RPS.sc); if (!sc) { RPS = null; return vRoleplay(); }
  return `<div class="crumb"><a data-go="roleplay" id="rpBack">ロールプレイ一覧</a> › ${esc(sc.t)}</div><h2>${esc(sc.t)}</h2><p class="note">${esc(sc.brief)}</p>
  <div class="card"><div class="chat" id="chat">${RPS.msgs.map(m => `<div class="mc ${m.r}"><small>${m.r === 'cu' ? SET.who + '（AI）' : 'あなた'}</small>${esc(m.t)}</div>`).join('') || `<p class="note">${esc(SET.first)}</p>`}</div>
  ${RPS.ended ? '' : `<div class="inrow"><textarea id="rpIn" rows="2" placeholder="オペレーターとして話す内容を入力（Ctrl+Enterで送信）"></textarea><button class="btn mic" id="mic" hidden aria-label="音声入力">🎤</button><button class="btn pri" id="rpSend">送信</button></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center"><label class="note"><input type="checkbox" id="tts" ${RPS.tts ? 'checked' : ''}> お客さまの声を読み上げる</label><span class="sp"></span><button class="btn ai" id="rpEnd"${RPS.msgs.length < 2 ? ' disabled' : ''}>✦ 終了して採点</button></div>`}</div>
  <div id="rpRes">${RPS.result ? resHTML(RPS.result) : ''}</div>`;
}
function resHTML(r) {
  if (r.err) return `<div class="card"><p class="note">${esc(r.err)}</p></div>`;
  return `<div class="card"><h3>採点結果：<span class="num">${r.total}</span>点</h3>${RUBRIC.map(([k, n]) => { const v = r.s?.[k] ?? 0; return `<div class="rb"><span>${n}</span><span class="bar"><i style="width:${v / 5 * 100}%;background:${v >= 4 ? 'var(--ok)' : v >= 3 ? 'var(--acc)' : 'var(--warn)'}"></i></span><span class="num">${v}/5</span></div>`; }).join('')}
  <div class="g2" style="margin-top:12px"><div><h4>良かった点</h4><ul class="pts">${(r.good || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div><div><h4>直す点</h4><ul class="pts">${(r.improve || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
  ${(r.better || []).length ? `<h4>言い換えの例</h4>${r.better.map(b => `<div class="say"><div class="b"><span>あなたの言い方</span>${esc(b.from)}</div><div class="g"><span>こう言うともっと良い</span>${esc(b.to)}</div></div>`).join('')}` : ''}
  <div style="margin-top:10px"><button class="btn" id="rpAgain">もう一度</button> <button class="btn ghost" id="rpList">ほかのシナリオ</button></div></div>`;
}
let TEST = null;
function vTest() {
  const l = cur();
  if (!TEST) return `<div class="crumb"><a data-go="home">研修のトップ</a> › 修了テスト</div><h2>修了テスト</h2><p class="note">全12章から15問。80点以上で合格です。何度でも受けられます（最高点を記録）。</p><div class="kpis" style="margin:12px 0"><div class="kpi"><div class="l">最高点</div><div class="v num">${l.test.best ?? '—'}</div></div><div class="kpi"><div class="l">受験回数</div><div class="v num">${l.test.n}</div></div></div><button class="btn pri" id="tStart">テストを始める</button>${l.test.pass ? ' <button class="btn" id="certBtn">修了証を保存</button>' : ''}`;
  const done = TEST.done;
  return `<h2>修了テスト</h2><p class="note">${done ? `結果：${TEST.score}点 ${TEST.score >= 80 ? '— 合格です' : '— 80点に届きませんでした。解説を読んで、もう一度挑戦してください'}` : '答えを選んだら、最後に「採点する」を押してください。'}</p>
  ${TEST.qs.map((q, qi) => { const o = order('t' + q.k + TEST.seed, q.o.length), a = TEST.ans[qi]; return `<div class="q"><p>Q${qi + 1}. ${esc(q.q)}</p>${o.map(oi => `<button class="opt${done ? (oi === 0 ? ' ok' : a === oi ? ' ng' : '') : a === oi ? ' ok' : ''}" data-t="${qi}" data-o="${oi}"${done ? ' disabled' : ''}>${esc(q.o[oi])}</button>`).join('')}${done ? `<div class="ex">${esc(q.e)}</div>` : ''}</div>`; }).join('')}
  ${done ? `<button class="btn" id="tAgain">もう一度受ける</button> ${TEST.score >= 80 ? '<button class="btn pri" id="certBtn">修了証を保存</button>' : ''}` : `<button class="btn pri" id="tSubmit">採点する</button>`}`;
}
function vTrainer() {
  const bs = batchStats();
  return `<h2>トレーナー</h2><p class="note">受講者ごとの進み具合と、修了グリッド（段階ごとの応対時間・件数・既存メンバーとの品質差）での判定、バッチ別の初回合格率と通過率です。<span class="tag">サンプルの受講者が入っています</span></p>
  <div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">受講者</h3><span class="sp"></span><button class="btn sm" id="addL">＋ 受講者を追加</button><label class="note">既存メンバーのQA平均 <input type="text" id="base" value="${esc(S.base)}" style="width:64px;min-height:32px"></label></div>
  <div class="scroll"><table><thead><tr><th>受講者</th><th>バッチ</th><th>進み具合</th><th>ロールプレイ</th><th>テスト</th><th>段階</th><th>在籍</th></tr></thead><tbody>${S.L.map(l => { const [st, cl] = stage(l); return `<tr><td><a data-sel="${l.id}" style="cursor:pointer">${esc(l.name)}</a></td><td>${esc(l.batch)}</td><td class="num">${pctL(l)}%</td><td class="num">${l.rp.length}回 / ${rpAvg(l) ?? '—'}点</td><td class="num">${l.test.best ?? '—'}</td><td><span class="chip ${cl}">${esc(st)}</span></td><td><select data-st="${l.id}"><option value="active"${l.status !== 'left' ? ' selected' : ''}>在籍</option><option value="left"${l.status === 'left' ? ' selected' : ''}>退職</option></select></td></tr>`; }).join('')}</tbody></table></div></div>
  <div class="card"><h3>修了グリッド：${esc(cur().name)}さん</h3><p class="note">ネスティング中の1日の実績を入れると判定します。品質差＝既存メンバーのQA平均 − 本人のQA。</p><div class="scroll"><table><thead><tr><th>段階</th><th>基準（時間・件数・品質差）</th><th>応対時間/日</th><th>件数/日</th><th>QA</th><th>判定</th></tr></thead><tbody>${S.grid.map((G, i) => { const g = cur().g[i] || {}, r = gradeG(cur(), i); return `<tr><td>${esc(G.n)}</td><td class="note">${G.hrs}時間・${G.cnt}件・−${G.gap}pt以内</td>${['hrs', 'cnt', 'qa'].map(k => `<td><input type="text" inputmode="decimal" data-g="${i}" data-k="${k}" value="${esc(g[k] ?? '')}"></td>`).join('')}<td>${r == null ? '' : `<span class="chip ${r ? 'ok' : 'bad'}">${r ? '合格' : '未達'}</span>`}</td></tr>`; }).join('')}</tbody></table></div></div>
  <div class="card"><h3>バッチ別</h3><div class="scroll"><table><thead><tr><th>バッチ</th><th>入社</th><th>在籍</th><th>初回合格</th><th>延長で合格</th><th>初回合格率</th><th>通過率</th></tr></thead><tbody>${bs.map(b => `<tr><td>${esc(b.b)}</td><td class="num">${b.hired}</td><td class="num">${b.active}</td><td class="num">${b.fpy}</td><td class="num">${b.spy}</td><td class="num">${isFinite(b.fpyPct) ? Math.round(b.fpyPct) + '%' : '—'}</td><td class="num">${isFinite(b.tput) ? Math.round(b.tput) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div><p class="note">初回合格率＝初回の修了判定で合格 ÷ 在籍。通過率＝在籍 ÷ 入社。</p></div>
  <div class="card"><h3>トレーナーガイド</h3><table><tbody>${GUIDE.map(([a, b]) => `<tr><td style="white-space:nowrap;vertical-align:top"><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
  <h4>ロールプレイのシナリオ</h4><ul class="pts">${RP.map(r => `<li>${'★'.repeat(r.lv)} ${esc(r.t)}：${esc(r.brief)}</li>`).join('')}</ul><h4>採点の7項目（QAの評価シートと同じ）</h4><p>${RUBRIC.map(r => r[1]).join('・')}（各5点、100点換算）</p></div>`;
}

/* ---------- render & routing ---------- */
function render() {
  $('mL').classList.toggle('on', S.mode === 'learner'); $('mT').classList.toggle('on', S.mode === 'trainer');
  $('who').innerHTML = S.L.map(l => `<option value="${l.id}"${l.id === S.cur ? ' selected' : ''}>${esc(l.name)}（${esc(l.batch)}）</option>`).join('');
  let v = VIEW; if (S.mode === 'trainer' && !['trainer'].includes(v) && !v.startsWith('ch-')) v = 'trainer';
  $('main').innerHTML = v === 'trainer' ? vTrainer() : v === 'roleplay' ? vRoleplay() : v === 'test' ? vTest() : v.startsWith('ch-') && CH.some(c => 'ch-' + c.id === v) ? vChapter(v.slice(3)) : vHome();
  after(); window.claude?.hot?.snapshot?.(() => ({view: VIEW, rps: RPS, test: TEST}));
  EMB?.fit?.(true);
}
function go(v) { RPS = v === 'roleplay' ? RPS : null; if (location.hash.slice(1) !== v) location.hash = v; else { VIEW = v; render(); } window.scrollTo(0, 0); }
window.addEventListener('hashchange', () => { VIEW = location.hash.slice(1) || 'home'; if (VIEW !== 'roleplay') RPS = null; if (VIEW !== 'test') TEST = null; if (VIEW === 'trainer') S.mode = 'trainer'; else if (S.mode === 'trainer' && !VIEW.startsWith('ch-')) S.mode = 'learner'; render(); });
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); if (g.dataset.go === 'roleplay') RPS = null; go(g.dataset.go); } });

let SAMPLE, TTS, DICT;
function after() {
  const l = cur();
  document.querySelectorAll('.opt[data-q]').forEach(b => b.onclick = () => { const id = VIEW.slice(3), pr = l.prog[id]; pr.ans[+b.dataset.q] = +b.dataset.o; pr.ok = Object.values(pr.ans).filter(a => a === 0).length; if (Object.keys(pr.ans).length === 3) pr.done = true; save(); render(); });
  if ($('certBtn')) $('certBtn').onclick = cert;
  if ($('setSel')) $('setSel').onchange = e => { S.set = e.target.value; useSet(S.set); save(); render(); };
  document.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { RPS = {sc: b.dataset.rp, msgs: [], ended: false, result: null, tts: !!TTS}; render(); });
  if ($('rpCap')) use('sample').then(s => { SAMPLE = s; if (!s) $('rpCap').textContent = ' （AIロールプレイは、スイートの「保守・サポート」でAIのアクセスコードを入れると使えます）'; });
  if (RPS && !RPS.ended) {
    const send = async () => { const t = $('rpIn').value.trim(); if (!t) return; $('rpIn').value = ''; RPS.msgs.push({r: 'op', t}); render(); await custTurn(); };
    $('rpSend').onclick = send; $('rpIn').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } };
    $('tts').onchange = e => { RPS.tts = e.target.checked; };
    $('rpEnd').onclick = scoreRP;
    use('dictation').then(d => { DICT = d; if (d && $('mic')) { $('mic').hidden = false; $('mic').onclick = () => toggleMic(); } });
    use('tts').then(t => { TTS = t; if (!t && $('tts')) $('tts').parentElement.hidden = true; });
    const ch = $('chat'); ch.scrollTop = 1e9; $('rpIn').focus();
  }
  if ($('rpAgain')) $('rpAgain').onclick = () => { RPS = {sc: RPS.sc, msgs: [], ended: false, result: null, tts: RPS.tts}; render(); };
  if ($('rpList')) $('rpList').onclick = () => { RPS = null; render(); };
  if ($('tStart')) $('tStart').onclick = () => { const seed = Date.now() % 997; const pool = ALLQ.slice().sort((a, b) => hsh(a.k + seed) - hsh(b.k + seed)).slice(0, 15); TEST = {seed, qs: pool, ans: {}, done: false}; render(); };
  document.querySelectorAll('.opt[data-t]').forEach(b => b.onclick = () => { TEST.ans[+b.dataset.t] = +b.dataset.o; render(); });
  if ($('tSubmit')) $('tSubmit').onclick = () => { const n = TEST.qs.length; if (Object.keys(TEST.ans).length < n) { toast('未回答の問題があります'); return; } const ok = TEST.qs.filter((q, i) => TEST.ans[i] === 0).length; TEST.score = Math.round(ok / n * 100); TEST.done = true; l.test.n++; l.test.last = TEST.score; l.test.best = Math.max(l.test.best ?? 0, TEST.score); l.test.pass = l.test.pass || TEST.score >= 80; save(); render(); };
  if ($('tAgain')) $('tAgain').onclick = () => { TEST = null; render(); };
  if ($('addL')) $('addL').onclick = () => dlg('受講者を追加', '<label class="note">名前（社内の呼び方でOK）<input type="text" id="nN" style="width:100%"></label><label class="note">バッチ<input type="text" id="nB" style="width:100%" value="第6期"></label>', [{t: 'キャンセル', c: 'ghost'}, {t: '追加', c: 'pri', f: () => { const n = $('nN').value.trim(); if (!n) return false; const x = learner(n, $('nB').value.trim()); S.L.push(x); S.cur = x.id; save(); render(); }}]);
  document.querySelectorAll('[data-sel]').forEach(a => a.onclick = () => { S.cur = a.dataset.sel; save(); render(); });
  document.querySelectorAll('[data-st]').forEach(s => s.onchange = () => { S.L.find(x => x.id === s.dataset.st).status = s.value; save(); render(); });
  document.querySelectorAll('[data-g]').forEach(i => i.onchange = () => { const v = i.value.trim(); cur().g[+i.dataset.g][i.dataset.k] = v === '' ? null : num(v); save(); render(); });
  if ($('base')) $('base').onchange = e => { const v = num(e.target.value); if (isFinite(v)) { S.base = v; save(); render(); } };
}
async function toggleMic() {
  const b = $('mic'); if (!DICT) return;
  if (b.classList.contains('on')) { try { await DICT.stop(); } catch (e) {} b.classList.remove('on'); return; }
  const base = $('rpIn').value; let fin = '';
  DICT.onPartial?.(({text}) => { if ($('rpIn')) $('rpIn').value = base + fin + text; });
  DICT.onFinal?.(({text}) => { fin += text; if ($('rpIn')) $('rpIn').value = base + fin; });
  DICT.onState?.(({state}) => { if ($('mic')) $('mic').classList.toggle('on', state === 'listening'); });
  DICT.start().catch(e => { b.classList.remove('on'); if (e?.code === 'not_granted') { DICT = null; b.hidden = true; } });
}
function rpPrompt(sc) {
  return `${sc.voc ? `あなたは${SUITE?.case?.industryName ? SUITE.case.industryName + 'の会社' : 'ある会社'}のコールセンターに電話をかけてきたお客さまを演じます。` : SET.role}新人オペレーターの研修用のロールプレイです。
# あなたの設定（オペレーターには見せない）
${sc.persona}
# ルール
- お客さまのセリフだけを返す。1〜3文。説明やト書きは書かない。
- 自然な話し言葉で。オペレーターが聞いたことに答え、聞かれていない情報は自分から全部は言わない。
- オペレーターの対応が良ければ落ち着き、悪ければ不満を示す。
- 用件が片付いて会話が自然に終わったら、最後のセリフの末尾に [END] と書く。`;
}
async function custTurn() {
  const sc = rpFind(RPS.sc); if (!sc) return; SAMPLE = SAMPLE ?? await use('sample');
  if (!SAMPLE) { RPS.msgs.push({r: 'cu', t: '（AIロールプレイは、スイートの「保守・サポート」でAIのアクセスコードを入れると使えます）'}); render(); return; }
  const msgs = RPS.msgs.map((m, i) => ({role: m.r === 'op' ? 'user' : 'assistant', content: i === 0 ? rpPrompt(sc) + '\n\n# オペレーターの発言\n' + m.t : m.t}));
  const ch = $('chat'), d = document.createElement('div'); d.className = 'mc cu'; d.innerHTML = '<small>お客さま（AI）</small>…'; ch.appendChild(d); ch.scrollTop = 1e9;
  try { const r = await SAMPLE(msgs, {cache: false, onText: ({text}) => { d.innerHTML = '<small>お客さま（AI）</small>' + esc(text.replace('[END]', '')); ch.scrollTop = 1e9; }});
    let t = r.text.trim(); const end = /\[END\]/.test(t); t = t.replace(/\s*\[END\]\s*/g, '').trim();
    RPS.msgs.push({r: 'cu', t}); if (end) RPS.ended = true; render();
    if (RPS.tts && TTS) TTS.speak(t, {language: 'ja', voice: 'airy'}).catch(() => {});
    if (end) scoreRP();
  } catch (e) { d.remove(); toast(e?.code === 'rate_limited' ? '混み合っています。少し待ってから送ってください' : 'AIの応答を受け取れませんでした'); RPS.msgs.pop(); render(); }
}
async function scoreRP() {
  const sc = rpFind(RPS.sc); if (!sc) return; RPS.ended = true; SAMPLE = SAMPLE ?? await use('sample'); render();
  if (!SAMPLE) { RPS.result = {err: 'AIの採点は、スイートの「保守・サポート」でAIのアクセスコードを入れると使えます。'}; render(); return; }
  $('rpRes').innerHTML = '<div class="card"><p class="note">採点しています…</p></div>';
  const tr = RPS.msgs.map(m => (m.r === 'op' ? 'オペレーター：' : 'お客さま：') + m.t).join('\n');
  const prompt = `${SET.qa}として、次のロールプレイのオペレーターを採点してください。
# シナリオ\n${sc.t}：${sc.brief}\n# 会話\n${tr}
# 採点の観点（各1〜5点）
${SET.crit}
該当する場面がなかった項目は、行動から妥当に判断する。
# 出力（JSONのみ）
{"s":{${RUBRIC.map(([k]) => '"' + k + '":n').join(',')}},"good":["良かった点（2〜3個、具体的に）"],"improve":["直す点（2〜3個、具体的に）"],"better":[{"from":"オペレーターの実際の発言","to":"より良い言い方"}]}`;
  try {
    let o; if (SAMPLE.json) o = await SAMPLE.json(prompt, {cache: false}); else { const r = await SAMPLE(prompt, {cache: false}); o = JSON.parse(r.text.replace(/^[^{]*/, '').replace(/[^}]*$/, '')); }
    const s = {}; RUBRIC.forEach(([k]) => s[k] = Math.max(1, Math.min(5, Math.round(num(o?.s?.[k]) || 1))));
    const total = Math.round(Object.values(s).reduce((a, b) => a + b, 0) / (RUBRIC.length * 5) * 100);
    RPS.result = {s, total, good: (o.good || []).map(String).slice(0, 4), improve: (o.improve || []).map(String).slice(0, 4), better: (o.better || []).slice(0, 3).map(b => ({from: String(b.from || ''), to: String(b.to || '')}))};
    cur().rp.push({sc: sc.id, at: Date.now(), total, s}); save();
  } catch (e) { RPS.result = {err: 'AIの採点を受け取れませんでした。もう一度お試しください。'}; }
  render();
}
async function cert() {
  const l = cur(), d = today();
  const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>修了証 ${esc(l.name)}</title><style>body{font-family:"Noto Sans JP",serif;background:#fff;color:#14202e;display:grid;place-items:center;min-height:100vh;margin:0}.c{border:6px double #0b2a4a;padding:56px 72px;text-align:center;max-width:760px}h1{font-size:34px;letter-spacing:.2em;color:#0b2a4a}p{font-size:17px;line-height:1.9}.n{font-size:28px;font-weight:700;margin:18px 0}</style></head><body><div class="c"><h1>修 了 証</h1><div class="n">${esc(l.name)} 殿</div><p>あなたは${esc(SET.name.replace(/・?新人研修.*$/, ''))}の新人研修（全${CH.length}章・AIロールプレイ・修了テスト）を修了し、<br>修了テストで ${l.test.best} 点を取得したことを証します。</p><p>${d}<br>Alex CX Advisory</p></div></body></html>`;
  const ok = await saveFile(`certificate_${d}.html`, html, 'text/html'); toast(ok ? '修了証を保存しました' : '保存できませんでした');
}
/* top bar */
$('mL').onclick = () => { S.mode = 'learner'; save(); go('home'); };
$('mT').onclick = () => { S.mode = 'trainer'; save(); go('trainer'); };
$('who').onchange = e => { S.cur = e.target.value; RPS = null; TEST = null; save(); render(); };
$('bk').onclick = () => dlg('バックアップ', '<p class="note">受講者と結果をJSONで保存・復元します。</p>', [{t: '読み込む', c: 'ghost', f: () => { $('fileIn').click(); }}, {t: '保存', c: 'pri', f: () => { saveFile(`agent-training_${today()}.json`, JSON.stringify({app: 'agent-training', v: 1, S}, null, 1), 'application/json'); }}]);
$('fileIn').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const o = JSON.parse(await f.text()); if (o.app !== 'agent-training' || !Array.isArray(o.S?.L)) throw 0; S = o.S; save(); render(); toast('読み込みました'); } catch (x) { toast('このファイルは読み込めません'); } };
$('dlg').onclick = e => { if (e.target.id === 'dlg') $('dlg').hidden = true; };
/* suite link */
async function suiteLink() {
  EMB = await use('embed'); if (!EMB) return;
  const apply = inp => { try { if (!inp || inp.suite !== 'cx-suite' || typeof inp.caseId !== 'string') return; SUITE = inp; $('suiteTag').hidden = false; $('suiteTag').textContent = 'スイート連携：' + String(inp.case?.name || '').slice(0, 30); const sw = useSet(inp.case?.industry), sw2 = linkCohort(inp); emit(); if (sw || sw2 || !(VIEW === 'roleplay' && RPS)) render(); } catch (e) {} };
  apply(EMB.input?.()); EMB.onInput?.(apply); EMB.fit?.(true);
}
const boot = d => { S = load(); if (S.set) useSet(S.set); if (d?.view) VIEW = d.view; if (d?.rps) RPS = d.rps; if (d?.test) TEST = d.test; const h = location.hash.slice(1); if (h) VIEW = h; render(); suiteLink(); };
const hot = window.claude?.hot; if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
