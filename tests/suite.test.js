import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSuite} from './helpers/loadSuite.js';
const S = loadSuite(), run = code => S.eval ? S.eval(code) : null;
import vm from 'node:vm';
const ev = code => vm.runInContext(code, S);

test('Erlang C matches a hand calculation (10 erlangs, 12 agents, 20 s, AHT 180 s)', () => {
  assert.ok(Math.abs(ev('erlangSL(12, 10, 180, 20)') - 0.6402) < 0.001);
  assert.equal(ev('erlangSL(10, 10, 180, 20)'), 0);
});
test('KPI thresholds follow the playbook, incl. two-sided AHT and temp-staff attrition', () => {
  assert.equal(ev("judge('sl', 85)"), 'ok');
  assert.equal(ev("judge('aban', 9)"), 'bad');
  ev("var c0 = clone(C); c0.industry = 'ec'; c0.temp = false; c0.kpi.tgt.aht = 6;");
  assert.equal(ev("judge('aht', 4.5, c0)"), 'bad');   // too short is flagged too
  assert.equal(ev("judge('aht', 6.4, c0)"), 'ok');
  assert.equal(ev("judge('attr', 28, c0)"), 'warn');
  ev('c0.temp = true;');
  assert.equal(ev("judge('attr', 28, c0)"), 'ok');
});
test('ROI follows the published formula', () => {
  const r = ev(`(() => { const a = autoCalc(C), v = C.vol, f = v.hpf * (1 - v.shrink / 100) * (v.occT / 100);
    return {fteB: a.fteB, hb: a.hb, f, gross: a.gross, net: a.net, mon: a.mon, init: a.init, roi3: a.roi3, gap: a.fteB - a.fteA, fte: v.fte}; })()`);
  assert.ok(Math.abs(r.fteB - r.hb / r.f) < 1e-9);
  assert.ok(Math.abs(r.gross - r.gap * r.fte) < 1e-6);
  assert.ok(Math.abs(r.net - (r.gross - r.mon)) < 1e-6);
  assert.ok(Math.abs(r.roi3 - (r.net * 36 - r.init) / r.init * 100) < 1e-9);
});
test('market defaults and migration of old placeholders', () => {
  assert.equal(ev('blankCase("ec").vol.fte'), 300000);
  assert.equal(ev('blankCase("ec").bpo.svr'), 10);
  assert.equal(ev("(() => { const c = blankCase('ec'); c.vol.fte = 380000; Object.assign(c.bpo, {fte: 380000, svr: 12, svc: 550000}); normCase(c); return [c.vol.fte, c.bpo.fte, c.bpo.svr, c.bpo.svc].join(','); })()"), '300000,300000,10,400000');
  assert.equal(ev("(() => { const c = blankCase('ec'); c.vol.fte = 350000; normCase(c); return c.vol.fte; })()"), 350000);
  assert.deepEqual(ev("JSON.stringify(leverOf('genai', blankCase('saas')).dfl)"), '[15,25,40]');
});
test('playbook migration keeps user edits and adds interview items once', () => {
  const r = ev("(() => { const pb = clone(PB_DEFAULT); pb.plays = ['自分の打ち手']; pb.mig = ['cb-csat']; const a = fixPB(pb); const b = fixPB(a); return {n: a.plays.length, kept: a.plays.includes('自分の打ち手'), stable: b.plays.length === a.plays.length, cases: a.cases.length}; })()");
  assert.ok(r.kept); assert.ok(r.n > 1); assert.ok(r.stable); assert.equal(r.cases, 3);
});
test('task schedule: business days and dependencies', () => {
  assert.equal(ev("bizAdd('2026-12-25', 1)"), '2026-12-28');
  const ok = ev("(() => { const T = pmState().tasks; T[4].due = dAdd(T[4].due, 10); pmReschedule(); return T.every(t => { const d = T.find(x => x.id === t.dep); return !d || t.status === 'done' || t.start > d.due; }); })()");
  assert.ok(ok);
  assert.equal(ev("raciIssues().length >= 1"), true);
});
test('Salesforce CSV: personal-data columns are never read', () => {
  const csv = '"通話開始日時","所有者","取引先名","電話番号","通話時間","保留時間","応答までの時間","通話種別"\n"2026/12/01 09:05","Sato Hanako","Yamada Taro","090-1111-2222","310","30","12","着信"\n"2026/12/01 09:20","Sato Hanako","Suzuki Ken","080-3333-4444","420","0","40","着信"\n';
  const out = ev(`(() => { const rows = sfParse(${JSON.stringify(csv)}); const hi = sfHeaderIdx(rows); const head = rows[hi]; const type = sfGuessType(head); const map = sfMap(head, type); const {recs} = sfRecords(rows, hi, map, type, 'ymd', 'salt'); const agg = sfAggregate(recs, type, 20); return JSON.stringify({recs, agg, n: recs.length}); })()`);
  assert.ok(!/Yamada|Suzuki|090-|080-/.test(out), 'customer names and phone numbers must not appear');
  assert.ok(!/Sato Hanako/.test(out), 'agent names are replaced with pseudonyms');
  assert.equal(JSON.parse(out).n, 2);
});
test('search normalises katakana and finds aliases', () => {
  assert.equal(ev("snorm('シフト')"), ev("snorm('しふと')"));
  assert.equal(ev("snorm('ＲＯＩ')"), 'roi');
});
test('terms and disclaimers are in place', () => {
  assert.equal(ev('TERMS_VER'), '1.2');
  assert.match(ev("disclText('calc')"), /保証/);
  assert.match(ev("disclText('labor')"), /社会保険労務士/);
});
test('VOC masking hides contact details and names', () => {
  const m = t => ev(`vocMask(${JSON.stringify(t)})`);
  assert.equal(m('山田花子様から、090-1234-5678に折り返し。taro@example.com'), '〇〇様から、［電話］に折り返し。［メール］');
  assert.equal(m('〒100-0005 東京都千代田区丸の内1丁目2-3'), '［郵便番号］ ［住所］');
  assert.equal(m('カード4111-1111-1111-1111、証券番号A1234567、生年月日1980年5月3日'), 'カード［カード］、証券番号［番号］、生年月日［日付］');
  assert.equal(m('名義人：田中太郎 契約者名は高橋'), '名義人:［氏名］ 契約者名は［氏名］');
  assert.equal(m('お客様の担当者様に連絡'), 'お客様の担当者様に連絡'); // common words stay
});
test('VOC classification: theme, preventable / self-service / needs an agent', () => {
  assert.equal(ev("vocTheme('書類がまだ届かない。どうなっているのか')"), 'delay');
  assert.equal(ev("vocTheme('何度も電話しているのに解決しない')"), 'repeat');
  assert.equal(ev("vocTheme('担当者の態度が失礼だった')"), 'agent');
  assert.equal(ev("vocClass('delay', null, '')"), 'prevent');
  assert.equal(ev("vocClass('none', null, '住所変更の方法を教えて')"), 'self');
  assert.equal(ev("vocClass('none', null, '解約したい')"), 'human');
  assert.equal(ev("vocClass('none', {fd: true}, '再送してほしい')"), 'prevent');
});
test('VOC sample: aggregates keep no personal data and shares add up to 100', () => {
  ev("render = () => {}; toast = () => {}; C = normCase(demoCase()); vocLoad(new TextEncoder().encode(vocSample()).buffer, 's.csv'); VOC.recs = vocRecords(); C.voc = vocAgg(VOC.recs);");
  const saved = ev('JSON.stringify(C.voc)');
  for (const p of ['090-', '@example', '山田', '佐藤一郎', '千代田', '株式会社サンプル']) assert.ok(!saved.includes(p), p);
  assert.ok(ev('C.voc.n') > 300);
  assert.equal(ev("Math.round(vocPlan().reduce((s, p) => s + p.sh, 0) * 10) / 10"), 100);
  assert.ok(ev("C.voc.R.find(r => r.n.startsWith('書類の再送')).cls.prevent") > 0);
  assert.equal(ev("kdef('vprev').u"), '件');
});
test('VOC: column roles prefer Case Reason and Date Opened; e-commerce themes; self-introductions are masked', () => {
  const m = JSON.parse(ev("JSON.stringify(vocCols(['ケース番号', '作成日時', '完了日時', '種別', 'ケースの理由', '件名', '説明', '取引先責任者: 氏名']))"));
  assert.deepEqual([m.start, m.reason, m.subject, m.desc], [1, 4, 5, 6]);
  assert.equal(ev("vocTheme('箱を開けたら商品が破損していた')"), 'quality');
  assert.equal(ev("vocClass('quality', null, '')"), 'prevent');
  assert.equal(ev("vocTheme('返品して2週間たつが、まだ返金されない')"), 'delay');
  assert.equal(ev("vocClass('none', {fd: true}, '明日の配達を土曜日に変更したい')"), 'self'); // self-service wins over the failure-demand flag
  assert.equal(ev("vocMask('お世話になっております。山田 花子です。')"), 'お世話になっております。［氏名］です。');
});
test('VOC → Impact: the start week ignores a one-off spike, and the baseline leaves it out', () => {
  const P = '[56, 61, 59, 111, 102, 59, 61, 48, 61, 32, 40, 33]';
  assert.equal(ev(`vocStep(${P})`), 9);
  assert.deepEqual(JSON.parse(ev(`JSON.stringify(vocWin(${P}, 9))`)), {w: 4, out: 4});
});
test('Outbound timeshare: KPI set and appointment funnel arithmetic', () => {
  const r = ev(`(() => { const c = blankCase('tsob'); c.vol.month = 60000; c.vol.agents = 20; const o = obCalc(c);
    const ls = c.ob.lists, sh = ls.reduce((a, l) => a + l.sh, 0);
    const appt = ls.reduce((a, l) => a + 60000 * l.sh / sh * l.rpc / 100 * l.conv / 100, 0), shows = ls.reduce((a, l) => a + 60000 * l.sh / sh * l.rpc / 100 * l.conv / 100 * l.show / 100, 0);
    return {keys: kkeys(c).join(','), ob: isOb(c), hours: c.hours, appt: o.appt, eAppt: appt, deals: o.deals, eDeals: shows * o.close / 100, rev: o.rev, deal: c.ob.deal, cpa: o.cpa, labor: o.labor, other: o.other,
      conv: judge('conv', 12, c), dph: judge('dph', 10, c), cmpl: judge('cmpl', 3, c)}; })()`);
  assert.equal(r.ob, true); assert.equal(r.hours, '11:00-20:00');
  for (const k of ['dph', 'conn', 'rpc', 'conv', 'show', 'close', 'cpa', 'cmpl']) assert.ok(r.keys.split(',').includes(k), k);
  assert.ok(!r.keys.split(',').includes('sl'), 'no inbound service level for outbound');
  assert.ok(Math.abs(r.appt - r.eAppt) < 1e-6); assert.ok(Math.abs(r.deals - r.eDeals) < 1e-6);
  assert.ok(Math.abs(r.rev - r.deals * r.deal) < 1e-3); assert.ok(Math.abs(r.cpa - (r.labor + r.other) / r.appt) < 1e-6);
  assert.equal(r.conv, 'ok'); assert.equal(r.dph, 'bad'); assert.equal(r.cmpl, 'bad');
});
test('Temu: email KPIs are added and VOC uses the dedicated rows; e-commerce keeps wrong items under returns', () => {
  const r = ev(`(() => { const t = blankCase('temu'), e = blankCase('ec'), n = (c, s) => { const i = vocReasonIdx(s, '', c.reasons.rows); return i >= 0 ? c.reasons.rows[i].n : ''; };
    return {keys: kkeys(t).join(','), ecKeys: kkeys(e).join(','), wrong: n(t, '注文と違う商品が届いた'), lost: n(t, '配達済みになっているが届いていない'), track: n(t, '荷物がいつ届くか知りたい。追跡番号を教えて'),
      scam: n(t, 'Temuを名乗る不審なSMSが来た'), adj: n(t, '差額返金を申請したい'), ecWrong: n(e, '注文と違う色の商品が届いた'), ecBroken: n(e, '箱を開けたら商品が破損していた')}; })()`);
  assert.ok(r.keys.includes('erl') && r.keys.includes('bl')); assert.ok(!r.ecKeys.includes('erl'));
  assert.match(r.wrong, /不足・違う商品/); assert.match(r.lost, /^未着/); assert.match(r.track, /^配送状況/);
  assert.match(r.scam, /^不審な/); assert.match(r.adj, /^差額返金/);
  assert.match(r.ecWrong, /^返品/); assert.match(r.ecBroken, /^不具合/);
});
test('Demo cases: timeshare and Temu demos are complete and internally consistent', () => {
  const r = ev(`(() => { const o = demoCaseOb('demo-tsob'), t = demoCaseTemu('demo-temu'); normCase(o); normCase(t); const f = obCalc(o);
    return {ids: o.id + ',' + t.id, ind: o.industry + ',' + t.industry, demo: o.demo && t.demo, tasks: o.pm.tasks.length + ',' + t.pm.tasks.length,
      obTask: o.pm.tasks.some(x => /架電禁止/.test(x.title)), tmTask: t.pm.tasks.some(x => /メール/.test(x.title)),
      rpc: f.rpcR, conv: f.convR, show: f.showR, cpa: f.cpa, curRpc: o.kpi.cur.rpc, curConv: o.kpi.cur.conv, curShow: o.kpi.cur.show, curCpa: o.kpi.cur.cpa,
      obKeys: Object.keys(o.kpi.cur).every(k => kkeys(o).includes(k)), tmKeys: Object.keys(t.kpi.cur).every(k => kkeys(t).includes(k)),
      imp: Object.keys(o.imp.data).join(',') + '|' + Object.keys(t.imp.data).join(','), dlg: typeof DEMO_BY_IND.tsob + typeof DEMO_BY_IND.temu}; })()`);
  assert.equal(r.ids, 'demo-tsob,demo-temu'); assert.equal(r.ind, 'tsob,temu'); assert.ok(r.demo);
  assert.equal(r.tasks, '13,13'); assert.ok(r.obTask && r.tmTask);
  assert.ok(Math.abs(r.rpc - r.curRpc) < 1.5 && Math.abs(r.conv - r.curConv) < 1.5 && Math.abs(r.show - r.curShow) < 1.5, 'list funnel matches the current KPIs');
  assert.ok(Math.abs(r.cpa - r.curCpa) / r.curCpa < 0.05, 'cost per appointment matches');
  assert.ok(r.obKeys && r.tmKeys, 'every demo KPI is one the industry shows');
  assert.equal(r.imp, 'show,conv,cmpl|sl,erl,bl,aht'); assert.equal(r.dlg, 'functionfunction');
});
test('Email cases: replies within 24 hours and overdue backlog; phone FCR leaves email out; large exports do not overflow', () => {
  const r = ev(`(() => { const H = 36e5, t0 = Date.UTC(2026, 11, 1, 0, 0), mk = (dt, origin, endH, open, fcr) => ({t: t0 + dt * H, q: origin, em: /メール|web/i.test(origin) ? 1 : undefined, e: endH == null ? NaN : t0 + (dt + endH) * H, open: open ? 1 : 0, res: endH == null ? NaN : endH, fcr: /メール|web/i.test(origin) ? NaN : fcr});
    const recs = [mk(0, 'メール', 2), mk(1, 'メール', 30), mk(2, 'Web', null, 1), mk(70, 'メール', null, 1), mk(3, '電話', 0.1, 0, 1), mk(4, '電話', 5, 0, 0), mk(72, '電話', 0.1, 0, 1)];
    const a = sfAggregate(recs, 'case', 20); const big = []; for (let i = 0; i < 200000; i++) big.push({t: t0 + i * 1000, q: 'x', ans: 1, w: 5, aht: 300});
    const b = sfAggregate(big, 'voice', 20);
    return {erl: a.sum.erl, bl: a.sum.bl, fcr: a.sum.fcr, bigN: b.sum.n}; })()`);
  // email: 2h ok, 30h late, open & >24h old late, 2h-old open not yet due -> 1 of 3 on time
  assert.ok(Math.abs(r.erl - 100 / 3) < 0.01, 'reply rate ' + r.erl);
  assert.equal(r.bl, 1, 'one email still open past 24 hours at the end');
  assert.ok(Math.abs(r.fcr - 200 / 3) < 0.01, 'FCR on phone cases only');
  assert.equal(r.bigN, 200000);
});
test('Outbound workbench-style funnel is not in the suite; suite pieces: email intraday, BPO email cost, English names', () => {
  const r = ev(`(() => { const t = demoCaseTemu('x'); normCase(t); const keep = C; C = t; const e = rtaEmEval(t), bp = bpoCalc(t), names = (LANG = 'en', rn('不在・留守番電話')), back = (LANG = 'ja', rn('不在・留守番電話')); C = keep;
    return {need: e.need, lv: e.lv, cpcM: bp.cpcM, en: names, ja: back, rmOb: rmapOf(demoCaseOb('y')).length, rmTm: rmapOf(t).filter(x => String(x.i).startsWith('x')).length, gridOb: TPL.tsob.grid[0].n}; })()`);
  assert.ok(r.need >= 15 && r.need <= 19, 'email agents needed to clear by close ' + r.need); assert.equal(r.lv, 'bad');
  assert.equal(r.cpcM, 25000 * 400 + 14000 * 300); assert.equal(r.en, 'No answer / voicemail'); assert.equal(r.ja, '不在・留守番電話');
  assert.equal(r.rmOb, 14); assert.equal(r.rmTm, 4); assert.match(r.gridOb, /OJT/);
});
test('Outbound VOC: timeshare inquiries reach their rows; outbound-only rules leave other industries alone', () => {
  const r = ev(`(() => { const n = (ind, s, rv = '') => { const c = blankCase(ind), i = vocReasonIdx(s, rv, c.reasons.rows); return i >= 0 ? c.reasons.rows[i].n : ''; };
    return {cool: n('tsob', '先週の説明会で契約したが、クーリング・オフの手続きを知りたい。'), purpose: n('tsob', '宿泊の案内だと思ったら販売の説明会だった。販売目的だと最初に言ってほしかった。'),
      wrong: n('tsob', '知らない人あての電話がかかってきた。番号違いだと思う。'), member: n('tsob', '会員権のポイント制の仕組みを知りたい。'), back: n('tsob', '知らない番号から着信があったので折り返した。'),
      recall: n('tsob', '日中は出られない。19時以降にかけ直してほしい。'), decline: n('tsob', 'Webで資料請求をしたが、もう必要ない。'), rv: n('tsob', '', '再架電の希望'),
      insCool: n('ins', 'クーリング・オフしたい。'), ecPoint: n('ec', 'ポイントが使えない。'), ecRecall: n('ec', '注文をキャンセルしたい。夕方に電話してほしい。')}; })()`);
  assert.equal(r.cool, '架電停止の依頼・苦情'); assert.equal(r.purpose, '架電停止の依頼・苦情');
  assert.equal(r.wrong, '番号が使われていない・誤り'); assert.equal(r.member, '折り返し・問い合わせの受電'); assert.equal(r.back, '折り返し・問い合わせの受電');
  assert.equal(r.recall, '検討中・かけ直しの約束'); assert.equal(r.decline, '断られた（関心なし・時間がない）'); assert.equal(r.rv, '検討中・かけ直しの約束');
  assert.equal(r.insCool, '解約・減額'); assert.equal(r.ecPoint, '支払い・請求'); assert.equal(r.ecRecall, '注文の変更・キャンセル');
});
