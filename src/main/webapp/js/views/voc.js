'use strict';
/* VOC analysis (voice of the customer) from a Salesforce case CSV.
   Subject and description are read only to classify; personal data in them is masked first.
   Raw text stays in memory for this session. Saved with the case: aggregates, plus at most
   3 masked excerpts (≤ 90 characters) per theme and per reason.
   Feeds: Deflection & ROI (reason mix, failure demand, levers), Tasks, FAQ/script/training drafts, QBR, Impact. */
const VOC_ROLES = [
  ['subject', '件名', 'Subject', /件名|subject|タイトル|title/i],
  ['desc', '説明・本文', 'Description', /説明|description|本文|内容|詳細|details?|問い合わせ内容|コメント|comment/i],
  ['reason', 'ケースの理由・種別', 'Case reason / type', /理由|種別|分類|カテゴリ|category|reason|^type$|用件/i],
  ['start', '作成日時', 'Created', /作成日|開始日|受付日|created|opened|日時|date/i],
  ['status', '状況', 'Status', /状況|ステータス|状態|status/i],
  ['origin', 'チャネル', 'Origin', /発生源|origin|チャネル|channel|窓口/i],
  ['csat', '満足度', 'Satisfaction', /満足|csat|評価|score|rating/i],
  ['reopen', '再オープン', 'Reopened', /再オープン|reopen/i]
];
/* columns never read: people and their contact data, owners, ids */
const VOC_NEVER = /取引先|責任者|contact|account|顧客名|customer|氏名|名前|\bname\b|電話|phone|mobile|fax|メール|e-?mail|住所|address|郵便|zip|postal|生年月日|birth|所有者|担当者|owner|ユーザー|\buser\b|番号|number|\bid\b|ＩＤ/i;
const VOC_TH = [ /* priority order: the first match is the case's theme */
  {k: 'agent', ja: '応対品質（態度・誤案内）', en: 'Agent handling (manner, wrong info)', re: /態度|失礼|言葉遣い|横柄|誤案内|間違った案内|案内が違|言われたことが違|説明が違|担当者によって|対応が悪|知識がない/, act: ['QA評価の項目と研修のテーマに入れ、該当の応対を聞き直す', 'Add to QA criteria and training topics; review the calls']},
  {k: 'solicit', ja: '勧誘への不満（しつこい・目的が分からない）', en: 'Complaints about sales calls', re: /しつこ|迷惑電話|勧誘の電話|何度も電話がかかって|電話しないで|かけてこないで|架電停止|販売目的|売り込み/, act: ['架電停止の依頼をその日のうちに架電禁止リストへ入れ、同じ番号への架電回数に上限を設ける。名乗りと勧誘目的の明示を通話モニタリングで確かめる', 'Add do-not-call requests the same day, cap dials per number, and check name/purpose disclosure in call monitoring']},
  {k: 'repeat', ja: '何度も連絡・たらい回し', en: 'Repeat contact / transfers', re: /何度も|何回も|再度|二度目|2回目|3回目|また(電話|連絡|問い合わせ)|たらい回し|前回も|先日も|改めて|まだ解決|解決しない|折り返しがない/, act: ['再連絡の原因を特定し、一次解決できる権限と手順をそろえる', 'Find why customers call back; give agents the authority and steps to resolve first time']},
  {k: 'delay', ja: '届かない・遅い', en: 'Not arrived / delays', re: /届か|届いてい?ない|まだ(来|届|ない|入金)|遅い|遅れ|いつ(届|になる|まで|頃)|進捗|どうなって|入金されない|振り込まれない|返金(が|は)?(まだ|されない)|予定日を過ぎ|発送されない|いつ(発送|出荷|返金|入金|振り込)|準備中のまま/, act: ['発送・処理の状況を先回りで通知し、目安の日数を案内文に入れる', 'Notify status proactively and state expected timelines']},
  {k: 'wait', ja: '待ち時間・つながらない', en: 'Wait / can’t get through', re: /つながら|繋がら|待た|待ち時間|話し中|保留が長|長時間/, act: ['ピークの要員とシフトを見直し、コールバック予約を検討する（CSATへの影響に注意）', 'Rework peak staffing; consider callbacks (watch the CSAT impact)']},
  {k: 'system', ja: 'システム・サイトの不具合', en: 'System / site issues', re: /エラー|サイトが|アプリが|画面が|表示されない|反映されない|適用されない|システム(の)?不具合|障害|落ちる|固まる/, act: ['不具合を関係部署に起票し、直るまでの案内文を用意する', 'Log the defect with the owning team; prepare interim guidance']},
  {k: 'quality', ja: '商品・出荷の誤り（破損・誤配送・初期不良）', en: 'Product / fulfilment errors (damage, wrong item, defects)', re: /注文と違う|違う(色|サイズ)?の?商品|間違った商品|誤配送|破損|壊れて(い|届)|傷が|汚れが|初期不良|部品が足りない|欠品していた|数が足りない/, act: ['出荷・検品の誤りを物流・品質の担当に返し、件数を週次で共有する', 'Send fulfilment and QC errors back to the warehouse / quality team; share weekly counts']},
  {k: 'effort', ja: '手続きが面倒', en: 'High-effort process', re: /面倒|手間|煩雑|書類が多|何枚も|手続きが(複雑|大変|多)|印鑑|郵送しないと|窓口に行か/, act: ['手続きの手順と書類を減らす案を、関係部署と作る', 'Work with the process owner to cut steps and forms']},
  {k: 'unclear', ja: '説明・案内が分かりにくい', en: 'Unclear information', re: /分かりにく|わかりにく|分からな|わからな|説明不足|書いてな|記載がな|理解でき|どこに(書|載)|不明/, act: ['案内文・FAQ・トークスクリプトを書き直す', 'Rewrite the guidance, FAQ and talk script']},
  {k: 'price', ja: '料金・請求への不満', en: 'Price / billing complaints', re: /高すぎ|高い|二重(請求|引き落とし)|請求額|過剰|値上げ|返金されない/, act: ['請求の説明と案内を見直し、誤請求は原因部署に返す', 'Clarify billing guidance; route billing errors to the owning team']},
  {k: 'none', ja: '通常の問い合わせ', en: 'Routine request', re: null, act: ['', '']}
];
const VOC_TK = Object.fromEntries(VOC_TH.map(t => [t.k, t]));
const VOC_CLS = {prevent: ['防げた問い合わせ', 'Preventable', '#ff6b6b'], self: ['セルフで済む', 'Self-service', '#f5b83d'], human: ['人が必要', 'Needs an agent', '#3fa9f5']};
const VOC_SELF = /変更したい|変更方法|やり方|方法を|方法が|手順|どこで|どうやって|いつまで|確認したい|知りたい|教えて|パスワード|再設定|住所変更|名義変更|支払方法|引き落とし日|使い方|必要書類|キャンセルしたい|キャンセル方法|再配達|在庫|再入荷|領収書/;
/* keyword → words that appear in reason-row names (first row whose name contains one of them wins) */
const VOC_RKW = [
  /* a third element 1 marks a rule that is skipped when the case has no such row (outbound-only topics), so other industries are unaffected */
  [/クーリング・?オフ|契約(を|の)?(解除|取り消|取消)/, ['解約', '架電停止'], 1],
  /* outbound: complaints about the calls themselves; appointment changes */
  [/架電停止|電話しないで|かけてこないで|しつこ|迷惑電話|勧誘の電話|二度と電話/, ['架電停止', '苦情']],
  [/販売(の|が)?目的|勧誘(の)?目的|強引|威圧|名簿|どこで(私の)?番号|消費生活センター/, ['架電停止'], 1],
  [/番号違い|人違い|間違い電話|かけ間違|(以前|前)の(持ち主|契約者|使用者)|(知らない|別の)人(あて|宛)|そのような(者|方|人)はいない/, ['番号が使われていない'], 1],
  [/説明会|宿泊体験|来場の(予約|日程)/, ['アポ獲得', '予約']],
  [/会員権|タイムシェア|バケーションクラブ|オーナー(シップ|権)|(着信|留守電|留守番電話)(が|を)?(あった|残|聞)|折り返し(た|ました|ています)|何の電話/, ['折り返し'], 1],
  [/かけ直|改めて(お)?電話|再架電|(来週|来月|夜|週末|午後|夕方|\d+時(以降|過ぎ))[^。]{0,8}(電話|連絡)(して|を|が)?(ほしい|ください|もらえ)/, ['かけ直し'], 1],
  [/資料請求の?(取り消|取消|キャンセル)|興味がない|必要(が)?ない|必要なくなった|検討をやめ/, ['断られた'], 1],
  /* cross-border e-commerce (Temu): topics with their own rows */
  [/詐欺|不審な(メール|SMS|ＳＭＳ|電話)|なりすまし|フィッシング/, ['不審な', '詐欺']],
  [/差額返金|価格調整|遅配補償|遅延補償/, ['差額返金', '遅配補償']],
  [/Temuクレジット|クレジット残高|不明な請求|身に覚えのない請求/, ['支払', '請求', 'クレジット']],
  [/配達済み|配達完了|紛失|未着/, ['未着', '届かない', '書類の再送', '状況確認', '配送']],
  [/足りない|不足している|破損|傷が|汚れが/, ['不足', '破損', '不具合']],
  [/違う商品|注文と違う|別の商品が届/, ['不足', '違う商品', '返品']], /* EC without its own row: a return/exchange */
  [/給付|保険金|入院|手術|診断書|通院/, ['給付', '保険金']],
  [/届か|届いてい?ない|再送|再発行|郵送|送付|お届け(?!先)|不在票|再配達|追跡/, ['書類の再送', '状況確認', '配送', '届かない']],
  [/配送|発送|配達|追跡|到着|いつ届/, ['配送', '状況確認']],
  [/住所|名義|改姓|氏名の変更|登録内容の変更/, ['住所', '名義', '変更']],
  [/解約|減額|退会|やめたい|返戻金/, ['解約']],
  [/保険料|引き落とし|口座振替|振込|支払|請求|明細|クーポン|ポイント|領収書/, ['保険料', '支払', '請求']],
  [/契約内容|保障内容|補償内容|証券|満期|特約/, ['契約内容', '契約']],
  [/見直し|相談|検討|プラン/, ['見直し', '相談']],
  [/苦情|クレーム|ひどい|失礼|怒|態度|つながら|待た/, ['苦情']],
  [/キャンセル|注文の変更|数量|届け先(を|の)?変更/, ['キャンセル', '注文']],
  [/返品|返金|交換/, ['返品', '返金']],
  [/使い方|使用方法|仕様|設定方法|やり方|商品について|サイズ表|素材|再入荷|在庫/, ['使い方', '仕様', '商品']],
  [/不具合|故障|壊れ|動かない|初期不良|エラー|障害/, ['不具合', '破損', '品質']],
  [/ログイン|パスワード|アカウント|認証|会員情報|メールアドレス(を|の)?変更|登録情報/, ['ログイン', 'アカウント', '会員']],
  [/連携|API|同期|インポート/, ['連携', '設定']],
  [/変更|手続き/, ['変更', '手続き']],
  [/問い合わせ|質問|確認/, ['問い合わせ', '確認']]
];
const VOC_KDEF = [{k: 'vprev', ja: 'VOC：防げた問い合わせ（件/週）', en: 'VOC: preventable contacts (per week)', u: '件', ue: '', d: 0}, {k: 'vtotal', ja: 'VOC：ケースの件数（件/週）', en: 'VOC: cases (per week)', u: '件', ue: '', d: 0}];
const VOC_NOAI = () => typeof aiCodeMode === 'function' /* GitHub/Vercel build */
  ? L('AIはまだ使えません。「保守・サポート」の「クラウド保存とAI」で、ログインかアクセスコードを設定してください（キーワードでの分類はそのまま使えます）。', 'AI is not available yet. Sign in or set the access code under Maintenance → Cloud save & AI (keyword classification works without it).')
  : L('AIはclaude.ai上でこのページを開いたときに使えます（キーワードでの分類はそのまま使えます）', 'AI works when this page is opened on claude.ai (keyword classification works here).');
let VOC = {case: null, raw: null, map: {}, recs: null, busy: null, prog: ''};

const vnorm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60)).replace(/[\s・、。,（）()［］\[\]「」/／]+/g, '');
const VOC_STOP = /^(お客|客|皆|各|担当|担当者|ご担当|ご家族|家族|奥|旦那|ご主人|息子|娘|お子|子供|会員|契約者|営業|オペレーター|先方|業者|相手|お医者|医者|先生|お父|お母|ご本人|本人)$/;
/* best-effort masking of personal data in free text (applied before classifying, showing, saving or sending to AI) */
function vocMask(s) {
  let t = String(s ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  t = t.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '［メール］')
    .replace(/https?:\/\/\S+/g, '［URL］')
    .replace(/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{1,4}\b/g, '［カード］')
    .replace(/〒\s?\d{3}-?\d{4}|(?<![\d-])\d{3}-\d{4}(?![\d-])/g, '［郵便番号］')
    .replace(/(\+81[- ]?|\b)0\d{1,4}[- (]?\d{1,4}[- )]?\d{3,4}\b/g, '［電話］')
    .replace(/(19|20)\d{2}\s?[年/.-]\s?\d{1,2}\s?[月/.-]\s?\d{1,2}日?/g, '［日付］')
    .replace(/[A-Za-z]{0,4}-?\d{7,}/g, '［番号］')
    .replace(/(東京都|北海道|大阪府|京都府|[一-龥]{2,3}県)(?:[一-龥々ヶ]{1,6}?[市区町村郡])*(?:[一-龥々ヶぁ-んァ-ヶ\d]{1,12}?(?:\d+丁目(?:[\d-ー]*(?:番地?|号)?)*|\d+(?:[-ー]\d+){1,2}|\d+番地?))?/g, '［住所］')
    .replace(/\d{1,4}丁目(?:[\d-ー]*(?:番地?|号)?)*|(?<![\d-])\d{1,4}-\d{1,4}-\d{1,4}(?![\d-])/g, '［住所］')
    .replace(/(氏名|名前|お名前|契約者名?|名義人?)(は|:|：|\s)\s*[^\s、。,]{1,12}/g, '$1$2［氏名］')
    .replace(/(お世話になって(?:おり|い)ます|お世話になります|お疲れ様です)([。、]?\s*)[一-龥々]{1,4}\s?[一-龥々ぁ-んァ-ヶー]{0,5}(?=と申します|です)/g, '$1$2［氏名］')
    .replace(/[一-龥々]{1,4}\s?[一-龥々ぁ-んァ-ヶー]{0,5}(?=と申します)/g, '［氏名］')
    .replace(/\b(Mr|Ms|Mrs|Miss|Dr)\.?\s+[A-Z][a-zA-Z-]+/g, '［氏名］')
    .replace(/([一-龥々]{1,4}|[ァ-ヶー]{2,8})(様|さま|さん|殿|氏)/g, (m, n, h) => VOC_STOP.test(n) ? m : '〇〇' + h);
  return t;
}
const vocClip = (s, n = 90) => s.length > n ? s.slice(0, n - 1) + '…' : s;

/* ---------- columns ---------- */
const VOC_PREF = {reason: /ケースの理由|case reason|^理由$|reason/i, start: /作成|created|opened|受付/i}; /* when several columns fit a role */
function vocCols(head) {
  const map = {};
  head.forEach((h, i) => { if (!h || VOC_NEVER.test(h)) return; const r = VOC_ROLES.find(r => !(r[0] in map) && r[3].test(h)); if (r) map[r[0]] = i; });
  Object.entries(VOC_PREF).forEach(([k, re]) => { const i = head.findIndex(h => h && !VOC_NEVER.test(h) && re.test(h)); if (i < 0 || map[k] === i) return;
    const old = map[k], free = Object.values(map).includes(i) ? Object.keys(map).find(x => map[x] === i) : null; map[k] = i; if (free) delete map[free];
    if (old != null) { const r = VOC_ROLES.find(r => !(r[0] in map) && r[3].test(head[old])); if (r) map[r[0]] = old; } });
  return map;
}
function vocHeaderIdx(rows) { let best = 0, bi = 0; rows.slice(0, 10).forEach((r, i) => { const s = r.filter(h => h && VOC_ROLES.some(x => x[3].test(h))).length; if (s > best) { best = s; bi = i; } }); return bi; }
function vocLoad(buf, name) {
  const {text} = sfDecode(buf), rows = sfParse(text).filter(r => r.some(c => String(c).trim()));
  if (rows.length < 2) { toast(L('行が読めませんでした', 'No rows found')); return; }
  const hi = vocHeaderIdx(rows), head = rows[hi].map(h => String(h).trim());
  VOC = {case: C.id, raw: {head, body: rows.slice(hi + 1), name: String(name || '').slice(0, 80)}, map: vocCols(head), recs: null, busy: null, prog: ''};
  if (!('subject' in VOC.map) && !('desc' in VOC.map)) toast(L('件名か説明の列が見つかりません。列の割り当てを確かめてください', 'No subject or description column found. Check the column roles.'));
  render();
}

/* ---------- classification ---------- */
/* the earlier hint wins (e.g. a dedicated 'missing parcel' row before a general delivery row) */
function vocHintIdx(names, hints) { for (const h of hints) { const v = vnorm(h), i = names.findIndex(n => n.includes(v)); if (i >= 0) return i; } return -1; }
function vocReasonIdx(text, rv, rows) {
  const names = rows.map(r => vnorm(r.n));
  if (rv) { const v = vnorm(rv); let i = names.findIndex(n => n && (n === v || n.includes(v) || v.includes(n))); if (i >= 0) return i;
    for (const [re, hints] of VOC_RKW) if (re.test(rv)) { i = vocHintIdx(names, hints); if (i >= 0) return i; } }
  for (const [re, hints, soft] of VOC_RKW) if (re.test(text)) { const i = vocHintIdx(names, hints); if (i >= 0 || !soft) return i; } /* the first topic named decides; -1 if the case has no such reason */
  return -1;
}
function vocTheme(t) { for (const th of VOC_TH) if (th.re && th.re.test(t)) return th.k; return 'none'; }
function vocClass(th, row, t) {
  if (th === 'delay' || th === 'repeat' || th === 'system' || th === 'quality' || th === 'solicit') return 'prevent';
  if (th === 'unclear' || ((th === 'none' || th === 'effort') && VOC_SELF.test(t))) return 'self';
  return row?.fd ? 'prevent' : 'human';
}
function vocRecords() {
  const {raw, map} = VOC, rows = C.reasons.rows, order = sfState().order || 'auto', g = (r, k) => k in map ? String(r[map[k]] ?? '').trim() : '';
  const ord = order === 'auto' && 'start' in map ? sfDetectOrder(raw.body.slice(0, 200).map(r => r[map.start])) : order;
  return raw.body.map(r => {
    const subj = vocMask(g(r, 'subject')), desc = vocMask(g(r, 'desc')), rv = g(r, 'reason'), t = subj + ' ' + desc;
    if (!t.trim() && !rv) return null;
    const tc = t.replace(/［[^］]{1,6}］|〇〇/g, ' '); /* mask tokens such as ［住所］ must not count as keywords */
    const ri = vocReasonIdx(tc, rv, rows), th = vocTheme(tc), cs = sfNum(g(r, 'csat')), ro = sfBool(g(r, 'reopen'));
    return {t: 'start' in map ? sfDate(g(r, 'start'), ord) : NaN, ri, th, cls: vocClass(th, rows[ri], tc), cs, ro, subj, txt: vocClip((subj ? subj + '：' : '') + desc, 90), ch: g(r, 'origin'), ai: false};
  }).filter(Boolean);
}
function vocAgg(recs) {
  const rows = C.reasons.rows, by = new Map(), th = {}, cl = {prevent: 0, self: 0, human: 0}, wk = new Map(), ex = {}, q = {};
  const exk = {}, acc = () => ({cnt: 0, cls: {prevent: 0, self: 0, human: 0}, th: {}, csN: 0, csS: 0, roN: 0, roS: 0});
  let ts = [];
  recs.forEach(x => {
    const key = x.ri >= 0 ? rows[x.ri].n : '';
    const a = by.get(key) || acc(); by.set(key, a); a.cnt++; a.cls[x.cls]++; a.th[x.th] = (a.th[x.th] || 0) + 1;
    if (isFinite(x.cs)) { a.csN++; a.csS += x.cs; } if (x.ro === 0 || x.ro === 1) { a.roN++; a.roS += x.ro; }
    const T = th[x.th] || (th[x.th] = {cnt: 0, csN: 0, csS: 0}); T.cnt++; if (isFinite(x.cs)) { T.csN++; T.csS += x.cs; }
    cl[x.cls]++;
    if (isFinite(x.t)) { ts.push(x.t); const w = sfWeek(x.t), W = wk.get(w) || {w, n: 0, p: 0, s: 0}; wk.set(w, W); W.n++; if (x.cls === 'prevent') W.p++; if (x.cls === 'self') W.s++; }
    if (x.th !== 'none' && x.txt) { const e = ex[x.th] || (ex[x.th] = []), ks = exk[x.th] || (exk[x.th] = new Set()), key = x.subj || x.txt; if (e.length < 3 && !ks.has(key)) { ks.add(key); e.push(x.txt); } }
    if (key && x.subj) { const e = q[key] || (q[key] = []); const s = vocClip(x.subj, 60); if (e.length < 3 && !e.includes(s)) e.push(s); }
  });
  ts.sort((a, b) => a - b);
  const n = recs.length, R = [...by.entries()].filter(([k]) => k).map(([k, a]) => ({n: k, cnt: a.cnt, cls: a.cls, th: a.th, csat: a.csN ? a.csS / a.csN : null, ro: a.roN ? a.roS / a.roN * 100 : null})).sort((a, b) => b.cnt - a.cnt);
  const U = by.get(''), csAll = recs.filter(x => isFinite(x.cs)), roAll = recs.filter(x => x.ro === 0 || x.ro === 1);
  return {v: 1, at: Date.now(), file: VOC.raw?.name || '', n, from: ts.length ? sfDay(ts[0]) : '', to: ts.length ? sfDay(ts.at(-1)) : '', cols: Object.fromEntries(Object.entries(VOC.map).map(([k, i]) => [k, VOC.raw.head[i]])),
    unk: U ? U.cnt : 0, unkCls: U ? U.cls : null, R, T: Object.entries(th).map(([k, a]) => ({k, cnt: a.cnt, csat: a.csN ? a.csS / a.csN : null})).sort((a, b) => b.cnt - a.cnt), CL: cl,
    csat: csAll.length ? csAll.reduce((s, x) => s + x.cs, 0) / csAll.length : null, csMax: csAll.length ? csAll.reduce((m, x) => x.cs > m ? x.cs : m, -Infinity) : null, ro: roAll.length ? roAll.reduce((s, x) => s + x.ro, 0) / roAll.length * 100 : null,
    W: [...wk.values()].sort((a, b) => a.w.localeCompare(b.w)), EX: ex, Q: q, ai: recs.filter(x => x.ai).length, out: C.voc?.out || {faq: '', script: '', train: ''}, applied: C.voc?.applied || {}};
}
function vocRun() { VOC.recs = vocRecords(); if (!VOC.recs.length) { toast(L('分類できる行がありません', 'No rows to classify')); return; } C.voc = vocAgg(VOC.recs); touch(); render(); toast(L(`${VOC.recs.length}件を分類しました`, `Classified ${VOC.recs.length} cases`)); }
/* AI pass for cases the keywords could not place (reason unknown, or routine + needs-agent), masked text only */
async function vocAI() {
  const s = await getSample(); if (!s || !VOC.recs) { toast(VOC_NOAI()); return; }
  const rows = C.reasons.rows, todo = VOC.recs.map((x, i) => [x, i]).filter(([x]) => x.ri < 0 || (x.th === 'none' && x.cls === 'human')).slice(0, 200);
  if (!todo.length) { toast(L('AIに回す件はありません', 'Nothing left for AI')); return; }
  VOC.busy = new AbortController(); let done = 0, needCode = false;
  const ths = VOC_TH.map(t => `${t.k}=${t.ja}`).join(' / ');
  for (let b = 0; b < todo.length; b += 20) {
    if (VOC.busy?.signal.aborted) break;
    const part = todo.slice(b, b + 20);
    VOC.prog = L(`AIで分類中… ${done}/${todo.length}件`, `Classifying with AI… ${done}/${todo.length}`); render();
    const prompt = `コールセンターのケースを分類してください。文は個人情報を伏せ字にしてあります。\n用件の候補（この中から番号で選ぶ。合わなければ -1）:\n${rows.map((r, i) => `${i}: ${r.n}`).join('\n')}\n不満の種類（キーで選ぶ）: ${ths}\n要否: prevent=自社の遅れ・不具合・案内不足で起きた（防げた） / self=FAQやWeb、IVRで済む / human=人の判断や対応が必要\nJSONの配列だけを返す。形: [{"i":0,"r":2,"t":"delay","c":"prevent"}]\nケース:\n${part.map(([x], j) => `${j}: ${x.txt}`).join('\n')}`;
    let out = null;
    try {
      for (let tryN = 0; ; tryN++) { /* free AI plans have per-minute limits: wait and retry twice */
        try { out = await s.json(prompt, {modelTier: 'quick', signal: VOC.busy.signal}); break; }
        catch (e) { if (e?.code !== 'rate_limited' || tryN >= 2) throw e; VOC.prog = L('AIの利用上限に達したので、20秒待ってから続けます…', 'Hit the AI rate limit; continuing in 20 seconds…'); render(); await new Promise(r => setTimeout(r, 20000)); if (VOC.busy?.signal.aborted) throw {code: 'aborted'}; }
      }
      (Array.isArray(out) ? out : out?.items || []).forEach(o => { const p = part[+o.i]; if (!p) return; const x = p[0]; const r = +o.r;
        if (Number.isInteger(r) && r >= -1 && r < rows.length) x.ri = r; if (VOC_TK[o.t]) x.th = o.t; if (VOC_CLS[o.c]) x.cls = o.c; x.ai = true; });
    } catch (e) { if (e?.code === 'aborted' || VOC.busy?.signal.aborted) break; if (e?.code === 'not_granted') { if (typeof aiCodeMode === 'function' && aiCodeMode()) needCode = true; else toast(VOC_NOAI()); break; } toast(L('AIの分類が途中で止まりました：', 'AI classification stopped: ') + (e?.message || e?.code || '')); break; }
    done += part.length;
  }
  VOC.busy = null; VOC.prog = ''; C.voc = vocAgg(VOC.recs); touch(); render();
  if (needCode && $('vocAICode')) { aiCodeForm($('vocAICode'), Boolean(window.SUITE_PLATFORM?.hasCode?.()), vocAI); return; }
  if (done) toast(L(`AIで${done}件を見直しました`, `AI reviewed ${done} cases`));
}

/* ---------- connections ---------- */
function vocSuggestLever(cls, cur, th = {}) {
  const top = Object.entries(cls).sort((a, b) => b[1] - a[1])[0][0], pain = Object.entries(th).filter(([k]) => k !== 'none').sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top === 'prevent') return pain === 'quality' || pain === 'system' ? cur : 'notify'; /* defects are fixed upstream, not by a contact-center lever */
  if (top === 'self') return ['faq', 'ivr', 'bot', 'genai'].includes(cur) ? cur : 'faq';
  return 'assist';
}
function vocPlan(v = C.voc) {
  const rows = C.reasons.rows, matched = v.R.reduce((s, r) => s + r.cnt, 0) + (v.unk || 0);
  const P = rows.map(r => { const x = v.R.find(y => y.n === r.n); const sh = x ? x.cnt / matched * 100 : 0; const pv = x ? x.cls.prevent / x.cnt * 100 : 0;
    return {r, x, sh: Math.round(sh * 10) / 10, fd: x ? pv >= 50 : r.fd, pv, lv: x ? vocSuggestLever(x.cls, r.lv, x.th) : r.lv}; })
    .concat(v.unk ? [{r: null, x: {cnt: v.unk, cls: v.unkCls}, sh: Math.round(v.unk / matched * 1000) / 10, fd: false, pv: 0, lv: 'none'}] : []);
  const big = P.reduce((b, p) => p.sh > b.sh ? p : b, P[0]), sum = P.reduce((s, p) => s + p.sh, 0); /* make the rounded shares add up to 100 */
  if (big && sum > 0) big.sh = Math.round((big.sh + 100 - sum) * 10) / 10; return P;
}
function vocApply(o) {
  const P = vocPlan(); if (typeof snapTake === 'function') snapTake('before-voc');
  P.forEach(p => {
    if (!p.r) { const name = L('その他（VOCで分類できない）', 'Other (unclassified in VOC)'); let row = C.reasons.rows.find(r => r.n === name); if (!row) { row = {n: name, sh: 0, aht: 8, fd: false, lv: 'none', dfl: null, cut: null}; C.reasons.rows.push(row); } if (o.sh) row.sh = p.sh; return; }
    if (o.sh) p.r.sh = p.sh; if (o.fd && p.x) p.r.fd = p.fd; if (o.lv && p.x) p.r.lv = p.lv;
  });
  const W = vocFullWeeks(C.voc.W); if (o.vol && !nz(C.vol.month) && W.length) C.vol.month = Math.round(W.reduce((s2, w) => s2 + w.n, 0) / W.length * 4.33);
  C.voc.applied.reasons = today(); touch(); render(); toast(L('呼量削減に反映しました（反映前の状態は復元ポイントに残しています）', 'Applied to Deflection (the previous state is kept as a restore point)'));
}
function vocCands(v = C.voc) {
  const out = [];
  v.R.filter(r => r.cls.prevent).sort((a, b) => b.cls.prevent - a.cls.prevent).slice(0, 3).forEach(r => { const pv = r.cls.prevent / r.cnt * 100, mth = Object.entries(r.th).filter(([k]) => k !== 'none').sort((a, b) => b[1] - a[1])[0];
    out.push({key: 'r:' + r.n, imp: pv >= 50 ? 3 : 2, title: L(`「${r.n}」の防げた問い合わせを減らす`, `Cut preventable contacts in “${r.n}”`), note: L(`VOC：${r.cnt}件のうち防げた問い合わせ ${fx(pv, 0)}%（${v.from}〜${v.to}）。${mth ? '主な不満：' + VOC_TK[mth[0]].ja + '。' : ''}打ち手：${mth ? VOC_TK[mth[0]].act[0] : '発生の原因を特定し、先回りの通知と案内を整える'}`, `VOC: ${fx(pv, 0)}% of ${r.cnt} cases preventable (${v.from}–${v.to}). ${mth ? 'Main pain: ' + VOC_TK[mth[0]].en + '. ' : ''}Action: ${mth ? VOC_TK[mth[0]].act[1] : 'find the cause; add proactive notices and guidance'}`)}); });
  const acts = new Set(out.map(o => o.note));
  v.T.filter(t => t.k !== 'none' && ![...acts].some(n => n.includes(VOC_TK[t.k].act[0]) || n.includes(VOC_TK[t.k].act[1]))).slice(0, 3).forEach(t => { const T = VOC_TK[t.k];
    out.push({key: 't:' + t.k, imp: t.cnt / v.n >= .1 ? 3 : 2, title: L(`VOCの不満「${T.ja}」への対策`, `Fix VOC pain point “${T.en}”`), note: L(`VOC：${t.cnt}件（全体の${fx(t.cnt / v.n * 100, 0)}%）。打ち手：${T.act[0]}`, `VOC: ${t.cnt} cases (${fx(t.cnt / v.n * 100, 0)}%). Action: ${T.act[1]}`)}); });
  return out;
}
function vocMakeTasks(keys) {
  const P = pmState(), have = new Set(P.tasks.map(t => t.src)); let n = 0;
  vocCands().filter(c => keys.includes(c.key) && !have.has('voc:' + c.key)).forEach(c => { P.tasks.push(pmNew({title: c.title, note: c.note, imp: c.imp, urg: 2, phase: L('31〜60日：根本原因への打ち手', 'Days 31–60: root causes'), src: 'voc:' + c.key})); n++; });
  C.voc.applied.tasks = today(); touch(); render(); toast(n ? L(`タスクを${n}件作りました`, `Created ${n} tasks`) : L('同じタスクはすでにあります', 'These tasks already exist'));
}
/* drop a short first or last week (exports rarely start on a Monday) */
function vocFullWeeks(W) {
  const md = [...W].map(w => w.n).sort((a, b) => a - b)[Math.floor(W.length / 2)] || 0, a = W.slice();
  if (a.length > 4 && a[0].n < md * .6) a.shift(); if (a.length > 4 && a.at(-1).n < md * .6) a.pop(); return a;
}
/* index of the first week after the biggest step in the mean (at least 2 weeks on each side) */
const vMed = a => { const b = [...a].sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
function vocStep(v) { let best = Math.floor(v.length / 2), bd = -1; /* medians, so a one-off spike does not pass for the change */
  for (let k = 2; k <= v.length - 2; k++) { const d = Math.abs(vMed(v.slice(0, k)) - vMed(v.slice(k))); if (d > bd) { bd = d; best = k; } } return best; }
/* weeks before the start to compare with: back to the last unusual week (far from the median: 3 robust SDs and at least 25%), 3 to 8 weeks */
function vocWin(v, s) {
  const pre = v.slice(0, s), md = vMed(pre), thr = Math.max(3 * 1.4826 * vMed(pre.map(x => Math.abs(x - md))), .25 * md, 1);
  let k = s - 1; while (k >= 0 && Math.abs(pre[k] - md) <= thr && s - k <= 8) k--;
  const w = s - 1 - k; return w >= 3 ? {w, out: k >= 0 && Math.abs(pre[k] - md) > thr ? k : -1} : {w: Math.min(8, s), out: -1};
}
function vocToImpact() {
  const W = vocFullWeeks(C.voc.W); if (W.length < 4) { toast(L('丸ごとそろった週が4週分以上必要です', 'Needs at least 4 full weeks')); return; }
  C.imp.data.vprev = W.map(w => ({w: w.w.slice(5), v: w.p, p: null, c: null, note: ''})); C.imp.data.vtotal = W.map(w => ({w: w.w.slice(5), v: w.n, p: null, c: null, note: ''}));
  const P = W.map(w => w.p), s0 = vocStep(P), win = vocWin(P, s0);
  C.imp.metric = 'vprev'; C.imp.start = s0; C.imp.win = win.w; C.voc.applied.imp = today(); touch();
  const ex = win.out >= 0 ? L(`比べる期間は${win.w}週です（${W[win.out].w.slice(5)}の週は件数が普段と大きく違うので外しました）。`, `Comparing ${win.w} weeks (the week of ${W[win.out].w.slice(5)} was unusual and is left out). `) : '';
  toast(L(`効果測定に送りました。変化が一番大きい週（${W[s0].w.slice(5)}）を仮に「導入した週」にしています。${ex}実際に打ち手を入れた週に直してください`, `Sent to Impact. The week with the biggest change (${W[s0].w.slice(5)}) is set as the start week for now. ${ex}Change it to the week the change went live.`)); go('impact');
}
/* summary for AI prompts and the report (aggregates and masked excerpts only) */
function vocCtx(c = C) {
  const v = c.voc; if (!v) return '';
  const pc0 = (a, b) => b ? Math.round(a / b * 100) + '%' : '-';
  return `# VOC分析（Salesforceのケース ${v.n}件、${v.from}〜${v.to}、個人情報は伏せ字）\n防げた ${pc0(v.CL.prevent, v.n)} / セルフで済む ${pc0(v.CL.self, v.n)} / 人が必要 ${pc0(v.CL.human, v.n)}${v.csat != null ? ` / 満足度平均 ${fx(v.csat, 2)}` : ''}${v.ro != null ? ` / 再オープン率 ${fx(v.ro, 1)}%` : ''}\n用件別: ` +
    v.R.map(r => `${r.n} ${r.cnt}件（防げた${pc0(r.cls.prevent, r.cnt)}、セルフ${pc0(r.cls.self, r.cnt)}）`).join(' / ') + (v.unk ? ` / 分類できない ${v.unk}件` : '') +
    `\n不満の種類: ` + v.T.filter(t => t.k !== 'none').map(t => `${VOC_TK[t.k].ja} ${t.cnt}件`).join(' / ') +
    `\n代表的な声: ` + Object.entries(v.EX).map(([k, a]) => `【${VOC_TK[k].ja}】` + a.join(' ／ ')).join(' ') +
    `\nよくある件名: ` + Object.entries(v.Q).map(([k, a]) => `【${k}】` + a.join(' ／ ')).join(' ');
}
function vocRepHTML() {
  const v = C.voc; if (!v) return '';
  const p = k => fx(v.CL[k] / v.n * 100, 0) + '%';
  return `<p>${L(`Salesforceのケース${fx(v.n)}件（${v.from}〜${v.to}）を分類しました。防げた問い合わせ ${p('prevent')}、セルフで済む ${p('self')}、人が必要 ${p('human')}。`, `${fx(v.n)} Salesforce cases (${v.from}–${v.to}): preventable ${p('prevent')}, self-service ${p('self')}, needs an agent ${p('human')}.`)}</p>
    <table><thead><tr><th>${L('用件', 'Reason')}</th><th>${L('件数', 'Cases')}</th><th>${L('構成比', 'Share')}</th><th>${L('防げた', 'Preventable')}</th></tr></thead><tbody>${v.R.slice(0, 6).map(r => `<tr><td>${esc(rn(r.n))}</td><td>${fx(r.cnt)}</td><td>${pc(r.cnt / v.n * 100, 0)}</td><td>${pc(r.cls.prevent / r.cnt * 100, 0)}</td></tr>`).join('')}</tbody></table>
    ${v.T.filter(t => t.k !== 'none').length ? `<p><b>${L('主な不満', 'Main pain points')}</b>：${v.T.filter(t => t.k !== 'none').slice(0, 4).map(t => `${esc(L(VOC_TK[t.k].ja, VOC_TK[t.k].en))} ${fx(t.cnt)}${L('件', '')}`).join('、')}</p>` : ''}
    ${Object.values(v.EX).flat().length ? `<p><b>${L('代表的な声（個人情報は伏せ字）', 'Representative comments (personal data masked)')}</b></p><ul>${Object.values(v.EX).flat().slice(0, 4).map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}`;
}

/* ---------- view ---------- */
function vocMapCard() {
  const {raw, map} = VOC, roleOf = i => Object.keys(map).find(k => map[k] === i);
  const prev = raw.body.slice(0, 4).map(r => vocClip([map.subject != null ? vocMask(r[map.subject]) : '', map.desc != null ? vocMask(r[map.desc]) : ''].filter(Boolean).join('：'), 140));
  return `<div class="card"><h3>${L('列の使い方', 'Column roles')} <span class="note">${esc(raw.name)} ・ ${fx(raw.body.length)}${L('行', ' rows')}</span></h3>
    <p class="note">${L('取引先・氏名・電話・メール・住所・担当者などの列は読みません。件名と説明は、伏せ字にしてから分類にだけ使います。', 'Account, name, phone, email, address and owner columns are never read. Subject and description are masked, then used only to classify.')}</p>
    <div class="scroll"><table class="vocMap"><thead><tr><th>${L('CSVの列', 'CSV column')}</th><th>${L('使い方', 'Role')}</th></tr></thead><tbody>${raw.head.map((h, i) => { const nv = !h || VOC_NEVER.test(h), r = roleOf(i);
      return `<tr><td>${esc(h || '（空）')}</td><td>${nv ? `<span class="pill bad">${L('読まない（個人情報）', 'Not read (personal data)')}</span>` : `<select data-vocrole="${i}" aria-label="${esc(h)}"><option value="">${L('使わない', 'Not used')}</option>${VOC_ROLES.map(x => `<option value="${x[0]}"${r === x[0] ? ' selected' : ''}>${esc(L(x[1], x[2]))}</option>`).join('')}</select>`}</td></tr>`; }).join('')}</tbody></table></div>
    <h4 style="margin-top:12px">${L('伏せ字のあとの文（先頭4件）', 'Masked text (first 4 rows)')}</h4><ul class="vocEx">${prev.map(s => `<li>${esc(s || '—')}</li>`).join('')}</ul>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn pri" id="vocRun">${L('キーワードで分類する', 'Classify by keywords')}</button>
    ${VOC.recs ? `<button class="btn ai" id="vocAI"${VOC.busy ? ' disabled' : ''}>✦ ${L(`分からなかった件をAIで分類（最大200件）`, 'Classify the unclear ones with AI (up to 200)')}</button>${VOC.busy ? `<button class="btn ghost" id="vocStop">${L('止める', 'Stop')}</button>` : ''}` : ''}
    <span class="note" id="vocProg">${esc(VOC.prog)}</span></div><div id="vocAICode" style="margin-top:8px"></div></div>`;
}
function vocResult(v) {
  const n = v.n, sp = k => v.CL[k] / n * 100;
  const k = (l, val, s) => `<div class="kpi"><div class="l">${l}</div><div class="v num">${val}</div><div class="s">${s || ''}</div></div>`;
  const seg = c => `<span class="vseg" title="${esc(L(VOC_CLS.prevent[0], VOC_CLS.prevent[1]))} ${c.prevent} / ${esc(L(VOC_CLS.self[0], VOC_CLS.self[1]))} ${c.self} / ${esc(L(VOC_CLS.human[0], VOC_CLS.human[1]))} ${c.human}">${['prevent', 'self', 'human'].map(x => `<i style="width:${(c[x] / Math.max(1, c.prevent + c.self + c.human) * 100).toFixed(1)}%;background:${VOC_CLS[x][2]}"></i>`).join('')}</span>`;
  const plan = vocPlan(v), cands = vocCands(v), have = new Set(pmState().tasks.map(t => t.src)), lvn = key => L(LEVERS[key]?.ja || key, LEVERS[key]?.en || key);
  const csTxt = v.csat != null ? fx(v.csat, 2) + (v.csMax <= 5 ? ' / 5' : v.csMax <= 10 ? ' / 10' : '') : '';
  return `<div class="card"><div class="hdr"><h3 style="margin:0">${L('分類の結果', 'Results')}</h3><span class="sp"></span><span class="note">${esc(v.file)} ・ ${esc(v.from)}〜${esc(v.to)}${v.ai ? ` ・ ${L('AIで見直し ', 'AI-reviewed ')}${fx(v.ai)}${L('件', '')}` : ''}</span></div>
    ${v.unk / n > .3 ? `<div class="discl" style="margin:0 0 12px">${L(`${pc(v.unk / n * 100, 0)}のケースが、この案件の用件（呼量削減の一覧）に当てはまりませんでした。案件の業種とCSVが合っているか確かめてください。「AIで分類」で減ることもあります。`, `${pc(v.unk / n * 100, 0)} of cases did not match this case’s reasons (the Deflection list). Check that the case’s industry fits the CSV; AI classification may help.`)}</div>` : ''}
    <div class="kpis">${k(L('ケースの件数', 'Cases'), fx(n), v.unk ? L(`分類できない ${fx(v.unk)}件`, `${fx(v.unk)} unclassified`) : '')}${k(L(VOC_CLS.prevent[0], VOC_CLS.prevent[1]), pc(sp('prevent'), 0), L('遅れ・不具合・再連絡など、自社起因で起きた問い合わせ', 'Caused by delays, defects or repeat contact'))}${k(L(VOC_CLS.self[0], VOC_CLS.self[1]), pc(sp('self'), 0), L('FAQ・Web・IVRで済む問い合わせ', 'Could be FAQ, web or IVR'))}${k(L(VOC_CLS.human[0], VOC_CLS.human[1]), pc(sp('human'), 0), L('人の判断や対応が必要', 'Needs human judgment'))}${csTxt ? k(L('満足度（平均）', 'Satisfaction (avg)'), csTxt, '') : ''}${v.ro != null ? k(L('再オープン率', 'Reopen rate'), pc(v.ro, 1), '') : ''}</div>
    <div class="legend" style="margin:10px 0">${Object.values(VOC_CLS).map(c => `<span><i style="background:${c[2]}"></i>${esc(L(c[0], c[1]))}</span>`).join('')}</div>
    <div class="scroll"><table style="min-width:680px"><thead><tr><th style="min-width:180px">${L('用件', 'Reason')}</th><th class="r">${L('件数', 'Cases')}</th><th class="r">${L('構成比', 'Share')}</th><th style="min-width:160px">${L('内訳', 'Mix')}</th><th>${L('主な不満', 'Main pain point')}</th>${v.csat != null ? `<th class="r">${L('満足度', 'CSAT')}</th>` : ''}</tr></thead>
    <tbody>${v.R.map(r => { const m = Object.entries(r.th).filter(([x]) => x !== 'none').sort((a, b) => b[1] - a[1])[0]; return `<tr><td>${esc(rn(r.n))}</td><td class="r num">${fx(r.cnt)}</td><td class="r num">${pc(r.cnt / n * 100, 0)}</td><td>${seg(r.cls)}</td><td>${m ? esc(L(VOC_TK[m[0]].ja, VOC_TK[m[0]].en)) + ` <span class="note">${m[1]}</span>` : '<span class="note">—</span>'}</td>${v.csat != null ? `<td class="r num">${r.csat != null ? fx(r.csat, 2) : '–'}</td>` : ''}</tr>`; }).join('')}
    ${v.unk ? `<tr><td class="note">${L('分類できない', 'Unclassified')}</td><td class="r num">${fx(v.unk)}</td><td class="r num">${pc(v.unk / n * 100, 0)}</td><td>${seg(v.unkCls)}</td><td></td>${v.csat != null ? '<td></td>' : ''}</tr>` : ''}</tbody></table></div></div>
  <div class="g2"><div class="card"><h3>${L('不満の種類', 'Pain points')}</h3>${bars(v.T.filter(t => t.k !== 'none').map(t => ({l: L(VOC_TK[t.k].ja, VOC_TK[t.k].en), v: t.cnt, txt: fx(t.cnt) + L('件', '')})))}
      <p class="note">${L('「通常の問い合わせ」', '“Routine request”')} ${fx(v.T.find(t => t.k === 'none')?.cnt || 0)}${L('件は除いています。', ' cases are not shown.')}</p></div>
    <div class="card"><h3>${L('代表的な声（伏せ字済み）', 'Representative comments (masked)')}</h3>${Object.entries(v.EX).length ? Object.entries(v.EX).map(([kk, a]) => `<h4>${esc(L(VOC_TK[kk].ja, VOC_TK[kk].en))}</h4><ul class="vocEx">${a.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`).join('') : `<p class="note">${L('不満の声は見つかりませんでした。', 'No complaints found.')}</p>`}</div></div>
  ${v.W.length >= 2 ? `<div class="card"><h3>${L('週ごとの件数', 'Cases by week')}</h3><svg id="vocSvg" class="ch" role="img" aria-label="weekly"></svg><div class="legend"><span><i style="background:#3fa9f5"></i>${L('全体', 'All')}</span><span><i style="background:#ff6b6b"></i>${L(VOC_CLS.prevent[0], VOC_CLS.prevent[1])}</span></div></div>` : ''}

  <h3 style="margin:22px 0 10px">${L('結果をスイートにつなぐ', 'Use the results in the suite')}</h3>
  <div class="card" id="vocC1"><div class="hdr"><h3 style="margin:0">1. ${L('呼量削減・ROIに反映', 'Apply to Deflection & ROI')}</h3><span class="sp"></span>${v.applied.reasons ? `<span class="pill ok">${L('反映済み ', 'Applied ')}${esc(v.applied.reasons)}</span>` : ''}</div>
    <p class="note">${L('VOCの件数から用件の構成比を出し、防げた問い合わせが半分以上の用件に「なくすべき」の印を付けます。打ち手は、防げた→先回り通知、セルフ→FAQなど、人が必要→オペレーター支援を提案します。', 'Sets the reason mix from VOC counts and flags reasons where at least half the cases are preventable as failure demand. Suggested levers: preventable → proactive notices, self-service → FAQ etc., needs an agent → agent assist.')}</p>
    <div class="scroll"><table style="min-width:640px"><thead><tr><th>${L('用件', 'Reason')}</th><th class="r">${L('構成比（今→VOC）', 'Share (now → VOC)')}</th><th>${L('なくすべき', 'Failure demand')}</th><th>${L('打ち手（今→提案）', 'Lever (now → suggested)')}</th></tr></thead><tbody>
    ${plan.map(p => `<tr><td>${p.r ? esc(rn(p.r.n)) : `<span class="note">${L('その他（VOCで分類できない）', 'Other (unclassified in VOC)')}</span>`}</td><td class="r num">${p.r ? fx(nz(p.r.sh), 1) : '–'}% → <b>${fx(p.sh, 1)}%</b></td><td>${p.r ? (p.r.fd ? '✓' : '–') + ' → ' + (p.fd ? '<b>✓</b>' : '–') : '–'}</td><td>${p.r ? esc(lvn(p.r.lv)) + (p.x && p.lv !== p.r.lv ? ` → <b>${esc(lvn(p.lv))}</b>` : '') : '–'}</td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="gap:14px;flex-wrap:wrap;margin-top:10px"><label class="chk"><input type="checkbox" id="vocOsh" checked> ${L('構成比', 'Shares')}</label><label class="chk"><input type="checkbox" id="vocOfd" checked> ${L('なくすべきの印', 'Failure-demand flags')}</label><label class="chk"><input type="checkbox" id="vocOlv"> ${L('打ち手も提案どおりにする', 'Also switch levers')}</label>${nz(C.vol.month) ? '' : `<label class="chk"><input type="checkbox" id="vocOvol" checked> ${L(`月間の件数が空なので、VOCから入れる（約${fx(Math.round(vocFullWeeks(v.W).reduce((s2, w) => s2 + w.n, 0) / Math.max(1, vocFullWeeks(v.W).length) * 4.33))}件）`, `Monthly volume is empty: fill it from VOC (about ${fx(Math.round(vocFullWeeks(v.W).reduce((s2, w) => s2 + w.n, 0) / Math.max(1, vocFullWeeks(v.W).length) * 4.33))})`)}</label>`}
    <button class="btn pri" id="vocApply">${L('呼量削減に反映する', 'Apply to Deflection')}</button><button class="btn ghost" data-go="automation">${L('呼量削減を開く', 'Open Deflection')}</button></div></div>
  <div class="card" id="vocC2"><div class="hdr"><h3 style="margin:0">2. ${L('課題とタスクを作る', 'Create issues and tasks')}</h3><span class="sp"></span>${v.applied.tasks ? `<span class="pill ok">${L('作成済み ', 'Created ')}${esc(v.applied.tasks)}</span>` : ''}</div>
    <p class="note">${L('防げた問い合わせの多い用件と、多い不満から、打ち手つきのタスクを作ります（31〜60日の段階、担当とRACIはタスク画面で決めます）。', 'Creates tasks with actions from the most preventable reasons and the top pain points (days 31–60; set owners and RACI on the Tasks screen).')}</p>
    <div class="vocCand">${cands.map(c => { const dup = have.has('voc:' + c.key); return `<label class="chk vc"><input type="checkbox" data-vck="${esc(c.key)}"${dup ? ' disabled' : ' checked'}> <span><b>${esc(c.title)}</b>${dup ? ` <span class="pill">${L('作成済み', 'Exists')}</span>` : ''}<br><span class="note">${esc(c.note)}</span></span></label>`; }).join('') || `<p class="note">${L('候補はありません。', 'No candidates.')}</p>`}</div>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn pri" id="vocTasks"${cands.length ? '' : ' disabled'}>${L('選んだタスクを作る', 'Create selected tasks')}</button><button class="btn ghost" data-go="tasks">${L('タスク・スケジュールを開く', 'Open Tasks')}</button></div></div>
  <div class="card" id="vocC3"><h3>3. ${L('FAQ・トークスクリプト・研修', 'FAQ, talk script and training')}</h3>
    <p class="note">${L('用件ごとのよくある件名を題材に、FAQ案、トークスクリプトの直す点、研修のテーマを作ります。AIの下書きは「保存」で案件に残り、トークスクリプト（「顧客の声（VOC）」タブ）とトレーニング（研修のトップ）にも渡ります。VOCの不満をもとにしたロールプレイのシナリオも、トレーニングに自動で入ります。', 'Uses the frequent subjects per reason to draft FAQ entries, talk-script fixes and training topics. Saved drafts stay with the case and are passed to Talk scripts (the “VOC” tab) and Training (its home page). Training also gets role-play scenarios built from the VOC pain points.')}</p>
    <details><summary>${L('よくある件名（伏せ字済み）', 'Frequent subjects (masked)')}</summary>${Object.entries(v.Q).map(([kk, a]) => `<h4>${esc(kk)}</h4><ul class="vocEx">${a.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`).join('')}</details>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn ai" data-vocai="faq">✦ ${L('FAQ案を作る', 'Draft FAQ')}</button><button class="btn ai" data-vocai="script">✦ ${L('トークスクリプトの直す点', 'Talk-script fixes')}</button><button class="btn ai" data-vocai="train">✦ ${L('研修のテーマ', 'Training topics')}</button></div>
    ${['faq', 'script', 'train'].map(x => `<div id="vocAIBox_${x}" class="aiBox" hidden></div>`).join('')}
    <div class="g3" style="margin-top:12px">${fld('voc.out.faq', L('FAQ案', 'FAQ draft'), {t: 'area', rows: 6})}${fld('voc.out.script', L('トークスクリプトの直す点', 'Talk-script fixes'), {t: 'area', rows: 6})}${fld('voc.out.train', L('研修のテーマ', 'Training topics'), {t: 'area', rows: 6})}</div>
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn ghost" data-go="scripts">${L('トークスクリプトを開く', 'Open Talk scripts')}</button><button class="btn ghost" data-go="training">${L('トレーニングを開く', 'Open Training')}</button></div></div>
  <div class="card" id="vocC4"><div class="hdr"><h3 style="margin:0">4. ${L('QBRと効果測定', 'QBR and impact')}</h3><span class="sp"></span>${v.applied.imp ? `<span class="pill ok">${L('送信済み ', 'Sent ')}${esc(v.applied.imp)}</span>` : ''}</div>
    <p class="note">${L('QBRのレポートには「顧客の声（VOC）」の章が自動で入ります。効果測定には、防げた問い合わせとケースの件数を週ごとに送ります。打ち手を入れた週を選ぶと、件数が本当に減ったかを2σルールで判定します。', 'The QBR report gets a “Voice of the customer” section automatically. Impact receives weekly counts of preventable contacts and cases; pick the week the change went live to test it with the 2σ rule.')}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" id="vocImp"${v.W.length >= 3 ? '' : ' disabled'}>${L('効果測定に週次の件数を送る', 'Send weekly counts to Impact')}</button><button class="btn ghost" data-go="report">${L('レポートを開く', 'Open Report')}</button></div></div>`;
}
const VOC_AI = {
  faq: ['VOC分析の「よくある件名」と「代表的な声」をもとに、お客さま向けのFAQ案を、防げた問い合わせ・セルフで済む問い合わせの多い用件から順に10個作ってください。形式は「Q：」「A：」。Aは3文以内で、手続きの手順や目安の日数を入れる。データにない社内ルールや数字は作らず【要確認】と書く。', 'Draft 10 customer FAQ entries (Q/A) from the VOC frequent subjects and comments, starting with reasons that are most preventable or self-serviceable. Mark unknown company rules as [to confirm].'],
  script: ['VOC分析の不満の種類と代表的な声をもとに、トークスクリプトで直すべき点を、用件ごとに箇条書きで書いてください。各項目に「今の問題」「直し方（言い回しの例を1つ）」「防げる問い合わせ」を入れる。', 'From the VOC pain points and comments, list talk-script fixes per reason: the problem, the fix (one phrasing example), and the contacts it prevents.'],
  train: ['VOC分析の結果から、オペレーター研修で取り上げるテーマを優先順に5つ書いてください。各テーマに、ねらい（どの不満・用件を減らすか）、練習の方法（ロールプレイの場面）、確かめ方（QAの観点）を入れる。', 'From the VOC results, list 5 training topics in priority order, each with its goal (which pain point or reason), practice (role-play scene) and check (QA criterion).']
};
reg({
  id: 'voc', ja: 'VOC分析', en: 'VOC analysis',
  view() {
    if (VOC.case && VOC.case !== C.id) VOC = {case: null, raw: null, map: {}, recs: null, busy: null, prog: ''};
    return `<div class="hdr"><h2>${L('VOC分析（顧客の声）', 'VOC analysis (voice of the customer)')}</h2></div>${discl('voc')}
    <p class="lead">${L('SalesforceのケースをCSVで書き出して入れると、件名と説明から「用件」「不満の種類」「防げた問い合わせか」を分類します。結果は呼量削減・ROI、タスク、FAQ・スクリプト・研修、QBR、効果測定に渡せます。', 'Export Salesforce cases as CSV. Subject and description are classified into reason, pain point and whether the contact was preventable. The results feed Deflection & ROI, Tasks, FAQ/script/training, the QBR and Impact.')}</p>
    <div class="card"><div id="vocDrop" class="vocDrop"><p style="margin:0 0 10px"><b>${L('ケースのCSVファイルをここにドラッグ', 'Drag a case CSV file here')}</b>${L('、または', ', or')}</p>
      <label class="btn pri" style="display:inline-flex;align-items:center;cursor:pointer">${L('ファイルを選ぶ', 'Choose file')}<input type="file" id="vocFile" accept=".csv,.txt,.tsv,text/csv" hidden></label>
      <button class="btn" id="vocSmp">${L('サンプル（ダミー）で試す', 'Try a dummy sample')}</button></div>
      <details style="margin-top:10px"><summary>${L('Salesforce側の準備（書き出し方）', 'Preparing the export in Salesforce')}</summary><ol class="note" style="margin:8px 0 0;padding-left:20px"><li>${L('レポートの種類「ケース」で、件名・説明・ケースの理由（種別）・作成日時・状況・発生源を列に入れます（満足度や再オープンの列があれば追加）。', 'Create a “Cases” report with Subject, Description, Case Reason (Type), Date/Time Opened, Status and Origin (add satisfaction or reopen columns if you have them).')}</li><li>${L('取引先名・取引先責任者・メール・電話などの列は、できるだけ外してください（入っていても読みません）。', 'Leave out account, contact, email and phone columns where you can (they are not read even if present).')}</li><li>${L('「エクスポート」→「詳細」→形式は CSV、文字コードは UTF-8 で書き出します。期間は8週以上がおすすめです。', 'Export → Details → CSV, UTF-8. Eight weeks or more works best.')}</li></ol></details></div>
    ${VOC.raw ? vocMapCard() : ''}
    <div id="vocRes">${C.voc ? vocResult(C.voc) : `<p class="note">${L('まだ取り込んでいません。', 'Nothing imported yet.')}</p>`}</div>`;
  },
  after() {
    const drop = $('vocDrop'), fileIn = $('vocFile');
    const take = async f => { if (!f) return; if (f.size > 60 * 1024 * 1024) { toast(L('60MBまでのファイルにしてください', 'Use a file under 60 MB')); return; } try { vocLoad(await f.arrayBuffer(), f.name); } catch (e) { toast(L('読み込めませんでした', 'Could not read the file')); } };
    fileIn.onchange = () => { take(fileIn.files[0]); fileIn.value = ''; };
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('on'); };
    drop.ondragleave = () => drop.classList.remove('on');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('on'); take(e.dataTransfer.files[0]); };
    $('vocSmp').onclick = () => { vocLoad(new TextEncoder().encode(vocSample()).buffer, L('サンプル_ケース.csv', 'sample_cases.csv')); vocRun(); };
    document.querySelectorAll('[data-vocrole]').forEach(s => s.onchange = () => { const i = +s.dataset.vocrole, k = s.value; Object.keys(VOC.map).forEach(x => { if (VOC.map[x] === i || x === k) delete VOC.map[x]; }); if (k) VOC.map[k] = i; VOC.recs = null; render(); });
    if ($('vocRun')) $('vocRun').onclick = vocRun;
    if ($('vocAI')) $('vocAI').onclick = vocAI;
    if ($('vocStop')) $('vocStop').onclick = () => VOC.busy?.abort();
    const v = C.voc; if (!v) return;
    if ($('vocSvg')) lineChart('vocSvg', v.W.map(w => w.w.slice(5)), [{name: L('全体', 'All'), color: '#3fa9f5', pts: v.W.map(w => w.n)}, {name: L(VOC_CLS.prevent[0], VOC_CLS.prevent[1]), color: '#ff6b6b', pts: v.W.map(w => w.p)}], {yfmt: x => fx(x, 0), min: 0});
    $('vocApply').onclick = () => vocApply({sh: $('vocOsh').checked, fd: $('vocOfd').checked, lv: $('vocOlv').checked, vol: !!$('vocOvol')?.checked});
    $('vocTasks').onclick = () => vocMakeTasks([...document.querySelectorAll('[data-vck]')].filter(c => c.checked && !c.disabled).map(c => c.dataset.vck));
    $('vocImp').onclick = vocToImpact;
    document.querySelectorAll('[data-vocai]').forEach(b => b.onclick = () => { const x = b.dataset.vocai; aiInline('vocAIBox_' + x, L(VOC_AI[x][0], VOC_AI[x][1]), {extra: vocCtx(), insert: {ja: '保存（下の欄に入れる）', en: 'Save to the field below', path: 'voc.out.' + x}}); });
  },
  ai: () => [{ja: 'VOCから見える改善の優先順位', en: 'Priorities from the VOC', p: 'VOC分析の結果（コンテキスト）から、業務効率を上げる打ち手を優先順に5つ書いてください。各項目に、対象の用件、防げる件数の目安（データから計算できる範囲）、打ち手、担当部署、確かめる指標を入れる。'}]
});

/* ---------- dummy sample (fictional insurance contact center; names, numbers and addresses are made up) ---------- */
/* industry samples (fictional): reason names match the templates' rows */
const VOC_SMP = {
  tsob: {idw: '顧客ID', id: r => 'C' + (100000 + Math.floor(r() * 899999)), origin: ['電話', '電話', '電話', 'Web'],
    skip: (ri, day, r) => ri === 2 && day >= 35 && r() < .5, /* same-day do-not-call from week 6: fewer stop requests */
    R: [
      ['アポ獲得（宿泊体験＋説明会）', 30, [['宿泊体験の日程を変更したい', '宿泊体験の日程を変更したい。来月の土日で空きはあるか。'], ['説明会の所要時間を知りたい', '説明会は何時間かかるのか。子どもを連れて行ってもよいか。'], ['参加条件を確認したい', '夫婦で参加しないといけないのか。年齢の条件はあるか。'], ['会場への行き方', '説明会の会場への行き方と駐車場の有無を知りたい。']]],
      ['折り返し・問い合わせの受電', 18, [['着信があったので折り返し', '知らない番号から着信があったので折り返した。何の電話か。'], ['資料を見て詳しく聞きたい', '資料が届いたので、詳しく聞きたい。'], ['会員権の仕組みを知りたい', 'ポイント制の仕組みと年会費を知りたい。']]],
      ['架電停止の依頼・苦情', 16, [['もう電話しないでほしい', '何度も電話がかかってくる。もう電話しないでほしい。'], ['販売の説明会だと言われなかった', '宿泊の案内だと思ったら販売の説明会だった。最初に言ってほしかった。'], ['番号をどこで知ったのか', 'どこで私の番号を知ったのか。名簿の入手元を教えてほしい。'], ['強引な勧誘', '断ったのにしつこく勧められた。担当者の態度が強引だった。'], ['クーリング・オフの方法', '説明会で契約したが、苦情を言いたい。クーリング・オフの方法を知りたい。']]],
      ['検討中・かけ直しの約束', 12, [['家族と相談したい', '家族と相談してから決めたい。来週また電話してほしい。'], ['今は忙しい', '今は忙しいので、夜にかけ直してほしい。']]],
      ['断られた（関心なし・時間がない）', 10, [['興味がない', 'タイムシェアには興味がない。'], ['旅行に行かなくなった', '最近は旅行に行かないので必要ない。']]]]},
  temu: {idw: '注文番号', id: r => 'PO-211-' + String(Math.floor(r() * 1e13)).padStart(13, '0'), origin: ['電話', 'メール', 'メール', 'Web'],
    skip: (ri, day, r) => ri === 0 && day >= 35 && r() < .45, /* proactive delivery notices from week 6 */
    R: [
      ['配送状況・遅れ（追跡）', 26, [['荷物がいつ届くか知りたい', '注文した荷物がいつ届くか知りたい。追跡番号の見方が分からない。'], ['お届け予定日を過ぎた', 'お届け予定日を過ぎたのにまだ届かない。どうなっているのか。'], ['追跡が更新されない', '追跡情報が1週間更新されていない。']]],
      ['未着・配達済みなのに届かない', 9, [['配達済みなのに届いていない', '配達済みになっているが届いていない。置き配の場所にもない。'], ['荷物が見つからない', '配達完了の通知が来たが、荷物が見つからない。']]],
      ['返品・返金（手続き・返金の時期）', 20, [['返品の方法を知りたい', 'サイズが合わないので返品したい。手順を教えてほしい。'], ['返金がまだされない', '返品して2週間たつが返金されない。いつ返金されるのか。'], ['2回目の返品の送料', '同じ注文で2回目の返品は送料がかかるのか知りたい。']]],
      ['商品の不足・違う商品・破損・品質', 12, [['違う商品が届いた', '注文と違う商品が届いた。正しい商品を送ってほしい。'], ['部品が足りない', 'セットの部品が足りない。'], ['届いた商品が壊れていた', '届いた商品が破損していた。写真はある。']]],
      ['注文のキャンセル・変更', 8, [['注文をキャンセルしたい', '間違えて注文したのでキャンセルしたい。'], ['お届け先を変更したい', '注文後にお届け先の住所を変更したい。']]],
      ['支払い・不明な請求・Temuクレジット・クーポン', 10, [['身に覚えのない請求', 'カードの明細に身に覚えのない請求がある。'], ['クーポンが使えない', 'クーポンが適用されない。'], ['クレジット残高を知りたい', 'Temuクレジットの残高と使い方を知りたい。']]],
      ['差額返金・遅配補償', 5, [['購入後に値下がりした', '購入後に値下がりした。差額返金はできるか。'], ['遅配補償を受けたい', '配送が遅れたので遅配補償を受けたい。']]],
      ['アカウント・ログイン・個人情報', 5, [['ログインできない', 'パスワードを忘れてログインできない。'], ['アカウントを削除したい', 'アカウントを削除したい。登録情報はどうなるのか。']]],
      ['不審なメール・SMS・電話の確認', 2, [['不審なSMSが届いた', 'Temuを名乗るSMSが届いた。本物か確認したい。'], ['似たサイトでカードを入れた', 'Temuに似たサイトでカード番号を入れてしまった。詐欺ではないか。']]],
      ['苦情', 3, [['電話がつながらない', '何度かけても電話がつながらない。待ち時間が長すぎる。'], ['案内が前回と違う', '前回の電話で言われた返品の条件と違う。']]]]}
};
function vocSample() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const R = [
    ['給付金・保険金の請求', 24, [['入院給付金の請求方法', '入院したので給付金の請求方法を知りたい。必要書類を教えてほしい。'], ['手術給付金の必要書類', '手術を受けた。診断書の書式はどれを使えばよいか。'], ['給付金がまだ振り込まれない', '2週間前に書類を送ったが、まだ入金されない。いつ頃になるのか。'], ['請求書類が多くて面倒', '書類が多くて手続きが大変。もっと簡単にならないか。']]],
    ['契約内容の確認', 15, [['保障内容を知りたい', '今の契約で通院が対象になるか確認したい。'], ['特約の内容が分かりにくい', '特約の説明が分かりにくい。どこに書いてあるのか。'], ['証券の見方', '保険証券の見方が分からない。']]],
    ['住所・名義などの変更', 14, [['住所変更したい', '引っ越したので住所変更の方法を教えてほしい。'], ['サイトで住所変更ができない', 'Webサイトで住所変更しようとするとエラーが出る。'], ['名義変更の手続き', '改姓したので名義変更したい。']]],
    ['保険料の支払い', 9, [['引き落とし日を確認したい', '保険料の引き落とし日を知りたい。'], ['二重に引き落とされた', '今月、保険料が二重引き落としになっている。返金してほしい。'], ['支払方法の変更', '口座振替からクレジットカードに変えたい。']]],
    ['解約・減額', 7, [['解約したい', '解約の手続きをしたい。返戻金はいくらか。'], ['減額の相談', '保険料を下げたいので減額を相談したい。']]],
    ['書類の再送・届かない（状況確認を含む）', 19, [['書類がまだ届かない', '請求書類を頼んだが、まだ届かない。どうなっているのか。'], ['書類の再送依頼', '書類をなくしたので再送してほしい。'], ['何度も電話しているが届かない', '何度も電話しているのに書類が届かない。前回も同じことを言われた。'], ['いつ届くのか', '送付した書類はいつ届くのか知りたい。']]],
    ['見直しの相談', 5, [['保険の見直し相談', '子どもが生まれたので保険を見直したい。']]],
    ['苦情', 7, [['担当者の態度が失礼', '前回の担当者の態度が失礼だった。'], ['電話がつながらない', '何回かけても電話がつながらない。待ち時間が長すぎる。'], ['前回と言われたことが違う', '前回の電話で言われたことと説明が違う。誤案内ではないか。']]]
  ];
  const IND = VOC_SMP[C?.industry], RR = IND ? IND.R : R, skip = IND ? IND.skip : (ri, day) => ri === 5 && day >= 35 && rnd() < .7;
  const names = ['山田花子', '佐藤一郎', '鈴木美咲', 'タナカ', '高橋健'], wts = RR.map(r => r[1]), tot = wts.reduce((a, b) => a + b, 0);
  const head = ['ケース番号', '作成日時', '取引先名', '取引先責任者: メール', '件名', '説明', 'ケースの理由', '状況', '発生源', '満足度', '再オープン'];
  const out = [head], start = new Date(); start.setHours(9, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - 56);
  for (let i = 0; i < 420; i++) {
    let x = rnd() * tot, ri = 0; while (x > wts[ri]) { x -= wts[ri]; ri++; }
    const day = Math.floor(rnd() * 56), r = RR[ri];
    if (skip(ri, day, rnd)) continue; /* e.g. proactive notices started in week 6: fewer "not arrived" cases */
    const [subj, body] = pick(r[2]), d = new Date(start.getTime() + day * 864e5 + Math.floor(rnd() * 9 * 36e5)), nm = pick(names);
    const pii = pick([`${nm}様より。`, IND ? `${nm}さんから。${IND.idw}${IND.id(rnd)}。` : `契約者の${nm}さんから。証券番号${1000000000 + Math.floor(rnd() * 8e9)}。`, `折り返し先 090-${1000 + Math.floor(rnd() * 8999)}-${1000 + Math.floor(rnd() * 8999)}。`, `メール ${['taro', 'hanako', 'k.sato'][i % 3]}@example.com に返信希望。`, `住所は東京都千代田区丸の内1丁目。`, '']);
    const bad = /届か|まだ|何度|失礼|つながら|違う|二重|エラー|面倒|分かりにく|しつこ|強引|壊れ|破損|身に覚え|言ってほしかった/.test(subj + body);
    const cs = rnd() < .45 ? String(Math.max(1, Math.min(5, Math.round((bad ? 2.2 : 4) + (rnd() - .5) * 2)))) : '';
    out.push([String(10000 + i), `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, '（ダミー）株式会社サンプル', 'dummy@example.com', subj, pii + body, rnd() < .7 ? r[0] : '', pick(['クローズ', 'クローズ', 'クローズ', '対応中']), pick(IND ? IND.origin : ['電話', '電話', 'Web', 'メール']), cs, bad && rnd() < .3 ? '1' : '0']);
  }
  return sfCsv(out);
}
