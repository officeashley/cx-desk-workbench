'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const KEY = 'talk-scripts.v1', COLW = 340, ROWH = 80, NW = 214, NH = 62;
let Z = 1;
let S, VIEW = 'tree', SEL = null, RUN = null, EMB = null, SUITE = null, SAMPLE;
const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && Array.isArray(o.list) && o.list.length) return o; } catch (e) {} const a = fromSample(S_INS), b = fromSample(S_EC); return {v: 1, cur: a.id, list: [a, b]}; };
let saveT; const save = () => { const c = cur(); if (c) c.updated = Date.now(); if (SUITE?.caseId && S.cur) { S.byCase = S.byCase || {}; S.byCase[SUITE.caseId] = S.cur; } clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} emit(); }, 400); };
const cur = () => S.list.find(x => x.id === S.cur) || S.list[0];
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };
function dlg(t, b, btns) { $('dT').textContent = t; $('dB').innerHTML = b; $('dF').innerHTML = ''; btns.forEach(x => { const e = document.createElement('button'); e.className = 'btn ' + (x.c || ''); e.textContent = x.t; e.onclick = async () => { const r = x.f ? await x.f() : undefined; if (r !== false) $('dlg').hidden = true; }; $('dF').appendChild(e); }); $('dlg').hidden = false; }
/* default call purpose for the AI draft, by suite industry */
const TASK_BY_IND = {ec: '注文した商品が届かないという問い合わせ', tsob: '宿泊体験＋説明会のアポを取る発信（宿泊者・ホテル会員のリスト）', temu: '配送が遅れている・届かないという問い合わせ'};
async function use(n) { try { return (await window.claude?.use?.(n)) || null; } catch (e) { return null; } }
async function saveFile(name, data, mime) { const blob = new Blob([data], {type: mime}); const dl = await use('downloads'); if (dl) { try { await dl.save({filename: name, data: blob}); return true; } catch (e) { return false; } } try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); return true; } catch (e) { return false; } }
const nid = () => 'n' + Math.random().toString(36).slice(2, 8);
const tc = t => (NTYPE[t] || NTYPE.say)[1], tl = t => (NTYPE[t] || NTYPE.say)[0];

/* ---------- tree layout: spanning forest; shared steps (closing, end, 3+ incoming) become their own subtrees, linked by pills ---------- */
function layout(sc) {
  const N = sc.nodes, indeg = {};
  Object.values(N).forEach(n => n.opts.forEach(o => { if (N[o.to]) indeg[o.to] = (indeg[o.to] || 0) + 1; }));
  const shared = id => id !== sc.root && (['close', 'end'].includes(N[id]?.type) || (indeg[id] || 0) >= 3);
  const placed = {}, items = [], edges = [], roots = [sc.root], order = [];
  let row = 0, maxD = 0;
  function visit(id, d) {
    placed[id] = true; maxD = Math.max(maxD, d);
    const kids = [];
    (N[id].opts || []).forEach(o => {
      if (!N[o.to]) return;
      if (placed[o.to] || shared(o.to)) { if (shared(o.to) && !roots.includes(o.to)) roots.push(o.to); const p = {pill: true, ref: o.to, label: o.label, d: d + 1, y: row++}; items.push(p); kids.push(p); edges.push([id, p, o.label]); }
      else { const k = visit(o.to, d + 1); kids.push(k); edges.push([id, k, o.label]); }
    });
    const me = {id, d, y: kids.length ? (kids[0].y + kids[kids.length - 1].y) / 2 : row++};
    items.push(me); return me;
  }
  for (let i = 0; i < roots.length; i++) { if (!placed[roots[i]] && N[roots[i]]) { if (i) row += .6; visit(roots[i], 0); order.push(roots[i]); } }
  Object.keys(N).forEach(id => { if (!placed[id]) { row += .6; visit(id, 0); } });
  const pos = {}; items.forEach(it => { if (!it.pill) pos[it.id] = it; });
  return {items, edges, pos, W: (maxD + 1) * COLW + 60, H: row * ROWH + 40};
}
function vTree() {
  const sc = cur(), L = layout(sc), X = d => 20 + d * COLW, Y = y => 20 + y * ROWH;
  const ctr = it => [X(it.d), Y(it.y) + NH / 2];
  let svg = '';
  L.edges.forEach(([pid, k, label]) => { const p = L.pos[pid]; if (!p) return; const x1 = X(p.d) + NW, y1 = Y(p.y) + NH / 2, [x2, y2] = ctr(k), mx = (x1 + x2) / 2;
    svg += `<path d="M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" fill="none" stroke="${k.pill ? '#3b4656' : '#4b5a6e'}" stroke-width="1.6"${k.pill ? ' stroke-dasharray="4 4"' : ''}/>`;
    const raw = String(label || ''), lab = raw.length > 10 ? raw.slice(0, 9) + '…' : raw; if (lab) { const lx = x2 - 8, ly = y2 - 7, w = lab.length * 11 + 10; svg += `<rect x="${lx - w + 4}" y="${ly - 12}" width="${w}" height="17" rx="4" fill="#0b0f15" opacity=".95"/><text x="${lx}" y="${ly + 1}" text-anchor="end"><title>${esc(raw)}</title>${esc(lab)}</text>`; } });
  const path = new Set(RUN?.hist?.map(h => h.id) || []);
  const html = L.items.map(it => it.pill
    ? `<button class="pill" data-n="${esc(it.ref)}" style="left:${X(it.d)}px;top:${Y(it.y)}px" title="${esc(sc.nodes[it.ref]?.title)}">↪ ${esc(sc.nodes[it.ref]?.title || '')}</button>`
    : (n => `<button class="nd${SEL === n.id ? ' sel' : ''}${path.has(n.id) ? ' path' : ''}" data-n="${esc(n.id)}" style="--c:${tc(n.type)};left:${X(it.d)}px;top:${Y(it.y)}px"><span class="t">${esc(tl(n.type))}${n.id === sc.root ? ' · 開始' : ''}</span><b>${esc(n.title)}</b><span class="x">${esc(n.text)}</span></button>`)(sc.nodes[it.id])).join('');
  const nN = Object.keys(sc.nodes).length;
  return `<div class="wrap"><div><div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><h2>${esc(sc.name)}</h2>${sc.sample ? '<span class="tag">サンプル</span>' : ''}<span class="note">${esc(sc.industry || '')} · ${nN}ステップ</span></div>
    <div class="legend"><span class="zm" role="group" aria-label="表示の大きさ">${[[1, '100%'], [.75, '75%'], [.5, '50%']].map(([z, l]) => `<button class="btn sm${Z === z ? ' pri' : ''}" data-z="${z}">${l}</button>`).join('')}</span>${Object.entries(NTYPE).map(([k, [n, c]]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}<span>↪＝共通のステップへ</span></div>
    <div class="tree" id="tree" data-ry="${Y(L.pos[sc.root]?.y || 0)}"><div style="position:relative;width:${L.W * Z}px;height:${L.H * Z}px"><div class="cv" style="width:${L.W}px;height:${L.H}px;transform:scale(${Z})"><svg width="${L.W}" height="${L.H}">${svg}</svg>${html}</div></div></div></div>
    <div id="side">${sideHTML()}</div></div>`;
}
function sideHTML() {
  const sc = cur(), n = sc.nodes[SEL];
  const head = `<div class="card"><h3>スクリプト</h3><div class="fl"><label for="scName">名前</label><input type="text" id="scName" value="${esc(sc.name)}"></div><div class="fl"><label for="scInd">業種</label><input type="text" id="scInd" value="${esc(sc.industry || '')}"></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" id="bDup">複製</button><button class="btn sm ai" id="bChk">✦ コンプライアンス点検</button><button class="btn sm bad" id="bDelS">削除</button></div><div id="chkBox"></div></div>`;
  if (!n) return head + `<div class="card"><p class="note">ツリーのステップを押すと、ここで言い回しと分岐を編集できます。</p></div>`;
  const opts = Object.values(sc.nodes).filter(x => x.id !== n.id).map(x => [x.id, x.title]);
  return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">ステップの編集</h3><button class="btn sm ghost" id="bRunHere">ここから実行</button></div>
    <div class="fl" style="margin-top:8px"><label for="nTitle">見出し</label><input type="text" id="nTitle" value="${esc(n.title)}"></div>
    <div class="fl"><label for="nType">種類</label><select id="nType">${Object.entries(NTYPE).map(([k, [l]]) => `<option value="${k}"${n.type === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="fl"><label for="nText">オペレーターが話すこと</label><textarea id="nText" rows="4">${esc(n.text)}</textarea></div>
    <div class="fl"><label for="nNote">注意点・コツ（画面に小さく出ます）</label><textarea id="nNote" rows="2">${esc(n.note || '')}</textarea></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px"><button class="btn sm ai" id="bImp">✦ 言い回しをAIで整える</button></div><div id="impBox"></div>
    <h3>分岐（お客さまの反応・状況）</h3>${n.opts.map((o, i) => `<div class="opt"><input type="text" data-ol="${i}" value="${esc(o.label)}" aria-label="分岐の名前"><select data-ot="${i}" aria-label="次のステップ"><option value="">（未設定）</option>${opts.map(([id, t]) => `<option value="${esc(id)}"${o.to === id ? ' selected' : ''}>${esc(t)}</option>`).join('')}<option value="__new">＋ 新しいステップを作る</option></select><button class="btn sm ghost" data-od="${i}" aria-label="分岐を削除">×</button></div>`).join('') || '<p class="note">分岐がありません（終わりのステップ）。</p>'}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn sm" id="bAddO">＋ 分岐を追加</button>${n.id !== sc.root ? '<button class="btn sm bad" id="bDelN">このステップを削除</button>' : ''}</div></div>` + head;
}
/* ---------- run (operator) ---------- */
function vRun() {
  const sc = cur(); if (!RUN || RUN.sc !== sc.id) RUN = {sc: sc.id, at: sc.root, hist: [], t0: Date.now()};
  const n = sc.nodes[RUN.at]; if (!n) { RUN = null; return '<p class="note">開始のステップがありません。</p>'; }
  const end = !n.opts.length;
  return `<div class="run"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><b>${esc(sc.name)}</b><span class="sp"></span><span class="note" id="timer"></span><button class="btn sm" id="rBack"${RUN.hist.length ? '' : ' disabled'}>← 戻る</button><button class="btn sm ghost" id="rReset">最初から</button></div>
    <div class="rcard" style="--c:${tc(n.type)}"><span class="t">${esc(tl(n.type))}</span><h2>${esc(n.title)}</h2><div class="say">${esc(n.text)}</div>${n.note ? `<div class="tip">💡 ${esc(n.note)}</div>` : ''}
    ${end ? `<div style="margin-top:16px"><h3>通話の流れ（後処理のメモに使えます）</h3><ol style="padding-left:1.3em">${[...RUN.hist, {id: n.id}].map(h => `<li>${esc(sc.nodes[h.id]?.title)}${h.label ? ` <span class="note">→ ${esc(h.label)}</span>` : ''}</li>`).join('')}</ol><button class="btn sm" id="rCopy">メモをコピー</button> <button class="btn sm pri" id="rReset2">次の電話へ</button></div>`
      : `<div class="choices">${n.opts.map((o, i) => `<button data-go="${i}"${sc.nodes[o.to] ? '' : ' disabled'}>${esc(o.label)} <span class="note">→ ${esc(sc.nodes[o.to]?.title || '未設定')}</span></button>`).join('')}</div>`}</div>
    <div class="crumbs">${RUN.hist.map(h => `<span>${esc(sc.nodes[h.id]?.title)}</span>`).join('')}<span style="background:var(--soft);color:var(--ink)">${esc(n.title)}</span></div>
    <p class="note">キーボードの数字キー（1〜9）でも分岐を選べます。</p></div>`;
}
function vText() {
  const sc = cur(), seen = new Set(); let out = '';
  const walk = (id, depth, via) => { const n = sc.nodes[id]; if (!n) return; const pad = '　'.repeat(depth);
    if (seen.has(id)) { out += `${pad}${via ? '［' + via + '］' : ''}↪ 「${n.title}」へ\n`; return; } seen.add(id);
    out += `${pad}${via ? '［' + via + '］' : ''}■ ${n.title}（${tl(n.type)}）\n${pad}　「${n.text}」\n${n.note ? pad + '　※' + n.note + '\n' : ''}`;
    n.opts.forEach(o => walk(o.to, depth + 1, o.label)); };
  walk(sc.root, 0, ''); Object.keys(sc.nodes).forEach(id => { if (!seen.has(id)) walk(id, 0, ''); });
  return `<div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><h2 style="margin:0">${esc(sc.name)}</h2><span class="sp"></span><button class="btn sm" id="tCopy">コピー</button><button class="btn sm" id="tSave">テキストで保存</button><button class="btn sm" id="tHtml">印刷用HTMLで保存</button></div>
    <pre id="txt" style="white-space:pre-wrap;font:14px/1.7 'Noto Sans JP',system-ui;margin-top:12px">${esc(out)}</pre></div>`;
}
/* ---------- render ---------- */
/* the suite's VOC analysis (masked aggregates only) */
const vocTask = r => `${r.n}${r.q?.length ? '（よくある件名：' + r.q.join('、') + '）' : ''}${r.pain ? '。主な不満：' + r.pain : ''}`;
function vocBrief() {
  const v = SUITE?.voc; if (!v) return '';
  return `\n# 顧客の声（VOC、ケース${v.n}件、個人情報は伏せ字）\n多い用件：${(v.reasons || []).slice(0, 6).map(r => `${r.n} ${r.share}%（防げた${r.prevent}%、主な不満：${r.pain || 'なし'}）`).join(' / ')}\n多い不満と声：${(v.themes || []).slice(0, 5).map(t => `【${t.ja} ${t.cnt}件】${(t.ex || []).join(' ／ ')}`).join(' ')}\n`;
}
function vVoc() {
  const v = SUITE?.voc;
  if (!v) return '<h2>顧客の声（VOC）から直す</h2><p class="note">スイートのVOC分析の結果がまだありません。スイートの「VOC分析」でケースを分類すると、ここに出ます。</p>';
  const cp = (id, title, txt) => txt ? `<div class="card"><div style="display:flex;gap:8px;align-items:center"><h3 style="margin:0">${title}</h3><span class="sp"></span><button class="btn sm" data-cp="${id}">コピー</button></div><div class="vocTxt" id="${id}">${esc(txt)}</div></div>` : '';
  return `<h2>顧客の声（VOC）から直す</h2><p class="note">スイートのVOC分析（ケース${Number(v.n).toLocaleString()}件、${esc(v.from)}〜${esc(v.to)}、個人情報は伏せ字）から、多い用件と不満を出しています。用件の「✦ AIで作る」で、その用件のスクリプトを作れます。</p>
  <div class="card"><div class="vscroll"><table class="vt"><thead><tr><th>用件</th><th class="r">件数</th><th class="r">構成比</th><th class="r">防げた</th><th>主な不満</th><th>よくある件名</th><th></th></tr></thead><tbody>
  ${(v.reasons || []).map((r, i) => `<tr><td><b>${esc(r.n)}</b></td><td class="r">${Number(r.cnt).toLocaleString()}</td><td class="r">${r.share}%</td><td class="r">${r.prevent}%</td><td>${esc(r.pain || '—')}</td><td class="note">${(r.q || []).map(esc).join('<br>')}</td><td><button class="btn sm ai" data-vr="${i}">✦ AIで作る</button></td></tr>`).join('')}</tbody></table></div></div>
  ${cp('vcScript', 'スクリプトの直す点（スイートで作った下書き）', v.out?.script)}${cp('vcFaq', 'FAQ案（スイートで作った下書き）', v.out?.faq)}
  ${v.out?.script || v.out?.faq ? '' : '<p class="note">スイートのVOC分析で「トークスクリプトの直す点」や「FAQ案」を作って保存すると、ここに出ます。</p>'}
  <div class="card"><h3>今のスクリプトをVOCで点検</h3><p class="note">「${esc(cur().name)}」を、VOCで多い不満と声に照らしてAIで点検します。</p><button class="btn ai" id="vChk">✦ VOCで点検</button><div id="chkBox"></div></div>`;
}
function render() {
  $('sel').innerHTML = S.list.map(s => `<option value="${s.id}"${s.id === S.cur ? ' selected' : ''}>${esc(s.name)}${s.sample ? '（サンプル）' : ''}</option>`).join('');
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.v === VIEW));
  const sc = cur(); if (SEL && !sc.nodes[SEL]) SEL = null;
  const t0 = $('tree'), keep = t0 && render.sc === sc.id && render.z === Z ? [t0.scrollLeft, t0.scrollTop] : null;
  $('tabVoc').hidden = !SUITE?.voc && VIEW !== 'voc';
  $('main').innerHTML = VIEW === 'run' ? vRun() : VIEW === 'text' ? vText() : VIEW === 'voc' ? vVoc() : vTree();
  const t1 = $('tree'); if (t1) { if (keep) { t1.scrollLeft = keep[0]; t1.scrollTop = keep[1]; } else { t1.scrollLeft = 0; t1.scrollTop = Math.max(0, +t1.dataset.ry * Z - t1.clientHeight / 3); } }
  render.sc = sc.id; render.z = Z;
  bind(); EMB?.fit?.(true); window.claude?.hot?.snapshot?.(() => ({view: VIEW, sel: SEL, run: RUN}));
}
function renderSide() { $('side').innerHTML = sideHTML(); bindSide(); }
function bind() {
  document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const jump = b.classList.contains('pill'); SEL = b.dataset.n; render(); if (jump) document.querySelector('.nd.sel')?.scrollIntoView({block: 'center', inline: 'center'}); });
  document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { Z = +b.dataset.z; render(); });
  if (VIEW === 'tree') bindSide();
  if (VIEW === 'run') {
    const sc = cur();
    document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => step(+b.dataset.go));
    $('rBack') && ($('rBack').onclick = () => { const h = RUN.hist.pop(); if (h) RUN.at = h.id; render(); });
    ['rReset', 'rReset2'].forEach(i => $(i) && ($(i).onclick = () => { RUN = null; render(); }));
    $('rCopy') && ($('rCopy').onclick = () => { const t = [...RUN.hist, {id: RUN.at}].map(h => sc.nodes[h.id].title + (h.label ? '（' + h.label + '）' : '')).join(' → '); navigator.clipboard?.writeText(t).then(() => toast('コピーしました'), () => {}); });
    clearInterval(render.ti); render.ti = setInterval(() => { const t = $('timer'); if (!t || !RUN) return clearInterval(render.ti); const s = Math.floor((Date.now() - RUN.t0) / 1000); t.textContent = `通話 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000);
  }
  if (VIEW === 'voc') {
    document.querySelectorAll('[data-vr]').forEach(b => b.onclick = () => { const r = SUITE?.voc?.reasons?.[+b.dataset.vr]; if (r) createAI({task: vocTask(r), rule: r.pain ? `VOCで多い不満「${r.pain}」を防ぐ言い回しと、先回りの案内を入れる。` : ''}); });
    document.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => navigator.clipboard?.writeText($(b.dataset.cp).innerText).then(() => toast('コピーしました'), () => {}));
    $('vChk') && ($('vChk').onclick = () => checkAI(true));
  }
  if (VIEW === 'text') {
    $('tCopy').onclick = () => navigator.clipboard?.writeText($('txt').innerText).then(() => toast('コピーしました'), () => {});
    $('tSave').onclick = () => saveFile('talk-script.txt', '\ufeff' + $('txt').innerText, 'text/plain');
    $('tHtml').onclick = () => saveFile('talk-script.html', `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>${esc(cur().name)}</title><style>body{font:15px/1.8 "Noto Sans JP",sans-serif;max-width:900px;margin:32px auto;padding:0 24px;color:#14202e}pre{white-space:pre-wrap;font:inherit}</style></head><body><h1>${esc(cur().name)}</h1><pre>${esc($('txt').innerText)}</pre></body></html>`, 'text/html');
  }
}
function step(i) { const sc = cur(), n = sc.nodes[RUN.at], o = n.opts[i]; if (!o || !sc.nodes[o.to]) return; RUN.hist.push({id: n.id, label: o.label}); RUN.at = o.to; render(); }
document.addEventListener('keydown', e => { if (VIEW === 'run' && /^[1-9]$/.test(e.key) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) step(+e.key - 1); });
function bindSide() {
  const sc = cur(), n = sc.nodes[SEL], redraw = () => render();
  $('scName').oninput = e => { sc.name = e.target.value; save(); $('sel').selectedOptions[0].textContent = sc.name; };
  $('scInd').oninput = e => { sc.industry = e.target.value; save(); };
  $('bDup').onclick = () => { const c = JSON.parse(JSON.stringify(sc)); c.id = 'sc' + Math.random().toString(36).slice(2, 8); c.name += '（コピー）'; c.sample = false; S.list.push(c); S.cur = c.id; SEL = null; save(); render(); };
  $('bDelS').onclick = () => dlg('このスクリプトを削除しますか', `<p>「${esc(sc.name)}」を削除します。元に戻せません。</p>`, [{t: 'キャンセル', c: 'ghost'}, {t: '削除', c: 'bad', f: () => { S.list = S.list.filter(x => x !== sc); if (!S.list.length) S.list.push(fromSample(S_INS)); S.cur = S.list[0].id; SEL = null; RUN = null; save(); render(); }}]);
  $('bChk').onclick = () => checkAI();
  if (!n) return;
  $('nTitle').oninput = e => { n.title = e.target.value; save(); }; $('nTitle').onchange = redraw;
  $('nType').onchange = e => { n.type = e.target.value; save(); redraw(); };
  $('nText').oninput = e => { n.text = e.target.value; save(); }; $('nText').onchange = redraw;
  $('nNote').oninput = e => { n.note = e.target.value; save(); };
  document.querySelectorAll('[data-ol]').forEach(i => { i.oninput = () => { n.opts[+i.dataset.ol].label = i.value; save(); }; i.onchange = redraw; });
  document.querySelectorAll('[data-ot]').forEach(s => s.onchange = () => { const k = +s.dataset.ot; if (s.value === '__new') { const id = nid(); sc.nodes[id] = {id, type: 'say', title: n.opts[k].label || '新しいステップ', text: '', note: '', opts: []}; n.opts[k].to = id; SEL = id; } else n.opts[k].to = s.value; save(); redraw(); });
  document.querySelectorAll('[data-od]').forEach(b => b.onclick = () => { n.opts.splice(+b.dataset.od, 1); save(); redraw(); });
  $('bAddO').onclick = () => { n.opts.push({label: '新しい分岐', to: ''}); save(); renderSide(); };
  $('bDelN') && ($('bDelN').onclick = () => dlg('このステップを削除しますか', `<p>「${esc(n.title)}」を削除します。ここにつながる分岐は「未設定」になります。</p>`, [{t: 'キャンセル', c: 'ghost'}, {t: '削除', c: 'bad', f: () => { delete sc.nodes[n.id]; Object.values(sc.nodes).forEach(x => x.opts.forEach(o => { if (o.to === n.id) o.to = ''; })); SEL = null; save(); render(); }}]));
  $('bRunHere').onclick = () => { RUN = {sc: sc.id, at: n.id, hist: [], t0: Date.now()}; VIEW = 'run'; location.hash = 'run'; render(); };
  $('bImp').onclick = () => improveAI(n);
}
/* ---------- AI ---------- */
const AIRULE = '日本のコールセンターのトークスクリプトとして、丁寧で自然な話し言葉（敬語・クッション言葉）にする。断定的な約束（支払いの可否など）をしない。個人情報の扱いと本人確認を守る。';
async function improveAI(n) {
  SAMPLE = SAMPLE ?? await use('sample'); const box = $('impBox');
  if (!SAMPLE) { box.innerHTML = '<div class="aibox note">AIは、スイートの「保守・サポート」でAIのアクセスコードを入れると使えます。</div>'; return; }
  box.innerHTML = '<div class="aibox note">整えています…</div>';
  try { const r = await SAMPLE(`${AIRULE}\n次のステップの「オペレーターが話すこと」を、より良い言い回しにしてください。意味は変えず、1〜3文。言い回しだけを出力。\n# 業種\n${cur().industry || ''}\n# ステップ\n${n.title}\n# 今の言い回し\n${n.text}\n# 注意点\n${n.note || ''}`, {cache: false});
    const t = r.text.trim().replace(/^「|」$/g, ''); box.innerHTML = `<div class="aibox"><div>${esc(t)}</div><div style="margin-top:8px"><button class="btn sm pri" id="impOk">この言い回しにする</button></div></div>`;
    $('impOk').onclick = () => { n.text = t; save(); render(); toast('反映しました'); };
  } catch (e) { box.innerHTML = '<div class="aibox note">AIの応答を受け取れませんでした。</div>'; }
}
async function checkAI(withVoc) {
  SAMPLE = SAMPLE ?? await use('sample'); const box = $('chkBox');
  if (!SAMPLE) { box.innerHTML = '<div class="aibox note">AIは、スイートの「保守・サポート」でAIのアクセスコードを入れると使えます。</div>'; return; }
  box.innerHTML = '<div class="aibox note">点検しています…</div>';
  const sc = cur(), txt = Object.values(sc.nodes).map(n => `[${n.id}] ${n.title}（${tl(n.type)}）「${n.text}」 分岐: ${n.opts.map(o => o.label + '→' + (sc.nodes[o.to]?.title || '未設定')).join(' / ')}`).join('\n');
  try { const o = await SAMPLE.json(`コールセンターの品質管理（QA）担当として、次のトークスクリプトを点検してください。観点：本人確認の抜け、断定的な約束（支払い・金額・日付の言い切り）、不利な情報の伝え漏れ、苦情・エスカレーションの導線、行き止まり（分岐が未設定）、言葉づかい。\n# スクリプト：${sc.name}（${sc.industry || ''}）\n${txt}\n${withVoc === true ? vocBrief() + '追加の観点：VOCで多い不満を、このスクリプトで防げているか。防げていない不満ごとに、直す点を出す。\n' : ''}# 出力（JSONのみ）\n{"ok":["良い点"],"issues":[{"step":"ステップの見出し","problem":"問題","fix":"直し方"}]}`, {cache: false});
    box.innerHTML = `<div class="aibox"><b>良い点</b><ul class="cl">${(o.ok || []).slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('')}</ul><b>直す点</b><ul class="cl">${(o.issues || []).slice(0, 8).map(x => `<li><b>${esc(x.step)}</b>：${esc(x.problem)} → ${esc(x.fix)}</li>`).join('') || '<li>なし</li>'}</ul></div>`;
  } catch (e) { box.innerHTML = '<div class="aibox note">AIの応答を受け取れませんでした。</div>'; }
}
async function createAI(pre) {
  pre = pre && pre.task ? pre : null; const v0 = SUITE?.voc?.reasons?.[0];
  SAMPLE = SAMPLE ?? await use('sample');
  dlg('AIでスクリプトを作る', SAMPLE ? `<div class="fl"><label for="aInd">業種</label><input type="text" id="aInd" value="${esc(SUITE?.case?.industryName || '保険')}"></div><div class="fl"><label for="aTask">用件（どんな電話か）</label><input type="text" id="aTask" value="${esc(pre?.task || (v0 ? vocTask(v0) : (TASK_BY_IND[SUITE?.case?.industry] || '給付金の請求書類が届かないという問い合わせ')))}"></div><div class="fl"><label for="aRule">守ること・社内ルール（任意）</label><textarea id="aRule" rows="3" placeholder="例：本人確認は証券番号・氏名・生年月日。支払いの可否は言い切らない。">${esc(pre?.rule || '')}</textarea></div><p class="note">15〜30ステップ程度のツリーを作ります。できたら必ず中身を確認してください。</p><div id="aOut"></div>` : '<p class="note">AIは、スイートの「保守・サポート」でAIのアクセスコードを入れると使えます。</p>',
    SAMPLE ? [{t: 'キャンセル', c: 'ghost'}, {t: '作成', c: 'ai', f: async () => {
      $('aOut').innerHTML = '<div class="aibox note">作成しています（30秒ほど）…</div>';
      try {
        const o = await SAMPLE.json(`${AIRULE}\n次の条件で、コールセンターのトークスクリプトのツリーを作ってください。オープニング→用件の確認→（必要なら）本人確認→用件ごとの分岐→クロージング→終話の流れ。お客さまの反応や状況ごとに分岐させ、すべての分岐の行き先を決めること。行き止まりは終話だけ。\n# 業種\n${$('aInd').value}\n# 用件\n${$('aTask').value}\n# 守ること\n${$('aRule').value || '（特になし）'}\n# 出力（JSONのみ）\n{"name":"スクリプト名","root":"最初のステップのid","nodes":[{"id":"英数字","type":"open|ask|verify|say|esc|close|end","title":"見出し（15字以内）","text":"オペレーターが話すこと","note":"注意点","opts":[{"label":"分岐の名前","to":"行き先のid"}]}]}`, {cache: false, modelTier: 'default'});
        const sc = validate(o); if (!sc) throw 0;
        S.list.push(sc); S.cur = sc.id; SEL = null; RUN = null; VIEW = 'tree'; save(); render(); toast('作成しました。中身を確認してください');
      } catch (e) { $('aOut').innerHTML = '<div class="aibox note">うまく作れませんでした。用件を具体的にして、もう一度お試しください。</div>'; return false; }
    }}] : [{t: '閉じる', c: 'ghost'}]);
}
function validate(o) {
  if (!o || !Array.isArray(o.nodes) || !o.nodes.length) return null;
  const nodes = {}; o.nodes.slice(0, 80).forEach(n => { const id = String(n.id || '').replace(/[^\w-]/g, '').slice(0, 24); if (!id || nodes[id]) return; nodes[id] = {id, type: NTYPE[n.type] ? n.type : 'say', title: String(n.title || '').slice(0, 40), text: String(n.text || '').slice(0, 600), note: String(n.note || '').slice(0, 300), opts: (Array.isArray(n.opts) ? n.opts : []).slice(0, 9).map(x => ({label: String(x.label || '').slice(0, 40), to: String(x.to || '').replace(/[^\w-]/g, '')}))}; });
  Object.values(nodes).forEach(n => n.opts.forEach(x => { if (!nodes[x.to]) x.to = ''; }));
  const root = nodes[o.root] ? o.root : Object.keys(nodes)[0];
  return {id: 'sc' + Math.random().toString(36).slice(2, 8), name: String(o.name || 'AIで作ったスクリプト').slice(0, 60), industry: $('aInd')?.value || '', root, nodes, updated: Date.now()};
}
/* ---------- top bar ---------- */
$('sel').onchange = e => { S.cur = e.target.value; SEL = null; RUN = null; save(); render(); };
document.querySelectorAll('.tab').forEach(t => t.onclick = () => { VIEW = t.dataset.v; location.hash = VIEW; render(); });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (['tree', 'run', 'text', 'voc'].includes(h)) { VIEW = h; render(); } });
$('bNew').onclick = () => { const id = nid(), id2 = nid(); const sc = {id: 'sc' + Math.random().toString(36).slice(2, 8), name: '新しいスクリプト', industry: '', root: id, updated: Date.now(), nodes: {[id]: {id, type: 'open', title: 'オープニング', text: 'お電話ありがとうございます。○○、担当の△△でございます。', note: '', opts: [{label: 'ご用件を伺う', to: id2}]}, [id2]: {id: id2, type: 'ask', title: '用件の確認', text: '本日はどのようなご用件でしょうか。', note: '', opts: []}}}; S.list.push(sc); S.cur = sc.id; SEL = id2; VIEW = 'tree'; save(); render(); };
$('bAI').onclick = createAI;
$('bBk').onclick = () => dlg('バックアップ', '<p class="note">すべてのスクリプトをJSONで保存・復元します。</p>', [{t: '読み込む', c: 'ghost', f: () => { $('fileIn').click(); }}, {t: '保存', c: 'pri', f: () => { saveFile('talk-scripts.json', JSON.stringify({app: 'talk-scripts', v: 1, S}, null, 1), 'application/json'); }}]);
$('fileIn').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const o = JSON.parse(await f.text()); if (o.app !== 'talk-scripts' || !Array.isArray(o.S?.list)) throw 0; S = o.S; save(); render(); toast('読み込みました'); } catch (x) { toast('このファイルは読み込めません'); } };
$('dlg').onclick = e => { if (e.target.id === 'dlg') $('dlg').hidden = true; };
/* ---------- suite link ---------- */
function emit() { if (EMB && SUITE?.caseId) { try { EMB.emit({suite: 'cx-suite', tool: 'scr', caseId: SUITE.caseId, data: {scripts: S.list.length, steps: S.list.reduce((a, s) => a + Object.keys(s.nodes).length, 0), names: S.list.map(s => s.name).slice(0, 8)}}); } catch (e) {} } }
async function suiteLink() { EMB = await use('embed'); if (!EMB) return; const apply = inp => { if (!inp || inp.suite !== 'cx-suite' || typeof inp.caseId !== 'string') return; SUITE = inp; $('suiteTag').hidden = false; $('suiteTag').textContent = 'スイート連携：' + String(inp.case?.name || '').slice(0, 30); emit(); $('tabVoc').hidden = !inp.voc && VIEW !== 'voc';
    /* the first time a suite case is linked, open the sample script for its industry (added if missing) */
    const smp = SAMPLE_BY_IND[inp.case?.industry]; S.linked = S.linked || {}; S.byCase = S.byCase || {};
    const mine = S.byCase[inp.caseId]; S.indByCase = S.indByCase || {}; const ind = inp.case?.industry || '', was = S.indByCase[inp.caseId]; S.indByCase[inp.caseId] = ind; if (was !== ind) save();
    /* the case's industry changed since last time: open that industry's sample (the scripts already made stay in the list) */
    if (was !== undefined && was !== ind && smp) { let sc = S.list.find(x => x.sample && x.name === smp[0]); if (!sc) { sc = fromSample(smp); S.list.push(sc); } S.cur = sc.id; SEL = null; RUN = null; save(); render(); toast('業種が変わったので「' + smp[0] + '」を開きました'); return; }
    if (mine && S.list.some(x => x.id === mine)) { if (S.cur !== mine) { S.cur = mine; SEL = null; RUN = null; save(); render(); return; } }
    else if (smp) { let sc = S.list.find(x => x.sample && x.name === smp[0]); if (!sc) { sc = fromSample(smp); S.list.push(sc); } S.linked[inp.caseId] = 1; S.cur = sc.id; SEL = null; RUN = null; save(); render(); return; }
    else save(); /* a case without its own sample keeps the script that is open now */
    if (VIEW === 'voc') render(); }; apply(EMB.input?.()); EMB.onInput?.(apply); EMB.fit?.(true); }
const boot = d => { S = load(); if (d?.view) VIEW = d.view; if (d?.sel) SEL = d.sel; if (d?.run) RUN = d.run; const h = location.hash.slice(1); if (['tree', 'run', 'text', 'voc'].includes(h)) VIEW = h; render(); suiteLink(); };
const hot = window.claude?.hot; if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
