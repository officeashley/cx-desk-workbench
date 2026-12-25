'use strict';
/* Salesforce report CSV import (voice calls, Omni-Channel agent work, cases, survey responses).
   Only the columns assigned to a role are read. Columns that look like personal data cannot be assigned.
   Agent names become pseudonymous IDs at read time. Only aggregates are saved with the case. */
const SF_TYPES = {
  voice: {ja: '音声通話（Salesforce Voice）', en: 'Voice calls (Salesforce Voice)', roles: ['start', 'accept', 'dur', 'hold', 'acw', 'wait', 'handle', 'ctype', 'dispo', 'queue', 'owner', 'fcr']},
  work: {ja: 'オムニチャネル作業（エージェント作業）', en: 'Omni-Channel agent work', roles: ['start', 'accept', 'wait', 'handle', 'acw', 'status', 'queue', 'owner']},
  case: {ja: 'ケース', en: 'Cases', roles: ['start', 'end', 'status', 'queue', 'owner', 'fcr', 'reopen', 'csat']},
  survey: {ja: 'アンケート回答（CSAT）', en: 'Survey responses (CSAT)', roles: ['start', 'csat', 'queue', 'owner']}
};
/* Role order matters: the first role whose pattern matches a header takes it. */
const SF_ROLES = [
  ['acw', '後処理時間（秒）', 'After-call work (s)', /後処理|after ?conversation|\bacw\b|wrap/i],
  ['hold', '保留時間（秒）', 'Hold time (s)', /保留時間|保留合計|hold ?(time|duration)|total ?hold/i],
  ['wait', '待ち時間・応答までの時間（秒）', 'Wait / speed to answer (s)', /待ち時間|待機時間|応答までの時間|応答速度|speed ?to ?answer|wait/i],
  ['handle', '処理時間（秒）', 'Handle time (s)', /処理時間|対応時間|handle ?time|アクティブ時間|active ?time/i],
  ['dur', '通話時間（秒）', 'Talk time (s)', /通話時間|通話の長さ|call ?duration|^duration/i],
  ['accept', '応答・承諾日時', 'Answered / accepted', /応答日時|通話応答|承諾日時|受諾日時|接続日時|accept|connect/i],
  ['end', '完了日時', 'Closed', /終了日時|完了日時|クローズ日時|close(d)? ?date|date\/time closed/i],
  ['start', '開始・受付日時', 'Started / opened', /通話開始|開始日時|着信日時|受付日時|作成日時|要求日時|リクエスト日時|回答日時|call ?start|start ?(date|time)|created ?date|date\/time opened|request(ed)? ?date|opened ?date|response ?date|completed ?date|submitted/i],
  ['ctype', '通話種別', 'Call type', /通話種別|通話タイプ|call ?type|方向|direction/i],
  ['dispo', '通話の結果', 'Disposition', /処理結果|通話の処理|処置|disposition|call ?result|resolution/i],
  ['fcr', '一次解決', 'First contact resolution', /一次解決|初回解決|\bfcr\b|first ?contact|closed when created|作成時に完了|作成時にクローズ/i],
  ['reopen', '再オープン', 'Reopened', /再オープン|reopen/i],
  ['csat', '満足度（数値）', 'Satisfaction (number)', /満足度|評価|スコア|csat|satisf|rating|score|回答値|number ?value|数値/i],
  ['status', '状況', 'Status', /状況|ステータス|状態|^status/i],
  ['queue', 'キュー・チャネル', 'Queue / channel', /キュー|queue|サービスチャネル|service ?channel|チャネル|channel|発生源|origin|窓口/i],
  ['owner', '担当者（仮IDに置換）', 'Agent (replaced by pseudonymous ID)', /所有者|担当者|ユーザー|オペレーター|エージェント|owner|^user|\bagent\b|assigned to/i]
];
const SF_ROLE = Object.fromEntries(SF_ROLES.map(r => [r[0], {ja: r[1], en: r[2], re: r[3]}]));
const SF_CUST = /取引先|contact|account|顧客|customer|契約者|会員/i;
const SF_OWNERISH = /所有者|担当者|ユーザー|オペレーター|エージェント|owner|user|\bagent\b|assigned to/i;
const SF_STRICT = /電話|携帯|phone|mobile|fax|メール|e-?mail|住所|address|郵便|zip|postal|生年月日|birth|件名|subject|説明|description|本文|body|コメント|comment|メモ|memo|\bnote|自由記述|transcript|文字起こし|録音|recording|発信者|発信元|caller|\bani\b|\bdnis\b|取引先|contact|account|顧客|customer|契約者|会員|証券|注文|ケース番号|case ?number|フリガナ|ふりがな|カナ|氏名|名前|ip ?addr|url/i;
const SF_SOFT = /番号|number|\bname\b|\bid\b|ＩＤ|ID$/i;
let SF = {raw: null, iv: null};

function sfState() { C.sfdc = C.sfdc || {salt: uid(), last: null, order: 'auto'}; return C.sfdc; }
/* ---------- reading ---------- */
function sfDecode(buf) {
  const u8 = new Uint8Array(buf);
  if (u8[0] === 0xEF && u8[1] === 0xBB && u8[2] === 0xBF) return {text: new TextDecoder('utf-8').decode(u8.subarray(3)), enc: 'UTF-8'};
  if (u8[0] === 0xFF && u8[1] === 0xFE) return {text: new TextDecoder('utf-16le').decode(u8.subarray(2)), enc: 'UTF-16'};
  try { return {text: new TextDecoder('utf-8', {fatal: true}).decode(u8), enc: 'UTF-8'}; } catch (e) {}
  try { return {text: new TextDecoder('shift_jis').decode(u8), enc: 'Shift_JIS'}; } catch (e) { return {text: new TextDecoder('utf-8').decode(u8), enc: 'UTF-8?'}; }
}
function sfParse(text) {
  const first = text.slice(0, 4000).split(/\r?\n/)[0] || '', delim = (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? '\t' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"' && cell === '') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
/* header row = the row among the first 10 with the most role matches */
function sfHeaderIdx(rows) {
  let best = 0, bi = 0;
  rows.slice(0, 10).forEach((r, i) => { const s = r.filter(h => h && SF_ROLES.some(x => x[3].test(h))).length; if (s > best) { best = s; bi = i; } });
  return bi;
}
function sfClass(h) {
  if (!h) return 'skip';
  if (SF_OWNERISH.test(h) && !SF_CUST.test(h)) return 'ok';
  if (/満足度|csat|satisfaction|\bnps\b/i.test(h) && !/電話|メール|住所|コメント|comment|自由記述|理由|reason|text/i.test(h)) return 'ok'; /* e.g. 顧客満足度: a score, not personal data */
  if (SF_STRICT.test(h)) return 'pii';
  if (SF_ROLES.some(r => r[3].test(h))) return 'ok';
  return SF_SOFT.test(h) ? 'pii' : 'ok';
}
function sfGuessType(head) {
  const t = head.join(' ');
  if (/通話|call ?(start|duration|type)|voice/i.test(t)) return 'voice';
  if (/承諾|要求日時|speed ?to ?answer|handle ?time|accept ?date|request ?date|サービスチャネル|service ?channel/i.test(t)) return 'work';
  if (/回答値|number ?value|survey|アンケート|質問|question/i.test(t) && !/ケース|case/i.test(t)) return 'survey';
  return 'case';
}
function sfMap(head, type) {
  const map = {}, roles = SF_TYPES[type].roles;
  head.forEach((h, i) => {
    if (sfClass(h) !== 'ok') return;
    const r = SF_ROLES.find(x => roles.includes(x[0]) && x[3].test(h) && map[x[0]] == null);
    if (r) map[r[0]] = i;
  });
  return map;
}
/* ---------- value parsers ---------- */
function sfDetectOrder(vals) { for (const v of vals) { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(v).trim()); if (m && +m[1] > 12) return 'dmy'; } return 'mdy'; }
function sfDate(s, order) {
  s = String(s || '').trim(); if (!s) return NaN;
  let m = /^(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})日?(?:[ T]+(午前|午後|AM|PM)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(AM|PM|午前|午後)?)?/i.exec(s), y, mo, d, h = 0, mi = 0, se = 0, ap;
  if (m) { [y, mo, d] = [+m[1], +m[2], +m[3]]; if (m[5] != null) { h = +m[5]; mi = +m[6]; se = +(m[7] || 0); } ap = m[4] || m[8]; }
  else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?/i.exec(s))) {
    const a = +m[1], b = +m[2]; y = +m[3]; [mo, d] = order === 'dmy' ? [b, a] : [a, b]; if (m[4] != null) { h = +m[4]; mi = +m[5]; se = +(m[6] || 0); } ap = m[7];
  } else { const t = Date.parse(s); return isFinite(t) ? t : NaN; }
  if (ap && /PM|午後/i.test(ap) && h < 12) h += 12; if (ap && /AM|午前/i.test(ap) && h === 12) h = 0;
  if (/Z|[+-]\d{2}:?\d{2}$/.test(s)) { const t = Date.parse(s); if (isFinite(t)) return t; }
  const t = new Date(y, mo - 1, d, h, mi, se).getTime(); return isFinite(t) ? t : NaN;
}
function sfDur(s) {
  s = String(s ?? '').trim().replace(/,/g, ''); if (!s) return NaN;
  if (/^-?\d+(\.\d+)?$/.test(s)) return +s;
  let m = /^(\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(s); if (m) return m[3] != null ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2];
  m = /(?:(\d+)\s*時間)?\s*(?:(\d+)\s*分)?\s*(?:(\d+)\s*秒)?/.exec(s); if (m && (m[1] || m[2] || m[3])) return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
  return NaN;
}
const sfBool = s => { s = String(s ?? '').trim(); if (/^(true|yes|y|1|はい|✓|checked|済|あり|有)$/i.test(s)) return 1; if (/^(false|no|n|0|いいえ|なし|無)$/i.test(s)) return 0; return NaN; };
const sfNum = s => { const n = parseFloat(String(s ?? '').replace(/[,\s%]/g, '')); return isFinite(n) ? n : NaN; };
function sfPseudo(name, salt) { let h = 0x811c9dc5; const s = salt + '|' + name; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return 'OP-' + h.toString(36).toUpperCase().padStart(7, '0').slice(-4); }
/* ---------- rows → records (only mapped columns are touched) ---------- */
function sfRecords(rows, hi, map, type, order, salt) {
  const get = (r, k) => map[k] != null ? r[map[k]] : undefined, out = [], width = rows[hi].length; let skipped = 0;
  const footer = /^(copyright|confidential|generated by|機密|作成者|著作権|総計|合計|grand total|total)/i, ob = (type === 'voice' || type === 'work') && isOb();
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i]; if (!r || r.every(c => !String(c).trim())) continue;
    if (footer.test(String(r[0] || '').trim())) continue;
    if (r.filter(c => String(c).trim()).length < Math.min(2, width)) { skipped++; continue; }
    const t = sfDate(get(r, 'start'), order); if (!isFinite(t)) { skipped++; continue; }
    const rec = {t, q: String(get(r, 'queue') ?? '').trim().slice(0, 40) || '—'};
    const own = String(get(r, 'owner') ?? '').trim(); rec.o = own ? sfPseudo(own, salt) : '';
    if (type === 'voice' || type === 'work') {
      const ct = String(get(r, 'ctype') ?? ''), st = String(get(r, 'status') ?? ''), dp = String(get(r, 'dispo') ?? '');
      if (ob) { /* outbound center: read the dials, leave inbound calls out */
        if (/internal|内線/i.test(ct) || (ct && /inbound|着信|受電|インバウンド/i.test(ct) && !/発信|outbound/i.test(ct))) continue;
        const acc = sfDate(get(r, 'accept'), order), dur = sfDur(get(r, 'dur')), hd = sfDur(get(r, 'handle')), acw = sfDur(get(r, 'acw')), txt = dp + ' ' + st;
        const noAns = /不在|留守|話中|応答なし|no.?answer|voicemail|busy|不通|無効|使われていない|invalid|wrong.?number|番号誤/i.test(txt);
        const appt = /アポ|予約|来場|appointment|booked/i.test(dp);
        const conn = appt || (!noAns && (map.accept != null ? isFinite(acc) : (isFinite(dur) && dur > 0) || (isFinite(hd) && hd > 0)));
        rec.ob = 1; rec.tr = 0; rec.conn = conn ? 1 : 0; rec.rpc = conn && (appt || !/本人以外|家族|受付|third.?party|gatekeeper/i.test(txt)) ? 1 : 0; rec.appt = appt ? 1 : 0;
        rec.dnc = rec.rpc && /架電停止|停止希望|かけないで|拒否|禁止|do.?not.?call|\bdnc\b|苦情|complain/i.test(txt) ? 1 : 0;
        rec.aht = conn ? (isFinite(hd) ? hd : isFinite(dur) ? dur + (isFinite(acw) ? acw : 0) : NaN) : NaN; rec.hold = sfDur(get(r, 'hold'));
        out.push(rec); continue;
      }
      if (/outbound|発信|アウトバウンド|callback|コールバック|internal|内線/i.test(ct)) continue;
      if (/declin|拒否|unavailable/i.test(st)) continue;
      rec.tr = /transfer|転送/i.test(ct) ? 1 : 0;
      const acc = sfDate(get(r, 'accept'), order); let w = sfDur(get(r, 'wait'));
      if (!isFinite(w) && isFinite(acc)) w = Math.max(0, (acc - t) / 1000);
      const dur = sfDur(get(r, 'dur')), hd = sfDur(get(r, 'handle')), acw = sfDur(get(r, 'acw'));
      const aband = /abandon|放棄|no.?answer|応答なし|missed|不在|cancel|キャンセル/i.test(dp + ' ' + st);
      rec.ans = aband ? 0 : (map.accept != null ? (isFinite(acc) ? 1 : 0) : ((isFinite(dur) && dur > 0) || (isFinite(hd) && hd > 0) ? 1 : (map.dur != null || map.handle != null ? 0 : 1)));
      rec.w = w; rec.hold = sfDur(get(r, 'hold')); rec.acw = acw;
      rec.aht = rec.ans ? (isFinite(hd) ? hd : isFinite(dur) ? dur + (isFinite(acw) ? acw : 0) : NaN) : NaN;
      rec.fcr = sfBool(get(r, 'fcr'));
    } else if (type === 'case') {
      const e = sfDate(get(r, 'end'), order); rec.res = isFinite(e) ? (e - t) / 3600000 : NaN;
      /* email and web-form cases: replied within 24 hours (closed time as the reply), and still open */
      if (/メール|e-?mail|web|フォーム|form|ポータル|portal/i.test(rec.q)) { const st = String(get(r, 'status') ?? ''); rec.em = 1; rec.e = e; rec.open = !isFinite(e) || (st && !/完了|クローズ|closed|resolved|解決/i.test(st)) ? 1 : 0; /* first-contact resolution is counted on phone and chat cases only */ }
      rec.fcr = rec.em ? NaN : sfBool(get(r, 'fcr')); rec.reo = sfBool(get(r, 'reopen')); rec.cs = sfNum(get(r, 'csat'));
    } else rec.cs = sfNum(get(r, 'csat'));
    out.push(rec);
  }
  return {recs: out, skipped};
}
/* ---------- aggregation ---------- */
const sfDay = t => { const d = new Date(t); return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0'); };
const sfWeek = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return sfDay(d.getTime()); };
const sfSlot = t => { const d = new Date(t); return sfDay(t) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + (d.getMinutes() < 30 ? '00' : '30'); };
function sfAcc() { return {eN: 0, eOk: 0, n: 0, tr: 0, ans: 0, ab: 0, hit: 0, wN: 0, wS: 0, aN: 0, aS: 0, hN: 0, hS: 0, fN: 0, fS: 0, cN: 0, cT: 0, cS: 0, rN: 0, rS: 0, oN: 0, oS: 0, xN: 0, xC: 0, xR: 0, xA: 0, xD: 0, xO: 0, hs: null}; }
const SF_EMH = 24; /* email reply deadline (hours) */
function sfAdd(a, r, slSec, top, tEnd) {
  if (r.tr) { a.tr++; return; }
  if (r.em) { const ok = isFinite(r.res) && !r.open ? (r.res <= SF_EMH ? 1 : 0) : isFinite(tEnd) && tEnd - r.t > SF_EMH * 36e5 ? 0 : NaN; if (isFinite(ok)) { a.eN++; a.eOk += ok; } }
  if (r.ob) { /* outbound dial; agent-hours = distinct clock hours in which the agent dialed */
    a.n++; a.xN++; a.xC += r.conn; a.xR += r.rpc; a.xA += r.appt; a.xD += r.dnc;
    if (r.o) { a.xO++; (a.hs || (a.hs = new Set())).add(r.o + '|' + sfDay(r.t) + ' ' + new Date(r.t).getHours()); }
    if (isFinite(r.aht)) { a.aN++; a.aS += r.aht; } if (isFinite(r.hold)) { a.hN++; a.hS += r.hold; } return;
  }
  a.n++;
  if (r.ans != null) { if (r.ans) a.ans++; else a.ab++; if (r.ans && isFinite(r.w)) { a.wN++; a.wS += r.w; if (r.w <= slSec) a.hit++; } }
  if (isFinite(r.aht)) { a.aN++; a.aS += r.aht; } if (isFinite(r.hold)) { a.hN++; a.hS += r.hold; }
  if (isFinite(r.fcr)) { a.fN++; a.fS += r.fcr; } if (isFinite(r.cs)) { a.cN++; a.cS += r.cs; if (r.cs >= top) a.cT++; }
  if (isFinite(r.res)) { a.rN++; a.rS += r.res; } if (isFinite(r.reo)) { a.oN++; a.oS += r.reo; }
}
function sfFin(a, hasWait, hasTr) {
  const p = (x, y) => y ? x / y * 100 : NaN, m = (x, y) => y ? x / y : NaN, base = a.ans + a.ab;
  return {n: a.n, sl: hasWait ? p(a.hit, base) : NaN, aban: base ? p(a.ab, base) : NaN, asa: m(a.wS, a.wN), aht: m(a.aS, a.aN) / 60, ahtS: m(a.aS, a.aN), hold: m(a.hS, a.hN),
    fcr: p(a.fS, a.fN), csat: p(a.cT, a.cN), csatAvg: m(a.cS, a.cN), tr: hasTr && a.n ? p(a.tr, a.n) : NaN, res: m(a.rS, a.rN), reopen: p(a.oS, a.oN),
    conn: p(a.xC, a.xN), rpc: p(a.xR, a.xN), conv: p(a.xA, a.xR), cmpl: p(a.xD, a.xR), dph: a.hs?.size ? a.xO / a.hs.size : NaN, appt: a.xN ? a.xA : NaN, erl: p(a.eOk, a.eN)};
}
/* overdue email backlog at a moment: opened more than 24 hours before it and not yet closed by then */
const sfBacklog = (recs, at) => recs.reduce((n, r) => n + (r.em && r.t <= at - SF_EMH * 36e5 && (!isFinite(r.e) || r.e > at) && (r.open || isFinite(r.e)) ? 1 : 0), 0);
function sfAggregate(recs, type, slSec) {
  let csMax = 0; recs.forEach(r => { if (isFinite(r.cs) && r.cs > csMax) csMax = r.cs; }); /* loops, not Math.max(...): large exports overflow the call stack */
  const top = csMax <= 5 ? 4 : csMax <= 10 ? 9 : 80;
  const hasWait = recs.some(r => isFinite(r.w)), hasTr = recs.some(r => r.tr === 1), all = sfAcc(), days = {}, weeks = {}, iv = {}, ag = {};
  let tEnd = -Infinity; recs.forEach(r => { if (r.t > tEnd) tEnd = r.t; });
  recs.forEach(r => {
    sfAdd(all, r, slSec, top, tEnd);
    const dk = sfDay(r.t), wk = sfWeek(r.t), sk = sfSlot(r.t) + '\u0000' + r.q;
    sfAdd(days[dk] || (days[dk] = sfAcc()), r, slSec, top, tEnd); sfAdd(weeks[wk] || (weeks[wk] = sfAcc()), r, slSec, top, tEnd);
    if (!r.tr) { const v = iv[sk] || (iv[sk] = {n: 0, aS: 0, aN: 0}); v.n++; if (isFinite(r.aht)) { v.aS += r.aht; v.aN++; } }
    if (r.o) sfAdd(ag[r.o] || (ag[r.o] = sfAcc()), r, slSec, top, tEnd);
  });
  let t0 = Infinity; recs.forEach(r => { if (r.t < t0) t0 = r.t; }); const t1 = tEnd, span = Math.max(1, Math.round((new Date(sfDay(t1)) - new Date(sfDay(t0))) / 864e5) + 1);
  const hasEm = recs.some(r => r.em);
  const sum = Object.assign(sfFin(all, hasWait, hasTr), hasEm ? {bl: sfBacklog(recs, tEnd)} : {}, {type, from: sfDay(t0), to: sfDay(t1), span, month: all.n / span * 30.4, csScale: csMax <= 5 ? 5 : csMax <= 10 ? 10 : 100, slSec, hasWait});
  const daily = Object.keys(days).sort().map(d => ({d, ...sfPick(sfFin(days[d], hasWait, hasTr))}));
  const weekly = Object.keys(weeks).sort().map(w => { const o = {w: w.slice(5), from: w, ...sfPick(sfFin(weeks[w], hasWait, hasTr))}; if (hasEm) o.bl = sfBacklog(recs, Math.min(tEnd, new Date(w).getTime() + 7 * 864e5 - 1)); return o; });
  let agents = Object.entries(ag).map(([id, a]) => ({id, ...sfPick(sfFin(a, hasWait, hasTr))})).filter(a => a.n >= 5).sort((a, b) => b.n - a.n).slice(0, 200);
  const has = v => v != null && Number.isFinite(v), key = agents.some(a => has(a.conv)) ? 'conv' : agents.some(a => has(a.fcr)) ? 'fcr' : agents.some(a => has(a.csat)) ? 'csat' : 'aht';
  if (agents.length >= 4) { const vals = agents.map(a => a[key]).filter(has).sort((x, y) => x - y), q = key === 'aht' ? vals[Math.floor(vals.length * .25)] : vals[Math.ceil(vals.length * .75) - 1]; agents.forEach(a => { a.top = has(a[key]) && (key === 'aht' ? a[key] <= q : a[key] >= q); }); }
  const ivRows = Object.entries(iv).map(([k, v]) => { const [dt, q] = k.split('\u0000'); return [dt, q, v.n, v.aN ? Math.round(v.aS / v.aN) : '']; }).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1);
  return {sum, daily, weekly, agents, topKey: key, iv: ivRows};
}
function sfPick(f) { const o = {}; ['n', 'sl', 'aban', 'aht', 'ahtS', 'asa', 'hold', 'fcr', 'csat', 'tr', 'res', 'reopen', 'conn', 'rpc', 'conv', 'cmpl', 'dph', 'appt', 'erl', 'bl'].forEach(k => { const v = f[k]; o[k] = isFinite(v) ? Math.round(v * 100) / 100 : null; }); return o; }
/* ---------- load a file ---------- */
async function sfLoadBuffer(buf, name, forceType) {
  const st = sfState(), {text, enc} = sfDecode(buf), rows = sfParse(text);
  if (rows.length < 2) { toast(L('行が読めませんでした', 'No rows found')); return; }
  const hi = sfHeaderIdx(rows), head = rows[hi].map(h => String(h || '').trim()), type = forceType || sfGuessType(head);
  const cls = head.map(sfClass), map = sfMap(head, type);
  SF.raw = {rows, hi, head, cls, enc, name: String(name || '').slice(0, 80)}; SF.type = type; SF.map = map; SF.case = C.id;
  sfRun(); render();
}
function sfRun() {
  const st = sfState(), R = SF.raw; if (!R) return;
  const startCol = SF.map.start; const order = st.order === 'auto' ? sfDetectOrder(R.rows.slice(R.hi + 1, R.hi + 400).map(r => r[startCol])) : st.order;
  const {recs, skipped} = sfRecords(R.rows, R.hi, SF.map, SF.type, order, st.salt);
  if (!recs.length) { SF.res = null; SF.err = L('日時を読める行がありません。「開始・受付日時」の列の割り当てを確かめてください。', 'No rows with a readable date. Check the “Started / opened” column.'); return; }
  SF.err = ''; const A = sfAggregate(recs, SF.type, nz(C.vol.slSec) || 20);
  const excluded = R.head.filter((h, i) => R.cls[i] === 'pii');
  A.sum.file = R.name; A.sum.enc = R.enc; A.sum.rows = recs.length; A.sum.skipped = skipped; A.sum.excluded = excluded.slice(0, 30); A.sum.at = Date.now();
  A.sum.cols = Object.fromEntries(Object.entries(SF.map).map(([k, i]) => [k, R.head[i]]));
  SF.res = A; SF.iv = A.iv;
  st.last = {sum: A.sum, daily: A.daily.slice(-400), weekly: A.weekly.slice(-104), agents: A.agents, topKey: A.topKey}; touch();
}
/* ---------- exports ---------- */
const sfCsv = rows => '\uFEFF' + rows.map(r => r.map(c => { const s = String(c ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
const sfR = (v, d = 1) => v == null || !isFinite(v) ? '' : Math.round(v * 10 ** d) / 10 ** d;
/* ---------- samples (dummy data in a Japanese Salesforce export layout, incl. personal-data columns and a classic footer) ---------- */
/* outbound sample: dials from three lists (cold, inquiries, hotel guests) with call outcomes */
function sfSampleOb() {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const ops = ['青木 さくら', '石井 拓海', '上田 美穂', '遠藤 悠真', '岡田 千尋', '小野 健太', '川口 彩', '菊地 亮介', '久保 由佳', '近藤 翼'];
  const fmt = t => { const d = new Date(t); return sfDay(t) + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0'); };
  const lists = [['外部リスト（コールド）', .5, .12, .06], ['資料請求・Web問い合わせ', .3, .35, .2], ['宿泊者・ホテル会員', .2, .3, .15]];
  const head = ['通話開始日時', '通話応答日時', '通話時間（秒）', '後処理時間（秒）', '通話種別', '通話の処理', 'キュー名', '所有者氏名', '取引先責任者名', '電話番号'], rows = [];
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - 28);
  for (let i = 0; i < 28; i++) { const d = new Date(d0); d.setDate(d0.getDate() + i); if (d.getDay() === 3) continue; /* closed on Wednesdays */
    ops.forEach((op, oi) => { const skill = 0.8 + 0.4 * oi / (ops.length - 1); let t = d.getTime() + 11 * 3600000 + rnd() * 600000;
      while (t < d.getTime() + 19.8 * 3600000) { const L0 = rnd() < .5 ? lists[0] : rnd() < .6 ? lists[1] : lists[2], h = new Date(t).getHours(), eve = h >= 18 ? 1.25 : h < 13 ? .85 : 1;
        const x = rnd(); let out, talk = 0, acw = 20 + Math.round(rnd() * 20);
        const rpcP = L0[2] * eve, connP = rpcP + .12, badNo = L0[0].includes('コールド') ? .12 : .04;
        if (x < badNo) out = '番号不通';
        else if (x < badNo + (1 - badNo - connP)) out = '不在・留守番電話';
        else if (x < 1 - rpcP) { out = '本人以外'; talk = 30 + Math.round(rnd() * 60); }
        else { const y = rnd(), ap = L0[3] * skill; talk = 60 + Math.round(rnd() * 120);
          if (y < ap) { out = 'アポ獲得'; talk = 540 + Math.round(rnd() * 420); acw = 120 + Math.round(rnd() * 60); } else if (y < ap + .05) { out = '架電停止の依頼'; } else if (y < ap + .3) { out = '検討中・再架電'; talk += 90; } else out = '断り'; }
        rows.push([fmt(t), talk ? fmt(t + 8000) : '', talk, acw, '発信', out, L0[0], op, '顧客' + rows.length, '090-0000-' + String(rows.length % 10000).padStart(4, '0')]);
        t += (talk + acw + 25 + rnd() * 30) * 1000 / Math.max(.6, skill * .9); } }); }
  return sfCsv([head, ...rows]);
}
function sfSample(type) {
  if (type === 'voice' && isOb()) return sfSampleOb();
  const TM = C?.industry === 'temu'; /* cross-border e-commerce: delivery, returns, payments; more email */
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const ops = ['山田 花子', '佐藤 健', '鈴木 美咲', '高橋 翔', '田中 優子', '伊藤 大輔', '渡辺 彩', '中村 拓也', '小林 真由', '加藤 誠', '吉田 葵', '山本 蓮'];
  const fmt = t => { const d = new Date(t); return sfDay(t) + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const days = []; const d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - 35);
  for (let i = 0; i < 35; i++) { const d = new Date(d0); d.setDate(d0.getDate() + i); if (d.getDay() % 6) days.push({d, i}); }
  const curve = [6, 9, 11, 12, 12, 11, 10, 8, 9, 11, 12, 11, 10, 9, 8, 7, 6, 5]; const cs = sum(curve);
  const rows = []; let head;
  if (type === 'voice') {
    head = ['通話開始日時', '通話応答日時', '通話時間（秒）', '保留時間合計（秒）', '後処理時間（秒）', '通話種別', '通話の処理', 'キュー名', '所有者氏名', '取引先責任者名', '発信者番号', '件名'];
    days.forEach(({d, i}) => { const prog = i / 35, vol = Math.round(1750 * (d.getDay() === 1 ? 1.2 : 1) * (0.92 + rnd() * .16));
      curve.forEach((c, s) => { const n = Math.round(vol * c / cs); for (let k = 0; k < n; k++) {
        const t = d.getTime() + (9 * 3600 + s * 1800 + rnd() * 1800) * 1000, load = c / 12, base = (58 - 38 * prog) * load * load;
        const w = Math.round(-Math.log(1 - rnd() * .999) * base), patience = -Math.log(1 - rnd()) * 150, ab = w > patience && w > 15;
        const q = TM ? (rnd() < .55 ? '配送・追跡' : rnd() < .6 ? '返品・返金' : '支払い・アカウント') : rnd() < .62 ? '契約内容・変更' : rnd() < .7 ? '給付金・保険金' : '解約・その他';
        const oi = Math.floor(rnd() * ops.length), talk = Math.round((340 + rnd() * 320 - 50 * prog) * (0.82 + 0.36 * oi / (ops.length - 1))), hold = Math.round(rnd() < .4 ? 30 + rnd() * 150 : 0), acw = Math.round(60 + rnd() * 90);
        if (rnd() < .03) { rows.push([fmt(t), fmt(t), 0, 0, 0, '転送', '', q, pick(ops), '', '', '']); }
        rows.push(ab ? [fmt(t), '', 0, 0, 0, '着信', '放棄', q, '', '顧客' + k, '090-0000-' + String(k % 10000).padStart(4, '0'), '']
          : [fmt(t), fmt(t + w * 1000), talk + hold, hold, acw, '着信', '解決', q, ops[oi], '顧客' + k, '090-0000-' + String(k % 10000).padStart(4, '0'), q + 'の問い合わせ']);
      } }); });
  } else if (type === 'work') {
    head = ['要求日時', '承諾日時', '終了日時', '応答までの時間', '処理時間', '後処理時間', '状況', 'サービスチャネル', 'ユーザー', '作業項目'];
    days.forEach(({d, i}) => { const prog = i / 35; curve.forEach((c, s) => { const n = Math.round(320 * c / cs * (0.9 + rnd() * .2)); for (let k = 0; k < n; k++) {
      const t = d.getTime() + (9 * 3600 + s * 1800 + rnd() * 1800) * 1000, w = Math.round(-Math.log(1 - rnd() * .999) * (50 - 25 * prog)), cancel = rnd() < .06 - .03 * prog;
      if (rnd() < .04) rows.push([fmt(t), '', '', '', '', '', '拒否', 'チャット', pick(ops), '']);
      const oi = Math.floor(rnd() * ops.length); rows.push(cancel ? [fmt(t), '', fmt(t + w * 1000), '', '', '', 'キャンセル', 'チャット', '', ''] : [fmt(t), fmt(t + w * 1000), fmt(t + (w + 600) * 1000), w, Math.round((480 + rnd() * 400) * (0.8 + 0.4 * oi / (ops.length - 1))), Math.round(40 + rnd() * 60), '完了', rnd() < .8 ? 'チャット' : 'メッセージング', ops[oi], '00' + (10000 + rows.length)]);
    } }); });
  } else if (type === 'case') {
    head = ['ケース番号', '作成日時', '完了日時', '状況', '発生源', '種別', '作成時に完了', '再オープン', 'ケース所有者', '件名', '取引先責任者名', 'メールアドレス'];
    days.forEach(({d, i}) => { const prog = i / 35; for (let k = 0; k < 380; k++) {
      const oi = Math.floor(rnd() * ops.length), t = d.getTime() + (9 * 3600 + rnd() * 9 * 3600) * 1000, fcr = rnd() < .5 + .1 * prog + .2 * (1 - oi / (ops.length - 1)), closed = rnd() < .92;
      rows.push(['000' + (40000 + rows.length), fmt(t), closed ? fmt(t + (fcr ? 0.2 : 8 + rnd() * 60) * 3600000) : '', closed ? '完了' : '対応中', pick(TM ? ['電話', '電話', 'メール', 'メール', 'Web'] : ['電話', '電話', '電話', 'メール', 'Web']), pick(TM ? ['配送', '配送', '返品・返金', '支払い', 'アカウント'] : ['契約内容', '給付金', '住所変更', '解約']), fcr ? 1 : 0, rnd() < .06 ? 1 : 0, ops[oi], '問い合わせ', '顧客' + k, 'user' + k + '@example.com']);
    } });
  } else {
    head = ['回答日時', '質問', '回答値', '担当者', '自由記述コメント'];
    days.forEach(({d, i}) => { const prog = i / 35; for (let k = 0; k < 90; k++) {
      const t = d.getTime() + (10 * 3600 + rnd() * 8 * 3600) * 1000, v = Math.min(5, Math.max(1, Math.round(3.6 + prog * .5 + (rnd() - .5) * 2.6)));
      rows.push([fmt(t), '今回の対応に満足しましたか', v, pick(ops), v <= 2 ? '待ち時間が長かった' : '']);
    } });
  }
  const foot = ['', '"Copyright (c) 2000-2026 salesforce.com, inc. All rights reserved."', '"機密情報 - 配布禁止"', '"作成者: サンプル 太郎  2026/12/21 10:00"'];
  return [head, ...rows].map(r => r.map(c => { const s = String(c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n') + '\r\n' + foot.join('\r\n') + '\r\n';
}
/* ---------- view ---------- */
const SF_KPIS = ['sl', 'aban', 'aht', 'fcr', 'tr', 'csat', 'hold'], SF_KPIS_OB = ['dph', 'conn', 'rpc', 'conv', 'aht', 'cmpl'];
const sfKpis = () => isOb() ? SF_KPIS_OB : indT().email ? SF_KPIS.concat(['erl', 'bl']) : SF_KPIS;
function sfGuide() {
  const li = a => '<ul style="margin:.3em 0 .6em;padding-left:1.2em">' + a.map(x => `<li>${x}</li>`).join('') + '</ul>';
  return `<details class="card"><summary style="cursor:pointer;font-weight:700">${L('Salesforce側の準備（お客さまに渡す手順）', 'Preparing the export in Salesforce (steps for the client)')}</summary>
  <p class="note" style="margin-top:8px">${L('レポートを作り、「エクスポート」→「詳細のみ」→ 形式「CSV」で書き出します。文字コードは UTF-8 でも Shift_JIS でも読めます。期間は直近4〜8週間が目安です。項目名は組織の設定で変わることがあります。違っていても、下の「列の割り当て」で直せます。', 'Build a report, then Export → Details Only → CSV. UTF-8 and Shift_JIS both work. 4–8 recent weeks is a good range. Field labels vary by org; fix them under “Column mapping”.')}</p>
  <div class="g2"><div><h4>${L('音声通話', 'Voice calls')}</h4>${li([L('入れる列：通話開始日時、通話応答日時、通話時間、保留時間、後処理時間、通話種別、通話の処理（結果）、キュー名、所有者', 'Include: call start, call accepted, call duration, hold, after-call work, call type, disposition, queue, owner')])}
  <h4>${L('オムニチャネル作業（チャット・メッセージング）', 'Omni-Channel agent work (chat, messaging)')}</h4>${li([L('入れる列：要求日時、承諾日時、応答までの時間、処理時間、後処理時間、状況、サービスチャネル（またはキュー）、ユーザー', 'Include: request date, accept date, speed to answer, handle time, after-call work, status, service channel or queue, user')])}</div>
  <div><h4>${L('ケース', 'Cases')}</h4>${li([L('入れる列：作成日時、完了日時、状況、発生源、一次解決の項目（例：作成時に完了）、再オープン、ケース所有者', 'Include: date/time opened, closed, status, origin, an FCR field (e.g. closed when created), reopened, case owner')])}
  <h4>${L('アンケート回答', 'Survey responses')}</h4>${li([L('入れる列：回答日時、回答値（数値）、担当者', 'Include: response date, numeric answer, agent')])}
  <h4>${L('入れない列（どのレポートでも）', 'Leave out (every report)')}</h4>${li([L('取引先・取引先責任者、電話番号・発信者番号、メールアドレス、件名、説明、コメント、録音、ケース番号。入っていても、このツールは読みません。', 'Accounts and contacts, phone and caller numbers, email, subject, description, comments, recordings, case numbers. If included, this tool does not read them.')])}</div></div></details>`;
}
function sfMapCard() {
  const R = SF.raw; if (!R) return '';
  const roles = SF_TYPES[SF.type].roles, okCols = R.head.map((h, i) => [i, h]).filter(([i]) => R.cls[i] === 'ok');
  const pii = R.head.filter((h, i) => R.cls[i] === 'pii');
  return `<div class="card"><div class="hdr"><h3 style="margin:0">${L('列の割り当て', 'Column mapping')}</h3><span class="sp"></span><span class="note">${esc(R.name)} · ${esc(R.enc)} · ${fx(R.rows.length - R.hi - 1)}${L('行', ' rows')}</span></div>
    <div class="fg">${`<label class="fld"><span>${L('レポートの種類', 'Report type')}</span><span class="in"><select id="sfType">${Object.entries(SF_TYPES).map(([k, t]) => `<option value="${k}"${k === SF.type ? ' selected' : ''}>${esc(L(t.ja, t.en))}</option>`).join('')}</select></span></label>`}
    <label class="fld"><span>${L('日付の並び（「1/2/2026」の形式のとき）', 'Date order (for “1/2/2026” style)')}</span><span class="in"><select id="sfOrder">${[['auto', L('自動', 'Auto')], ['mdy', L('月/日/年', 'Month/Day/Year')], ['dmy', L('日/月/年', 'Day/Month/Year')]].map(([k, l]) => `<option value="${k}"${sfState().order === k ? ' selected' : ''}>${l}</option>`).join('')}</select></span></label>
    ${roles.map(k => `<label class="fld"><span>${esc(L(SF_ROLE[k].ja, SF_ROLE[k].en))}</span><span class="in"><select data-sfrole="${k}"><option value="">${L('（使わない）', '(not used)')}</option>${okCols.map(([i, h]) => `<option value="${i}"${SF.map[k] === i ? ' selected' : ''}>${esc(h)}</option>`).join('')}</select></span></label>`).join('')}</div>
    ${pii.length ? `<p class="note" style="margin-top:10px">🔒 ${L('読まない列（個人情報の可能性があるため、割り当てできません）：', 'Columns never read (may hold personal data, cannot be mapped): ')}${pii.map(esc).join('、')}<br>${L('次回からは、レポートからこの列を外すようお客さまに伝えてください。', 'Ask the client to remove these columns from the report next time.')}</p>` : `<p class="note" style="margin-top:10px">🔒 ${L('個人情報らしい列はありませんでした。', 'No columns that look like personal data.')}</p>`}
    <p class="note">${L('割り当てた列だけを読みます。担当者名は読んだ時点で仮ID（OP-xxxx）に置き換え、元の名前は保存しません。保存するのは集計結果だけです。', 'Only mapped columns are read. Agent names are replaced by pseudonymous IDs (OP-xxxx) as they are read and never saved. Only aggregates are saved.')}</p></div>`;
}
function sfResult() {
  const st = sfState(), last = st.last; if (SF.err) return `<div class="card"><p class="note" style="color:var(--bad)">${esc(SF.err)}</p></div>`;
  if (!last) return '';
  const s = last.sum, d = k => s[k], t = (l, v, sub) => `<div class="kpi"><div class="l">${l}</div><div class="v num" style="font-size:22px">${v}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;
  const tiles = [t(L('期間', 'Period'), `${esc(s.from.slice(5))}–${esc(s.to.slice(5))}`, `${s.span}${L('日', ' days')} · ${fx(s.rows)}${L('件', ' records')}`), t(L('件数（月換算）', 'Volume (per month)'), fx(s.month), L('暦日30.4日で換算', 'scaled to 30.4 days'))];
  sfKpis().forEach(k => { if (isFinite(d(k)) && d(k) != null) tiles.push(t(kname(k), kval(k, d(k)), k === 'sl' ? L(`${s.slSec}秒以内`, `within ${s.slSec}s`) : k === 'csat' ? L(`${s.csScale}段階の上位`, `top box of ${s.csScale}`) : '')); });
  if (isFinite(d('asa')) && d('asa') != null) tiles.push(t(L('平均応答時間（ASA）', 'ASA'), fx(d('asa'), 0) + L('秒', 's')));
  if (isFinite(d('res')) && d('res') != null) tiles.push(t(L('平均解決時間', 'Avg resolution time'), fx(d('res'), 1) + L('時間', 'h')));
  if (isFinite(d('reopen')) && d('reopen') != null) tiles.push(t(L('再オープン率', 'Reopen rate'), pc(d('reopen'))));
  const rowsK = sfKpis().filter(k => isFinite(d(k)) && d(k) != null), obCase = isOb() && s.type !== 'voice' && s.type !== 'work'; /* outbound: a case file's count is not the monthly dials */
  const cmp = `<div class="scroll"><table><thead><tr><th></th><th>${L('指標', 'Metric')}</th><th class="r">${L('取り込んだ値', 'Imported')}</th><th class="r">${L('今の基準値', 'Baseline now')}</th><th class="r">${L('今の現状値', 'Current now')}</th></tr></thead><tbody>
    ${rowsK.map(k => `<tr><td><input type="checkbox" data-sfk="${k}" checked aria-label="${esc(kname(k))}"></td><td>${esc(kname(k))}</td><td class="r num">${kval(k, d(k))}</td><td class="r num">${kval(k, num(C.kpi.base[k]))}</td><td class="r num">${kval(k, num(C.kpi.cur[k]))}</td></tr>`).join('')}
    ${obCase ? '' : `<tr><td><input type="checkbox" data-sfk="month" checked aria-label="volume"></td><td>${L('月間の件数', 'Monthly volume')}</td><td class="r num">${fx(s.month)}</td><td class="r num" colspan="2">${L('今：', 'now: ')}${fx(num(C.vol.month))}</td></tr>`}</tbody></table></div>`;
  const obNote = obCase ? `<p class="note" style="margin-top:8px">${L('アウトバウンドの案件なので、ケースのファイルからは架電の指標（接続率・アポ率など）は出ません。件数は「月間の架電数」に入れず、平均解決時間と再オープン率は参考として表示します。件名・説明の文章は「VOC分析」に入れて使ってください。', 'This is an outbound case, so a case file gives no dialing metrics (connect, appointment rate, etc.). Its count is not used as monthly dials; resolution time and reopen rate are shown for reference. Load the file in VOC analysis to use the subjects and descriptions.')}</p>` : '';
  const wk = last.weekly, metrics = rowsK.filter(k => wk.filter(w => w[k] != null).length >= 3);
  const ag = last.agents || [], key = last.topKey;
  return `<div class="card"><div class="hdr"><h3 style="margin:0">${L('取り込み結果', 'Result')}</h3><span class="sp"></span><span class="note">${esc(L(SF_TYPES[s.type].ja, SF_TYPES[s.type].en))} · ${esc(s.file || '')}${s.skipped ? ' · ' + L('読めなかった行 ', 'unreadable rows ') + fx(s.skipped) : ''}</span></div>
    <div class="kpis">${tiles.join('')}</div>
    ${isOb() && (s.type === 'voice' || s.type === 'work') ? `<p class="note" style="margin-top:8px">${L('アウトバウンドとして読みました（発信の記録だけを数えます）。接続率＝つながった架電 ÷ 架電数、本人接続率＝本人と話せた架電 ÷ 架電数、アポ獲得率＝「通話の処理」がアポ・予約の件数 ÷ 本人接続、苦情・架電停止の依頼率＝架電停止・拒否・苦情 ÷ 本人接続。1時間あたりの架電数は、担当者が架電した時間帯（1時間単位）で割った目安です。「通話の処理」の書き方が違う場合は、アポ・不在・本人以外・架電停止の言葉が入るようにそろえてください。', 'Read as outbound (only outbound dials count). Connect = connected ÷ dials; RPC = right-party ÷ dials; appointment rate = dispositions with appointment/booking ÷ RPC; complaint/DNC = do-not-call, refusal or complaint ÷ RPC. Dials per agent-hour divides by the clock hours each agent dialed in.')}</p>` : s.type === 'voice' || s.type === 'work' ? `<p class="note" style="margin-top:8px">${L('サービスレベル＝待ち時間が基準秒数以内で応答した件数 ÷（応答＋放棄）。AHT＝通話時間（保留を含む）＋後処理時間。転送の記録は件数に数えず、転送率に使います。', 'SL = answered within threshold ÷ (answered + abandoned). AHT = talk (incl. hold) + after-call work. Transfer records count toward transfer rate only.')}</p>` : ''}</div>
  <div class="card"><h3>${L('日別の件数', 'Daily volume')}</h3><svg id="sfSvg" class="ch" role="img" aria-label="daily volume"></svg></div>
  <div class="card"><div class="hdr"><h3 style="margin:0">${L('案件に反映する', 'Apply to the case')}</h3></div>${obCase && !rowsK.length ? obNote : cmp + obNote}
    <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="btn pri" id="sfCur"${obCase && !rowsK.length ? ' style="display:none"' : ''}>${L('チェックした値を「現状値」に入れる', 'Set checked as Current')}</button><button class="btn" id="sfBase"${obCase && !rowsK.length ? ' style="display:none"' : ''}>${L('「基準値」に入れる', 'Set as Baseline')}</button>
    <button class="btn" id="sfImp"${metrics.length ? '' : ' disabled'}>${L('週次データを効果測定に送る', 'Send weekly data to Impact')}</button></div>
    <p class="note" style="margin-top:8px">${metrics.length ? L('効果測定に送る指標：', 'Metrics sent to Impact: ') + metrics.map(kname).join('・') : L('効果測定には3週以上のデータが必要です。', 'Impact needs 3+ weeks of data.')}</p></div>
  <div class="card"><div class="hdr"><h3 style="margin:0">${L('週次の数字', 'Weekly')}</h3></div><div class="scroll"><table><thead><tr><th>${L('週（月曜）', 'Week (Mon)')}</th><th class="r">${L('件数', 'Volume')}</th>${rowsK.map(k => `<th class="r">${esc(kname(k))}</th>`).join('')}</tr></thead><tbody>${wk.map(w => `<tr><td>${esc(w.from)}</td><td class="r num">${fx(w.n)}</td>${rowsK.map(k => `<td class="r num">${kval(k, w[k] ?? NaN)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
  ${ag.length ? `<div class="card"><div class="hdr"><h3 style="margin:0">${L('オペレーター別（仮ID）', 'By agent (pseudonymous IDs)')}</h3><span class="sp"></span><span class="note">${L('5件以上の人だけ表示。★＝上位25%（', 'Agents with 5+ records. ★ = top 25% (')}${esc(kname(key))}）</span></div>
    <div class="scroll"><table><thead><tr><th>ID</th><th class="r">${L('件数', 'Count')}</th><th class="r">AHT</th>${isOb() ? `<th class="r">${L('アポ率', 'Appt rate')}</th><th class="r">${L('アポ', 'Appts')}</th><th class="r">${L('架電/時', 'Dials/h')}</th>` : '<th class="r">FCR</th><th class="r">CSAT</th>'}</tr></thead><tbody>${ag.slice(0, 60).map(a => `<tr><td>${a.top ? '★ ' : ''}${esc(a.id)}</td><td class="r num">${fx(a.n)}</td><td class="r num">${kval('aht', a.aht ?? NaN)}</td>${isOb() ? `<td class="r num">${pc(a.conv ?? NaN)}</td><td class="r num">${fx(a.appt ?? NaN)}</td><td class="r num">${fx(a.dph ?? NaN, 0)}</td>` : `<td class="r num">${pc(a.fcr ?? NaN)}</td><td class="r num">${pc(a.csat ?? NaN)}</td>`}</tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="card"><h3>${L('ほかのツールに渡す', 'Hand off to the other tools')}</h3><div class="row" style="gap:8px;flex-wrap:wrap">
    <button class="btn" id="sfWfm"${SF.iv && (s.type === 'voice' || s.type === 'work' || s.type === 'case') ? '' : ' disabled'}>${L('WFMプランナー用（30分ごと）CSV', 'WFM Planner CSV (30-min)')}</button>
    <button class="btn" id="sfDaily">${L('日別KPIのCSV（センター課題ナビの分析用）', 'Daily KPI CSV (for Navigator analysis)')}</button>
    <button class="btn" id="sfAgents"${ag.length ? '' : ' disabled'}>${L('オペレーター別CSV（仮ID）', 'Agent CSV (pseudonymous)')}</button></div>
    <p class="note" style="margin-top:8px">${SF.iv ? L('WFM用CSVは「日時,キュー,件数,AHT（秒）」の形で、WFMプランナーの「データ取り込み」にそのまま入ります。', 'The WFM CSV uses “datetime,queue,count,AHT(s)” and loads directly in WFM Planner’s Data import.') : L('30分ごとのデータは保存していません。WFM用CSVが必要なときは、もう一度ファイルを読み込んでください。', '30-minute data is not saved. Load the file again to export the WFM CSV.')}</p></div>`;
}
reg({
  id: 'import', ja: 'SFDCデータ取り込み', en: 'Salesforce import',
  view() {
    sfState(); if (SF.case && SF.case !== C.id) SF = {raw: null, iv: null};
    return `<div class="hdr"><h2>${L('Salesforceのデータ取り込み', 'Salesforce data import')}</h2></div>
    <p class="lead">${L('SalesforceのレポートをCSVで書き出して、そのまま入れてください。KPIを集計して、案件の現状値・効果測定・WFMプランナーに渡します。氏名・電話番号・件名などの列は読まず、担当者名は仮IDに置き換えます。保存するのは集計結果だけです。', 'Export a Salesforce report as CSV and drop it here. KPIs are computed and passed to the case, Impact and WFM Planner. Names, phone numbers and subjects are never read; agent names become pseudonymous IDs. Only aggregates are saved.')}</p>
    <div class="card"><div id="sfDrop" style="border:2px dashed var(--line,#2a3442);border-radius:12px;padding:22px;text-align:center">
      <p style="margin:0 0 10px"><b>${L('CSVファイルをここにドラッグ', 'Drag a CSV file here')}</b>${L('、または', ', or')}</p>
      <label class="btn pri" style="display:inline-flex;align-items:center;cursor:pointer">${L('ファイルを選ぶ', 'Choose file')}<input type="file" id="sfFile" accept=".csv,.txt,.tsv,text/csv" hidden></label></div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px"><span class="note">${L('サンプル（ダミー）で試す：', 'Try a dummy sample: ')}</span>${Object.entries(SF_TYPES).map(([k, t]) => `<button class="btn sm" data-sfs="${k}">${esc(L(t.ja, t.en))}</button>`).join('')}</div></div>
    ${sfGuide()}${sfMapCard()}<div id="sfRes">${sfResult()}</div>`;
  },
  after() {
    const st = sfState(), fileIn = $('sfFile'), drop = $('sfDrop');
    const take = async f => { if (!f) return; if (f.size > 60 * 1024 * 1024) { toast(L('60MBまでのファイルにしてください', 'Use a file under 60 MB')); return; } setStatus(L('読み込み中…', 'Loading…')); try { await sfLoadBuffer(await f.arrayBuffer(), f.name); toast(L('取り込みました', 'Imported')); } catch (e) { toast(L('このファイルは読めませんでした', 'Could not read this file')); } setStatus(''); };
    fileIn.onchange = () => { take(fileIn.files[0]); fileIn.value = ''; };
    drop.ondragover = e => { e.preventDefault(); drop.style.borderColor = 'var(--acc,#3fa9f5)'; };
    drop.ondragleave = () => { drop.style.borderColor = ''; };
    drop.ondrop = e => { e.preventDefault(); drop.style.borderColor = ''; take(e.dataTransfer.files[0]); };
    document.querySelectorAll('[data-sfs]').forEach(b => b.onclick = () => { const k = b.dataset.sfs; sfLoadBuffer(new TextEncoder().encode(sfSample(k)).buffer, L('サンプル_', 'sample_') + k + '.csv', k); toast(L('ダミーのサンプルを読み込みました', 'Loaded a dummy sample')); });
    if ($('sfType')) $('sfType').onchange = e => { SF.type = e.target.value; SF.map = sfMap(SF.raw.head, SF.type); sfRun(); render(); };
    if ($('sfOrder')) $('sfOrder').onchange = e => { st.order = e.target.value; sfRun(); render(); };
    document.querySelectorAll('[data-sfrole]').forEach(s => s.onchange = () => { const k = s.dataset.sfrole; if (s.value === '') delete SF.map[k]; else { Object.keys(SF.map).forEach(x => { if (SF.map[x] === +s.value) delete SF.map[x]; }); SF.map[k] = +s.value; } sfRun(); render(); });
    const last = st.last; if (!last || SF.err) return;
    lineChart('sfSvg', last.daily.map(x => x.d.slice(5)), [{name: L('件数', 'Volume'), color: '#3fa9f5', pts: last.daily.map(x => x.n)}], {yfmt: v => fx(v, 0)});
    const checked = () => [...document.querySelectorAll('[data-sfk]')].filter(c => c.checked).map(c => c.dataset.sfk);
    const apply = tgt => { const ks = checked(); ks.forEach(k => { if (k === 'month') C.vol.month = Math.round(last.sum.month); else if (last.sum[k] != null) C.kpi[tgt][k] = Math.round(last.sum[k] * 10) / 10; }); touch(); toast(L(`${ks.length}項目を反映しました`, `Applied ${ks.length} items`)); render(); };
    $('sfCur').onclick = () => apply('cur'); $('sfBase').onclick = () => apply('base');
    $('sfImp').onclick = () => { const ks = sfKpis().filter(k => last.weekly.filter(w => w[k] != null).length >= 3);
      dlg(L('効果測定に送る', 'Send to Impact'), `<p>${L('次の指標の週次データを、効果測定の表に入れます（今ある表は置き換わります）：', 'Weekly data for these metrics will replace the Impact tables: ')}<b>${ks.map(kname).join('・')}</b></p>`, [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('送る', 'Send'), cls: 'pri', fn: () => {
        ks.forEach(k => { C.imp.data[k] = last.weekly.filter(w => w[k] != null).map(w => ({w: w.w, v: w[k], p: null, c: null, note: ''})); });
        if (!ks.includes(C.imp.metric)) C.imp.metric = ks[0]; C.imp.start = Math.max(1, Math.floor((C.imp.data[C.imp.metric] || []).length / 2)); touch(); toast(L('効果測定に送りました', 'Sent to Impact')); }}]); };
    const base = safeName(C.name) + '_' + stamp();
    $('sfWfm').onclick = () => SF.iv && saveFile(`${base}_wfm_30min.csv`, sfCsv([['日時', 'キュー', '件数', 'AHT（秒）'], ...SF.iv]), 'text/csv');
    $('sfDaily').onclick = () => saveFile(`${base}_daily_kpi.csv`, sfCsv([['日付', '件数', 'サービスレベル（%）', '放棄率（%）', 'AHT（秒）', '平均応答時間（秒）', 'FCR（%）', '転送率（%）', 'CSAT（%）'], ...last.daily.map(x => [x.d, x.n, sfR(x.sl), sfR(x.aban), sfR(x.ahtS, 0), sfR(x.asa, 0), sfR(x.fcr), sfR(x.tr), sfR(x.csat)])]), 'text/csv');
    $('sfAgents').onclick = () => saveFile(`${base}_agents_pseudonymous.csv`, sfCsv([['名前', '件数', 'AHT（秒）', 'FCR（%）', 'CSAT（%）', '上位25%'], ...(last.agents || []).map(a => [a.id, a.n, sfR(a.ahtS, 0), sfR(a.fcr), sfR(a.csat), a.top ? '★' : ''])]), 'text/csv');
  },
  ai: () => [{ja: '取り込んだ数字を解説', en: 'Explain the imported numbers', p: 'Salesforceから取り込んだ数字（コンテキストのSFDC取り込み結果）を、プレイブックの判定基準と比べて、良い点・悪い点・次に確かめることを箇条書きで出してください。'}]
});
