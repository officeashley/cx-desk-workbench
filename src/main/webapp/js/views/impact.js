'use strict';
/* Impact measurement: before/after with 2σ rule, pilot vs control (difference-in-differences) */
const IMP_K = ['sl', 'aban', 'aht', 'fcr', 'rcr', 'csat', 'tr', 'occ', 'adh', 'abs', 'hold', 'vprev', 'vtotal'];
const impKeys = () => isOb() ? kkeys().concat(['vprev', 'vtotal']) : IMP_K.concat(indT().email ? ['erl', 'bl'] : []);
function impRows(c = C) { return c.imp.data[c.imp.metric] || (c.imp.data[c.imp.metric] = []); }
function impCalc(c = C) {
  const rows = impRows(c); if (rows.length < 3) return null;
  const s = clamp(nz(c.imp.start), 1, rows.length - 1), w = Math.max(2, nz(c.imp.win) || 8);
  const pre = rows.slice(Math.max(0, s - w), s), post = rows.slice(s, s + w), g = k => a => a.map(r => num(r[k]));
  const mb = mean(g('v')(pre)), ma = mean(g('v')(post)), sdb = sd(g('v')(pre)), diff = ma - mb, hi = !!kdef(c.imp.metric).hi;
  const good = hi ? diff > 0 : diff < 0, big = isFinite(sdb) && Math.abs(diff) > 2 * sdb;
  const did = (mean(g('p')(post)) - mean(g('p')(pre))) - (mean(g('c')(post)) - mean(g('c')(pre)));
  const verdict = !isFinite(diff) ? '—' : big ? (good ? L('効果あり', 'Effective') : L('悪化', 'Worse')) : L('ぶれの範囲（判定できない）', 'Within noise');
  return {s, w, pre: pre.length, post: post.length, mb, ma, diff, sdb, z: sdb ? diff / sdb : NaN, verdict, lv: big ? (good ? 'ok' : 'bad') : 'warn', did, hi};
}
function impRes() {
  const r = impCalc(), k = C.imp.metric; if (!r) return `<p class="note">${L('3週分以上のデータを入れてください。', 'Enter at least 3 weeks.')}</p>`;
  const d = kdef(k).d ?? 1;
  return `<div class="kpis"><div class="kpi"><div class="l">${L('導入前の平均', 'Before')}（${r.pre}${L('週', 'w')}）</div><div class="v num">${kval(k, r.mb)}</div></div><div class="kpi"><div class="l">${L('導入後の平均', 'After')}（${r.post}${L('週', 'w')}）</div><div class="v num">${kval(k, r.ma)}</div></div>
    <div class="kpi"><div class="l">${L('変化', 'Change')}</div><div class="v num ${r.lv === 'ok' ? 'up' : r.lv === 'bad' ? 'dn' : ''}">${r.diff > 0 ? '+' : ''}${fx(r.diff, d)}</div><div class="s">${L('ぶれ（σ）の', '')}${fx(Math.abs(r.z), 1)}${L('倍', '× σ')}</div></div>
    <div class="kpi"><div class="l">${L('判定（2σルール）', 'Verdict (2σ)')}</div><div class="v" style="font-size:20px">${chip(r.lv).replace(/>[^<]*</, '>' + esc(r.verdict) + '<')}</div><div class="s">σ = ${fx(r.sdb, d + 1)}</div></div>
    ${isFinite(r.did) ? `<div class="kpi"><div class="l">${L('差の差（パイロット−対照）', 'Diff-in-diff (pilot − control)')}</div><div class="v num">${r.did > 0 ? '+' : ''}${fx(r.did, d)}</div><div class="s">${L('季節や全体の動きを除いた効果', 'effect net of overall trend')}</div></div>` : ''}</div>`;
}
function impChart() {
  const rows = impRows(), r = impCalc(), k = C.imp.metric;
  const ser = [{name: L('全体', 'All'), color: '#3fa9f5', pts: rows.map(x => num(x.v))}];
  if (rows.some(x => isFinite(num(x.p)))) ser.push({name: L('パイロット', 'Pilot'), color: '#3ddc97', pts: rows.map(x => num(x.p))});
  if (rows.some(x => isFinite(num(x.c)))) ser.push({name: L('対照', 'Control'), color: '#909cae', pts: rows.map(x => num(x.c)), dash: true});
  lineChart('impSvg', rows.map(x => x.w), ser, {mark: r ? r.s - .5 : NaN, markLabel: L('導入', 'Start'), band: r && isFinite(r.sdb) ? [r.mb - 2 * r.sdb, r.mb + 2 * r.sdb] : null, yfmt: v => fx(v, kdef(k).d ?? 0)});
  $('impLeg').innerHTML = ser.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('') + `<span><i style="background:#3fa9f5;opacity:.3;height:8px"></i>${L('導入前の平均±2σ', 'Baseline ±2σ')}</span>`;
}
reg({
  id: 'impact', ja: '効果測定', en: 'Impact',
  view() {
    const rows = impRows();
    return `<div class="hdr"><h2>${L('効果測定', 'Impact measurement')}</h2></div>${discl('stat')}
    <p class="lead">${L('導入前と導入後の週次の数字を比べ、変化が導入前の週ごとのぶれ（標準偏差）の2倍を超えたら「効果あり」と判定します。パイロットと対照のチームを入れると、季節や全体の動きを除いた差（差の差）も出します。', 'Compares weekly values before and after; a change beyond 2× the baseline weekly SD counts as effective. Pilot vs control gives difference-in-differences.')}</p>
    <div class="card"><div class="fg">${fld('imp.metric', L('指標', 'Metric'), {t: 'sel', opts: impKeys().map(k => [k, kname(k)])})}${fld('imp.start', L('導入した週', 'Start week'), {t: 'sel', opts: rows.map((r, i) => [i, r.w || String(i + 1)]).slice(1)})}${fld('imp.win', L('比べる期間', 'Window'), {t: 'num', unit: L('週', 'w')})}</div></div>
    <div class="card" id="impRes">${impRes()}</div>
    <div class="card"><svg id="impSvg" class="ch" role="img" aria-label="trend"></svg><div class="legend" id="impLeg"></div></div>
    <div class="card"><div class="hdr"><h3 style="margin:0">${L('週次データ', 'Weekly data')}</h3><span class="sp"></span><button class="btn sm" id="impPaste">${L('CSVを貼り付け', 'Paste CSV')}</button><button class="btn sm" id="impAdd">＋ ${L('週を追加', 'Add week')}</button></div>
      <div class="scroll"><table><thead><tr><th>${L('週', 'Week')}</th><th>${L('全体', 'All')}</th><th>${L('パイロット', 'Pilot')}</th><th>${L('対照', 'Control')}</th><th style="min-width:200px">${L('メモ（季節・キャンペーン・人員の変化）', 'Note (season, campaign, staffing)')}</th><th></th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td>${cin(`imp.data.${C.imp.metric}.${i}.w`, {w: '80px'})}</td>${['v', 'p', 'c'].map(k => `<td>${cin(`imp.data.${C.imp.metric}.${i}.${k}`, {t: 'num', w: '70px'})}</td>`).join('')}<td>${cin(`imp.data.${C.imp.metric}.${i}.note`)}</td><td><button class="btn sm ghost" data-idel="${i}" aria-label="delete">×</button></td></tr>`).join('') || `<tr><td colspan="6" class="note">${L('「週を追加」か「CSVを貼り付け」で始めます', 'Add weeks or paste CSV')}</td></tr>`}</tbody></table></div></div>
    <div class="card"><div class="row"><button class="btn ai" id="impAI">✦ ${L('効果の説明文をAIで', 'Explain the impact with AI')}</button></div><div id="impAIBox" class="aiBox" hidden></div></div>`;
  },
  after() {
    ['f_imp_metric', 'f_imp_start'].forEach(i => $(i) && ($(i).dataset.rerender = ''));
    impChart();
    document.querySelectorAll('[data-idel]').forEach(b => b.onclick = () => { impRows().splice(+b.dataset.idel, 1); touch(); render(); });
    $('impAdd').onclick = () => { const r = impRows(); r.push({w: 'W' + String(r.length + 1).padStart(2, '0'), v: null}); touch(); render(); };
    $('impPaste').onclick = () => dlg(L('CSVを貼り付け', 'Paste CSV'), `<p class="note">${L('1行1週：週,全体[,パイロット,対照,メモ]。今の指標の表を置き換えます。', 'One week per line: week,all[,pilot,control,note]. Replaces this metric’s table.')}</p><textarea id="impTxt" rows="8" placeholder="W01,48\nW02,50"></textarea>`,
      [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('取り込む', 'Import'), cls: 'pri', fn: () => { const out = $('impTxt').value.split(/\r?\n/).map(l => l.split(/[,\t]/).map(x => x.trim())).filter(p => p[0] && isFinite(num(p[1]))).map(p => ({w: p[0], v: num(p[1]), p: isFinite(num(p[2])) ? num(p[2]) : null, c: isFinite(num(p[3])) ? num(p[3]) : null, note: p[4] || ''})); if (!out.length) { toast(L('読める行がありません', 'No readable lines')); return false; } C.imp.data[C.imp.metric] = out; C.imp.start = Math.min(out.length - 1, Math.floor(out.length / 2)); touch(); render(); }}]);
    $('impAI').onclick = () => aiInline('impAIBox', '効果測定の結果を、クライアントのMBRで説明する文章にしてください。結論（効果があったか）、数字の根拠（導入前後の平均、変化、σとの比較、差の差があればその値）、効果以外に考えられる要因（メモ欄を参照）、次に確かめること。', {extra: '# 週次データ\n' + impRows().map(r => [r.w, r.v, r.p ?? '', r.c ?? '', r.note || ''].join(',')).join('\n')});
  },
  upd() { $('impRes').innerHTML = impRes(); impChart(); },
  ai: () => [{ja: '効果の説明文', en: 'Explain the impact', p: '効果測定の結果を、MBRで説明する文章にしてください。'}]
});
