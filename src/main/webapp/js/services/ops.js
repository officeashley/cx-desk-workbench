'use strict';
/* Terms & disclaimers, and maintenance (version, self-check, error log, bug report, restore points, support desk) */
const APP_VER = '2.3.1', DATA_VER = 3, TERMS_VER = '1.2';
const CHANGELOG = [
  ['2.3.1', '2026-12-25', 'VOC分析で、アウトバウンド（タイムシェア）の問い合わせ・苦情を分類できる言葉を追加（クーリング・オフ、勧誘の目的や名簿への苦情、番号違い、折り返し・会員権の問い合わせ、かけ直しの希望、資料請求の取り消し）。ほかの業種の分類は変わらない。アウトバウンドの案件にケースのファイルを取り込んだとき、件数で「月間の架電数」を上書きしないように。', 'VOC analysis classifies outbound (timeshare) inquiries and complaints: cooling-off, complaints about the purpose of the call or the list source, wrong numbers, callbacks and membership questions, call-back requests and cancelled brochure requests. Other industries classify as before. Importing a case file into an outbound case no longer overwrites the monthly dials.'],
  ['2.3.0', '2026-12-25', '反映できていなかった項目を直した：診断ワークベンチにアウトバウンドのビジネスケース（架電のファネルから粗利・NPV・回収・感度）、呼量削減の根拠を架電の言葉に、TEMUの当日運用にメールの未返信・期限切れ・返せるペース、委託比較にメールの件数・単価・SLA、Salesforceのケースからメールの24時間以内の返信率と期限切れの件数、人材の修了グリッドと30・60・90日の型を業種別に、英語表示で理由・リスト名を英語に、トレーニングの受講者を案件ごとに、案件の業種が変わったときにWFM・課題ナビ・トークスクリプトが業種の設定を提案・切り替え。12万行を超えるSalesforceの書き出しで取り込みが止まる問題も修正。', 'Gaps closed: outbound business case in the Workbench (gross profit, NPV, payback and sensitivity from the dialing funnel); outbound wording in the ROI basis; email backlog, overdue and reply pace in Temu intraday; email volume, price and SLA in outsourcing; email replies within 24 h and overdue backlog from Salesforce cases; industry training grids and 30/60/90 plans; English reason and list names; trainer learners per case; WFM, Navigator and Talk scripts offer or switch to the industry setup when a case changes industry. Also fixed imports of Salesforce exports over ~120k rows hanging.'],
  ['2.2.2', '2026-12-25', 'どの画面にも、ページの見出しの横に選んでいる案件の名前・業種・デモの表示を出すようにした（案件を切り替えるとすぐ変わる）。プレイブック・利用規約・保守は「全案件に共通」と表示。', 'Every page title now shows the selected case’s name, industry and a demo tag, updating as soon as you switch cases; Playbook, Terms and Support say they are shared by all cases.'],
  ['2.2.1', '2026-12-25', 'デモ案件を2つ追加：「Yホテルズ バケーションクラブ（架空）」（アウトバウンド・タイムシェア）と「T社 越境ECマーケットプレイス（架空）」（TEMUタイプ・電話とメール）。KPI、架電のファネル、当日運用、人材、委託比較、効果測定、レポート、タスクまで入り、VOCとSalesforceのサンプルも業種に合わせた。新規案件の「デモ案件を追加」は選んだ業種のデモを作る。課題ナビ・WFM・診断ワークベンチも、デモでは業種に合わせたダミーデータを入れる。', 'Two demo cases added: Y Hotels Vacation Club (outbound timeshare) and T Cross-border Marketplace (Temu-type, phone and email), both fictional, filled across KPIs, the dialing funnel, intraday, people, outsourcing, impact, report and tasks; VOC and Salesforce samples follow the industry. “Add demo case” now creates the demo for the selected industry. The Navigator, WFM and Workbench fill industry-specific dummy data for these demos.'],
  ['2.2.0', '2026-12-25', '業種に「アウトバウンド：富裕層向けタイムシェア（宿泊体験＋説明会のアポ）」と「越境EC：TEMUのカスタマーサービス（電話・メール）」を追加。アウトバウンドは架電数・接続率・本人接続率・アポ率・来場率・成約率・1アポあたりの費用などのKPI、架電の効率化と売上の試算（ファネル）、リアルタイム管理のペースと必要架電数、委託の成果報酬、Salesforceの発信データの取り込みに対応。TEMUはメールの期限内返信率と期限切れの件数を追加。業種を変えたときに理由・目標・営業時間を置き換えるか選べるように。診断ワークベンチ・課題ナビ・WFM・トレーニング・トークスクリプトも業種に合わせた（WFMはメールのキューと、スイートのアウトバウンド計画から人数を出すカード）。数値の初期値は目安。', 'New industries: outbound luxury timeshare (appointments for a resort stay + presentation) and cross-border e-commerce Temu customer service (phone & email). Outbound adds dial, connect, right-party, appointment, show, close and cost-per-appointment KPIs, a dialing funnel with revenue estimate, real-time pace and dials needed, pay-per-appointment outsourcing and Salesforce outbound import. Temu adds email replies within SLA and overdue backlog. Changing industry now asks whether to replace reasons, targets and hours. The Workbench, Navigator, WFM, Training and Talk scripts follow the industry (WFM gains an email queue and a card that sizes staff from the suite outbound plan). Starting values are guides.'],
  ['2.1.3', '2026-12-24', '無料のAI（Groq）で、レポートなどの下書きが「混み合っています」「受け取れませんでした」になる問題を修正。AIへの依頼は1件ずつ順番に送り、1分あたりの上限に当たったら待って自動で続ける。1回で送れる量を超えるときは、データを要約して送る。エラーの理由（1分の上限・1日の上限・量の上限）を画面に出す。', 'Fixed “busy” / “no response” errors on the free AI tier (Groq) for report drafts and other AI boxes: AI requests now go one at a time, wait and continue automatically on the per-minute limit, and summarize the data when one request would be too large. The reason (per-minute, per-day or size limit) is shown.'],
  ['2.1.2', '2026-12-24', 'VOCの結果をトレーニングとトークスクリプトに渡すように（VOCの不満をもとにしたロールプレイのシナリオ、研修のテーマ、トークスクリプトの「顧客の声（VOC）」タブ、用件からAIでスクリプト作成、VOCに照らした点検）。Salesforceの取り込みで「顧客満足度」の列を満足度として読めるように。VOCの分類で、伏せ字の記号（［住所］など）を手がかりにしないよう修正。', 'VOC results now reach Training and Talk scripts (role-play scenarios from VOC pain points, training topics, a “VOC” tab in Talk scripts, AI scripts per contact reason, a VOC-based check). The Salesforce import reads a “顧客満足度” column as satisfaction. VOC classification no longer treats mask tokens such as ［住所］ as keywords.'],
  ['2.1.1', '2026-12-24', 'VOC分析を改善：通販の分類（商品・出荷の誤り、キャンセル・再配達などのセルフ判定、返金の遅れ）、列の自動割り当てで「ケースの理由」「作成日時」を優先、メールの名乗りを伏せ字に、業種が合わないときの注意、月間の件数が空ならVOCから補う、効果測定へ送るときは普段と大きく違う週を比較から外す。', 'VOC analysis: better e-commerce classification (fulfilment errors, self-service for cancellations and redelivery, refund delays), column mapping prefers Case Reason and Date Opened, self-introductions in e-mails are masked, a warning when the industry does not fit, monthly volume filled from VOC when empty, and unusual weeks left out of the impact baseline.'],
  ['2.1.0', '2026-12-24', 'VOC分析を追加。Salesforceのケースの件名・説明を伏せ字にしてから、用件・不満の種類・防げた問い合わせかを分類し、呼量削減・ROI、タスク、FAQ・スクリプト・研修、QBR、効果測定につなぐ。AIの分類は無料枠の上限に当たると待って続ける。利用規約の第6条（データの取り扱い）を更新。', 'Added VOC analysis: Salesforce case subjects and descriptions are masked, then classified by reason, pain point and preventability, feeding Deflection & ROI, Tasks, FAQ/script/training, the QBR and Impact. AI classification waits and continues on free-tier rate limits. Terms §6 (data) updated.'],
  ['2.0.2', '2026-12-24', 'AIのアクセスコードを、AIパネルの中でそのまま入力できるようにした（違うときはその場で知らせる）。', 'The AI access code can be entered right in the AI panel (with a clear message when it is wrong).'],
  ['2.0.1', '2026-12-24', 'AIの接続先にGroq（無料枠）を選べるようにした。長いロールプレイ、無料枠の上限、AIの返答の読み取りに対応。ツール内の案内文をVercel版に合わせた。', 'AI can use Groq (free tier). Handles long role-plays, free-tier limits and AI JSON replies; tool notes updated for the Vercel build.'],
  ['2.0.0', '2026-12-24', 'GitHub／Vercel版。claude.aiの外で動くように、AIはVercelの関数経由、クラウド保存はSupabase（任意）、5つのツールは同じサイトのページに。検索ボックスを追加', 'GitHub / Vercel edition: AI via a Vercel Function, optional Supabase cloud save, the five tools served on the same site; search box'],
  ['1.9.0', '2026-12-24', '生成AIの効果・費用と自社運営のコスト（人件費、SV、設備）を相場で設定。呼量削減・AI自動化に「ROIの計算と根拠」を追加', 'Market values for GenAI and in-house costs; “How the ROI is calculated” card'],
  ['1.8.0', '2026-12-24', '利用規約・免責の画面と初回の同意、試算・労務チェック・AI・レポートへの免責表示。保守・サポートの画面（自己診断、エラーの記録、不具合報告、復元ポイント）', 'Terms & disclaimers with first-run consent; maintenance page (self-check, error log, bug report, restore points)'],
  ['1.7.0', '2026-12-24', 'インタビューの回答を反映：改善実績3件、判定基準、30・60・90日、効いた打ち手と落とし穴、研修の知見', 'Interview answers applied: 3 cases, thresholds, 30/60/90, plays & pitfalls, training know-how'],
  ['1.6.0', '2026-12-23', 'タスク・スケジュール（ガント）・RACIを追加', 'Tasks, Gantt schedule and RACI'],
  ['1.5.0', '2026-12-22', 'Salesforceのレポート（CSV）の取り込み。委託単価を市場相場に、打ち手の効果を経験値に', 'Salesforce CSV import; market BPO rates; experience-based lever effects'],
  ['1.4.0', '2026-12', 'トークスクリプトのツールを連携。診断ワークベンチを8領域に', 'Talk-script tool linked; workbench rebuilt into 8 areas'],
  ['1.0.0', '2026-12', '初版：案件ハブ、5つのツールの連携、ROI、委託比較、当日運用、人材・労務、効果測定、QBR、プレイブック、AI', 'First release']
];
const LEGAL_DEFAULT = {provider: 'Alex CX Advisory', contact: '', hours: '平日 10:00〜18:00（土日祝・年末年始を除く）', s1: '受付から4営業時間以内に初回の連絡', s2: '1営業日以内に初回の連絡', s3: '3営業日以内に初回の連絡', eff: '2026-12-24'};
const legalCfg = () => Object.assign({}, LEGAL_DEFAULT, ST?.pb?.legal || {});
const LS_ERR = 'cxs.err', LS_SNAP = 'cxs.snap', LS_ACC = 'cxs.accept';

/* ---------- disclaimers used across screens ---------- */
const DISCL = {
  calc: ['この数値は、入力値と一般的な前提にもとづく試算です。結果を保証するものではありません。', 'These figures are estimates from your inputs and general assumptions; results are not guaranteed.', 3],
  labor: ['このチェックは、労働基準法などの一般的な基準にもとづく参考情報で、法律上の助言ではありません。36協定、変形労働時間制の定め、就業規則で判断は変わります。個別の判断は社会保険労務士・弁護士に確認してください。', 'This check is general reference information, not legal advice. Your labor agreement, flexible-hours rules and work rules change the answer; confirm with a licensed labor and social security attorney or a lawyer.', 4],
  ai: ['AIの回答は下書きです。誤りを含むことがあるので、確認してから使ってください。', 'AI answers are drafts and can be wrong; check before you use them.', 5],
  voc: ['件名・説明の個人情報は自動で伏せ字にしますが、完全ではありません。個人情報が多い列は書き出す前に外してください。保存するのは集計と、伏せ字にした短い例文だけです。', 'Personal data in subjects and descriptions is masked automatically, but not perfectly. Remove columns heavy with personal data before exporting. Only aggregates and short masked excerpts are saved.', 6],
  stat: ['「効果あり」の判定は統計的な目安です。季節性や他の施策の影響を受けることがあります。', 'The “effective” verdict is a statistical guide; seasonality and other changes can affect it.', 3]
};
const discl = k => { const d = DISCL[k]; return `<p class="note discl">${esc(L(d[0], d[1]))} <a href="#legal">${L('利用規約 第' + d[2] + '条', 'Terms §' + d[2])}</a></p>`; };
const disclText = k => L(DISCL[k][0], DISCL[k][1]);

/* ---------- terms ---------- */
function termsArticles() {
  const g = legalCfg(), P = esc(g.provider);
  return LANG === 'en' ? [
    ['Scope', `These terms apply to the use of “CX Advisory Suite” (the Tool) provided by ${P} (the Provider). Anyone who uses the Tool (the User) agrees to these terms. A separate contract between the Provider and the User takes precedence.`],
    ['What the Tool does', 'The Tool supports contact-center diagnosis, improvement planning, staffing and cost estimates, impact measurement and reporting. The Provider may add or change features without notice.'],
    ['Estimates and verdicts', 'ROI, required headcount, outsourcing cost, impact verdicts and similar figures are estimates based on inputs and general assumptions. They do not guarantee results. Business and contract decisions are the User’s responsibility.'],
    ['Legal information', 'Labor checks on shifts and any other legal information are general reference information, not legal advice. Confirm individual cases with a licensed labor and social security attorney (sharoushi) or a lawyer.'],
    ['AI output', 'Answers from the AI copilot are drafts and may contain errors. The User checks them before use.'],
    ['Data', '1. Do not enter personal data (names, phone numbers, addresses) or call content. The Salesforce import does not read personal-data columns, replaces agents with pseudonymous IDs and saves aggregates only. VOC analysis masks personal data in case subjects and descriptions before classifying them and saves only aggregates and short masked excerpts. Masking is not perfect, so remove columns heavy with personal data before importing.<br>2. Data is stored on the User’s device and, only when the User signs in, in the User’s private cloud storage (Supabase). When AI features are used, aggregates and inputs are sent to the AI through the Provider’s server.<br>3. Delete cases when an engagement ends. Data the Provider receives is handled under the Provider’s rules for not handling personal data.'],
    ['Confidentiality', 'Neither party discloses the other’s confidential information learned through the Tool to third parties without consent.'],
    ['Intellectual property', 'Rights in the Tool, playbook, thresholds and templates belong to the Provider. Rights in data entered by the User belong to the User.'],
    ['Prohibited acts', 'Breaking laws, infringing others’ rights, copying, redistributing or reselling the Tool, unauthorized access, and interfering with its operation.'],
    ['Support and maintenance', 'Support contact, hours and response targets are shown on the Maintenance & support page. The Provider works to fix defects but does not guarantee that all defects will be fixed or that the Tool is always available.'],
    ['Limitation of liability', 'Except for willful misconduct or gross negligence, the Provider is not liable for damages arising from use of, or inability to use, the Tool. Where the Provider is liable, liability is capped at the fees the User paid the Provider for the Tool in the month the damage occurred.'],
    ['Suspension and changes', 'The Provider may suspend, change or end the Tool because of changes or outages of the underlying services (Vercel, Supabase, Vercel AI Gateway), maintenance or other unavoidable reasons. The User backs up data (JSON) regularly.'],
    ['Changes to these terms', 'The Provider may change these terms. Users are asked to agree again the first time they open the Tool after a change.'],
    ['Governing law and venue', 'Japanese law governs. The Tokyo District Court has exclusive jurisdiction in the first instance.']
  ] : [
    ['適用', `本規約は、${P}（以下「提供者」）が提供する「CX Advisory Suite」（以下「本ツール」）の利用に適用します。本ツールを利用する方（以下「利用者」）は、本規約に同意したものとみなします。提供者と利用者の間に個別の契約がある場合は、その契約を優先します。`],
    ['本ツールの内容', '本ツールは、コンタクトセンターの診断、改善の計画、要員と費用の試算、効果測定、報告書の作成を支援します。提供者は、事前の通知なく機能を追加・変更することがあります。'],
    ['試算・判定の性質', 'ROI、必要人数、委託費用、効果の判定などの数値は、入力値と一般的な前提にもとづく試算であり、結果の実現を保証するものではありません。経営や契約の判断は、利用者の責任で行ってください。'],
    ['法令に関する表示', 'シフトの労務チェックなど、法令に関わる表示は一般的な基準にもとづく参考情報で、法律上の助言ではありません。個別の判断は、社会保険労務士・弁護士などの専門家に確認してください。'],
    ['AIの出力', 'AIコパイロットの回答は下書きで、誤りを含むことがあります。利用者が内容を確認してから使ってください。'],
    ['データの取り扱い', '1. 氏名・電話番号・住所などの個人情報や、お客さまの通話内容を入力しないでください。Salesforceの取り込みは、個人情報の列を読まず、担当者を仮のIDに置き換え、集計値だけを保存します。VOC分析は、ケースの件名・説明の個人情報を自動で伏せ字にしてから分類に使い、集計と伏せ字にした短い例文だけを保存します。伏せ字は完全ではないため、個人情報が多い列は取り込む前に外してください。<br>2. 入力したデータは利用者の端末に保存し、利用者がログインした場合に限り、クラウド（Supabase）の利用者専用の保存領域にも保存します。AI機能を使うと、集計値と入力値が提供者のサーバーを通じてAIに送られます。<br>3. 案件が終わったら、利用者が案件を削除してください。提供者が受け取るデータは、提供者の「個人情報を扱わない運用ルール」に従って扱います。'],
    ['秘密保持', '提供者と利用者は、本ツールの利用を通じて知った相手の秘密情報を、相手の同意なく第三者に開示しません。'],
    ['知的財産', '本ツール、プレイブック、判定基準、テンプレートの権利は提供者に帰属します。利用者が入力したデータの権利は利用者に帰属します。'],
    ['禁止事項', '法令に違反する行為、他人の権利を侵害する行為、本ツールの複製・再配布・転売、不正なアクセス、本ツールの運営を妨げる行為を禁止します。'],
    ['サポートと保守', '受付窓口、対応時間、対応の目標は「保守・サポート」画面に示すとおりです。提供者は不具合の修正に努めますが、すべての不具合の修正や常時の稼働を保証するものではありません。'],
    ['免責と責任の上限', '提供者は、本ツールの利用または利用できないことにより生じた損害について、提供者の故意または重大な過失による場合を除き、責任を負いません。提供者が責任を負う場合も、その額は、損害が発生した月に利用者が提供者に支払った本ツールの料金を上限とします。'],
    ['提供の停止・変更・終了', '基盤となるサービス（Vercel、Supabase、Vercel AI Gateway）の停止や変更、保守、その他やむを得ない事由により、本ツールの提供を停止・変更・終了することがあります。データのバックアップ（JSON）は、利用者が定期的に行ってください。'],
    ['規約の変更', '提供者は本規約を変更できます。変更後に初めて本ツールを開いたときに、改めて同意をお願いします。'],
    ['準拠法と管轄', '本規約は日本法に従います。本ツールに関する紛争は、東京地方裁判所を第一審の専属的合意管轄裁判所とします。']
  ];
}
function termsHTML() {
  const g = legalCfg();
  return `<h3 style="margin-top:0">${L('CX Advisory Suite 利用規約', 'CX Advisory Suite Terms of Use')}</h3><p class="note">${L('第', 'Version ')}${TERMS_VER}${L('版 · 施行日 ', ' · effective ')}${esc(g.eff)} · ${L('提供者：', 'Provider: ')}${esc(g.provider)}</p>
    <ol class="terms">${termsArticles().map(([h, b]) => `<li><b>${esc(h)}</b><div>${b}</div></li>`).join('')}</ol>`;
}
const accepted = () => { try { const a = JSON.parse(localStorage.getItem(LS_ACC) || 'null'); if (a && a.ver === TERMS_VER) return a; } catch (e) {} const p = ST?.pb?.accept; return p && p.ver === TERMS_VER ? p : null; };
function acceptTerms() { const a = {ver: TERMS_VER, at: new Date().toISOString()}; try { localStorage.setItem(LS_ACC, JSON.stringify(a)); } catch (e) {} ST.pb.accept = a; savePB(); }
function termsGate() {
  if (accepted()) return;
  dlg(L('はじめに：利用規約と免責', 'Before you start: terms & disclaimers'), `<p>${L('CX Advisory Suiteを使う前に、次の点に同意してください。', 'Please agree to the following before using CX Advisory Suite.')}</p>
    <ul class="cl" style="margin:8px 0">${['calc', 'labor', 'ai'].map(k => `<li>${esc(disclText(k))}</li>`).join('')}<li>${L('個人情報（氏名・電話番号など）や通話内容は入力しないでください。', 'Do not enter personal data (names, phone numbers) or call content.')}</li></ul>
    <details style="margin-top:8px"><summary>${L('利用規約の全文を読む', 'Read the full terms')}</summary><div class="termsBox">${termsHTML()}</div></details>`,
    [{t: L('同意して始める', 'Agree and start'), cls: 'pri', fn: () => { acceptTerms(); toast(L('同意を記録しました', 'Consent recorded')); }}]);
}

/* ---------- error log ---------- */
function errLoad() { try { return JSON.parse(localStorage.getItem(LS_ERR) || '[]'); } catch (e) { return []; } }
function errLog(msg, src) {
  try { const a = errLoad(); a.unshift({t: new Date().toISOString(), v: typeof VIEW === 'string' ? VIEW : '', ver: APP_VER, m: String(msg || '').slice(0, 300), s: String(src || '').replace(/^.*\/(js\/[^/?#]+).*?(:\d+:\d+)?$/, '$1$2').slice(0, 120)}); localStorage.setItem(LS_ERR, JSON.stringify(a.slice(0, 50))); } catch (e) {}
}
window.addEventListener('error', e => errLog(e.message, (e.filename || '') + (e.lineno ? ':' + e.lineno + ':' + e.colno : '')));
window.addEventListener('unhandledrejection', e => errLog('promise: ' + (e.reason?.message || e.reason || ''), (e.reason?.stack || '').split('\n')[1] || ''));
function viewCrash(id, err) {
  errLog(`view ${id}: ${err?.message || err}`, (err?.stack || '').split('\n')[1] || '');
  return `<div class="card" style="border-color:#6a2b2b"><h3>${L('この画面を表示できませんでした', 'This screen could not be shown')}</h3>
    <p class="note">${L('エラーを記録しました。入力したデータは消えていません。ほかの画面はそのまま使えます。', 'The error was logged. Your data is safe and other screens still work.')}</p>
    <p class="note" style="font-family:ui-monospace,monospace">${esc(String(err?.message || err).slice(0, 200))}</p>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn pri" data-go="home">${L('案件ハブへ戻る', 'Back to case hub')}</button><button class="btn" data-go="support">${L('保守・サポートを開く', 'Open maintenance')}</button><button class="btn" onclick="bugReport()">${L('不具合報告を作る', 'Create bug report')}</button></div></div>`;
}

/* ---------- restore points ---------- */
function snapLoad() { try { return JSON.parse(localStorage.getItem(LS_SNAP) || '[]'); } catch (e) { return []; } }
function snapTake(reason) {
  try {
    const data = JSON.stringify({cases: ST.cases, pb: ST.pb, cur: ST.cur, lang: ST.lang}); let a = snapLoad();
    if (a[0] && a[0].h === data.length + ':' + ST.cases.length && reason === 'auto') return false;
    a.unshift({t: new Date().toISOString(), r: reason, n: ST.cases.length, kb: Math.round(data.length / 1024), ver: APP_VER, h: data.length + ':' + ST.cases.length, d: data}); a = a.slice(0, 7);
    while (a.length) { try { localStorage.setItem(LS_SNAP, JSON.stringify(a)); return true; } catch (e) { a.pop(); } }
  } catch (e) {}
  return false;
}
function snapAuto() { const a = snapLoad(); if (!a.length || Date.now() - Date.parse(a[0].t) > 864e5) snapTake('auto'); }
function snapRestore(i) {
  const s = snapLoad()[i]; if (!s) return;
  let o; try { o = JSON.parse(s.d); } catch (e) { return toast(L('この復元ポイントは壊れています', 'This restore point is damaged')); }
  snapTake('before-restore');
  ST.cases = (o.cases || []).map(normCase); ST.pb = fixPB(o.pb); ST.cur = o.cur; const now = Date.now();
  ST.cases.forEach(c => { c.updated = now; dbSaveCase(c); }); savePB(); lsSave();
  C = ST.cases.find(c => c.id === ST.cur) || ST.cases[0]; ST.cur = C.id; render();
  toast(L('復元しました（復元前の状態も復元ポイントに残しています）', 'Restored (the previous state is kept as a restore point)'));
}
const SNAP_R = {auto: ['自動（1日1回）', 'Automatic (daily)'], manual: ['手動', 'Manual'], 'before-restore': ['復元の直前', 'Before a restore'], 'before-import': ['読み込みの直前', 'Before an import']};

/* ---------- self-check ---------- */
async function selfCheck() {
  const R = [], add = (ja, en, lv, note = '') => R.push({ja, en, lv, note});
  try { localStorage.setItem('cxs.t', '1'); const ok = localStorage.getItem('cxs.t') === '1'; localStorage.removeItem('cxs.t'); add('この端末への保存', 'Saving on this device', ok ? 'ok' : 'bad'); } catch (e) { add('この端末への保存', 'Saving on this device', 'bad', L('ブラウザの設定で保存が止められています', 'Storage is blocked by the browser')); }
  let used = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^cxs/.test(k)) used += (localStorage.getItem(k) || '').length; } } catch (e) {}
  const kb = Math.round(used / 1024); add('保存容量の使用量', 'Storage used', kb > 4000 ? 'bad' : kb > 2500 ? 'warn' : 'ok', `${kb} KB / ${L('目安', 'about')} 5,000 KB`);
  add('クラウド保存', 'Cloud save', typeof DB !== 'undefined' && DB && UID ? 'ok' : 'warn', typeof DB !== 'undefined' && DB && UID ? '' : L('未設定か未ログイン（下の「クラウド保存とAI」）', 'Not set up or not signed in (see Cloud save & AI)'));
  const s = await getSample().catch(() => null); add('AI', 'AI', s ? 'ok' : 'warn', s ? '' : L('未設定か未ログイン（下の「クラウド保存とAI」）', 'Not set up or not signed in (see Cloud save & AI)'));
  let dl = null; try { dl = await window.claude?.use?.('downloads'); } catch (e) {} add('ファイルの保存（ダウンロード）', 'File downloads', dl ? 'ok' : 'warn', dl ? '' : L('未設定か未ログイン（下の「クラウド保存とAI」）', 'Not set up or not signed in (see Cloud save & AI)'));
  const ids = new Set(), bad = [];
  ST.cases.forEach(c => { if (!c.id || ids.has(c.id)) bad.push(c.name || '?'); ids.add(c.id); try { normCase(clone(c)); } catch (e) { bad.push(c.name || '?'); } });
  add('案件データの整合性', 'Case data integrity', bad.length ? 'bad' : 'ok', bad.length ? L('問題のある案件：', 'Problem cases: ') + bad.length : L(`${ST.cases.length}件、問題なし`, `${ST.cases.length} cases, OK`));
  const T = [];
  T.push(['Erlang C（10アーラン・12人・20秒）', Math.abs(erlangSL(12, 10, 180, 20) - 0.6402) < 0.001]);
  const c0 = clone(ST.cases[0] || {}); c0.industry = 'ec'; c0.temp = false; c0.kpi = c0.kpi || {}; c0.kpi.tgt = Object.assign({}, c0.kpi.tgt, {aht: 6});
  T.push(['KPIの判定（SL・放棄率）', judge('sl', 85, c0) === 'ok' && judge('aban', 9, c0) === 'bad']);
  T.push(['AHTの判定（短すぎも注意）', judge('aht', 4.5, c0) === 'bad' && judge('aht', 6.4, c0) === 'ok']);
  c0.temp = true; T.push(['離職率の判定（派遣・契約中心）', judge('attr', 28, c0) === 'ok']);
  T.push(['営業日の計算', typeof bizAdd === 'function' && bizAdd('2026-12-25', 1) === '2026-12-28']);
  const fail = T.filter(x => !x[1]);
  add('計算の自己テスト', 'Calculation self-test', fail.length ? 'bad' : 'ok', fail.length ? L('失敗：', 'Failed: ') + fail.map(x => x[0]).join('、') : L(`${T.length}項目すべて合格`, `All ${T.length} passed`));
  const e = errLoad(), recent = e.filter(x => Date.now() - Date.parse(x.t) < 7 * 864e5).length;
  add('直近7日のエラー', 'Errors in the last 7 days', recent ? 'warn' : 'ok', recent + L('件', ''));
  add('利用規約への同意', 'Terms consent', accepted() ? 'ok' : 'warn', accepted() ? accepted().at.slice(0, 10) : L('未同意', 'Not yet'));
  return R;
}
const checkText = R => R.map(r => `${r.lv === 'ok' ? '○' : r.lv === 'warn' ? '△' : '×'} ${L(r.ja, r.en)}${r.note ? '：' + r.note : ''}`).join('\n');

/* ---------- bug report ---------- */
function bugReport() {
  dlg(L('不具合報告を作る', 'Create a bug report'), `<p class="note">${L('案件のデータ（名前・KPI・メモ）は含めません。下の3つを書いて「作る」を押してください。', 'Case data (names, KPIs, notes) is not included. Fill in the three fields and press Create.')}</p>
    <label class="fld"><span>${L('何をしたか（手順）', 'What you did (steps)')}</span><textarea id="brDo" rows="3"></textarea></label>
    <label class="fld"><span>${L('本来どうなるはずだったか', 'What you expected')}</span><textarea id="brExp" rows="2"></textarea></label>
    <label class="fld"><span>${L('実際にどうなったか', 'What happened')}</span><textarea id="brAct" rows="2"></textarea></label>`,
    [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('作る', 'Create'), cls: 'pri', fn: () => { const f = {d: $('brDo').value, e: $('brExp').value, a: $('brAct').value}; setTimeout(() => bugReportBuild(f), 0); }}]);
}
async function bugReportBuild(f) {
  const R = await selfCheck(), errs = errLoad().slice(0, 10);
  const txt = [`【不具合報告】CX Advisory Suite v${APP_VER}（データ形式 ${DATA_VER}）`, `日時：${new Date().toLocaleString('ja-JP')}`, `画面：${VIEW}`, `ブラウザ：${navigator.userAgent}`, `画面サイズ：${innerWidth}×${innerHeight}`, `言語：${LANG}`, '',
    `■ 何をしたか\n${f.d || '（未記入）'}`, `■ 本来どうなるはずだったか\n${f.e || '（未記入）'}`, `■ 実際にどうなったか\n${f.a || '（未記入）'}`, '',
    `■ 自己診断\n${checkText(R)}`, '', `■ 直近のエラー（最大10件）\n${errs.length ? errs.map(x => `${x.t.slice(0, 19).replace('T', ' ')} [${x.v}] ${x.m} ${x.s}`).join('\n') : 'なし'}`, '',
    '※ 案件のデータ（名前・KPI・メモ）は含めていません'].join('\n');
  dlg(L('不具合報告', 'Bug report'), `<p class="note">${L('この内容をコピーして、サポート窓口（またはClaude）に送ってください。', 'Copy this and send it to support (or to Claude).')}</p><textarea id="brOut" rows="14" readonly style="font-family:ui-monospace,monospace;font-size:12px">${esc(txt)}</textarea>`,
    [{t: L('テキストで保存', 'Save as text'), cls: 'ghost', fn: () => { saveFile(`cx-suite_bug_${stamp()}.txt`, txt, 'text/plain'); return false; }}, {t: L('コピー', 'Copy'), cls: 'pri', fn: () => { navigator.clipboard?.writeText(txt).then(() => toast(L('コピーしました', 'Copied')), () => toast(L('コピーできませんでした。枠の中を選んでコピーしてください', 'Copy failed; select the text and copy'))); return false; }}, {t: L('閉じる', 'Close')}]);
}

/* ---------- screens ---------- */
reg({
  id: 'legal', ja: '利用規約・免責', en: 'Terms & disclaimers',
  view() {
    const a = accepted(), g = legalCfg();
    return `<div class="hdr"><h2>${L('利用規約・免責', 'Terms & disclaimers')}</h2><span class="sp"></span><button class="btn" id="lgDl">${L('規約を保存（HTML）', 'Save terms (HTML)')}</button></div>
    <p class="lead">${L('本ツールの利用条件と、試算・法令チェック・AIの扱いです。', 'Conditions of use and how estimates, legal checks and AI output should be treated.')}</p>
    <div class="card">${a ? `<p class="note">✓ ${L('同意済み：', 'Agreed: ')}${esc(a.at.slice(0, 10))}${L('（第' + a.ver + '版）', ' (v' + a.ver + ')')}</p>` : `<div class="row" style="gap:10px;align-items:center"><span class="chip warn">${L('未同意', 'Not agreed')}</span><button class="btn pri" id="lgAcc">${L('同意する', 'Agree')}</button></div>`}</div>
    <div class="card termsBox" style="max-height:none">${termsHTML()}</div>
    <div class="card"><h3>${L('画面に出している免責の表示', 'Disclaimers shown on screens')}</h3><table><tbody>${[['calc', '呼量削減・AI自動化、委託比較、要員の試算', 'Deflection ROI, outsourcing, staffing'], ['labor', '人材・労務（シフトの労務チェック）', 'People & labor (shift checks)'], ['ai', 'AIコパイロット', 'AI copilot'], ['stat', '効果測定', 'Impact measurement']].map(([k, ja, en]) => `<tr><td style="min-width:200px">${L(ja, en)}</td><td class="note">${esc(disclText(k))}</td></tr>`).join('')}</tbody></table>
      <p class="note">${L('QBRレポートの末尾にも、試算とAIの下書きに関する注記を入れています。', 'The QBR report also ends with a note on estimates and AI drafts.')}</p></div>
    <div class="card"><h3>${L('提供者の設定', 'Provider settings')}</h3><p class="note">${L('提供者名と施行日は規約に、窓口と対応時間は「保守・サポート」に表示します。この規約はひな形で、法律上の助言ではありません。お客さまに使ってもらう前に、弁護士の確認を受けてください。', 'Provider name and effective date appear in the terms; contact and hours on the Maintenance page. This is a template, not legal advice; have a lawyer review it before clients use the tool.')}</p>
      <div class="fg"><label class="fld"><span>${L('提供者名', 'Provider name')}</span><input type="text" data-lg="provider" value="${esc(g.provider)}"></label><label class="fld"><span>${L('施行日', 'Effective date')}</span><input type="date" data-lg="eff" value="${esc(g.eff)}"></label></div></div>`;
  },
  after() {
    if ($('lgAcc')) $('lgAcc').onclick = () => { acceptTerms(); render(); };
    document.querySelectorAll('[data-lg]').forEach(i => i.addEventListener(i.type === 'date' ? 'change' : 'input', () => { ST.pb.legal = Object.assign(legalCfg(), {[i.dataset.lg]: i.value}); savePB(); }));
    $('lgDl').onclick = () => saveFile(`cx-suite_terms_v${TERMS_VER}.html`, `<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8"><title>CX Advisory Suite ${L('利用規約', 'Terms')}</title><style>body{font:15px/1.8 "Noto Sans JP",system-ui,sans-serif;max-width:820px;margin:0 auto;padding:32px;color:#14202e}h3{font-size:22px}ol{padding-left:1.4em}li{margin:12px 0}li b{display:block}.note{color:#5a6b80}</style></head><body>${termsHTML()}</body></html>`, 'text/html');
  }
});
reg({
  id: 'support', ja: '保守・サポート', en: 'Maintenance & support',
  badge: () => errLoad().filter(x => Date.now() - Date.parse(x.t) < 864e5).length,
  view() {
    const g = legalCfg(), snaps = snapLoad(), errs = errLoad();
    return `<div class="hdr"><h2>${L('保守・サポート', 'Maintenance & support')}</h2><span class="sp"></span><button class="btn pri" onclick="bugReport()">${L('不具合報告を作る', 'Create bug report')}</button></div>
    <p class="lead">${L('動作の確認、エラーの記録、データの復元、問い合わせ先をまとめています。', 'Health checks, error log, data restore and support contact in one place.')}</p>
    ${typeof platformCard === 'function' ? platformCard() : ''}
    <div class="g2"><div class="card"><h3>${L('自己診断', 'Self-check')}</h3><p class="note">${L('保存・AI・計算が正しく動いているかを確かめます。案件のデータは変わりません。', 'Checks saving, AI and calculations. Your data is not changed.')}</p>
        <button class="btn" id="spCheck">${L('自己診断を実行', 'Run self-check')}</button><div id="spRes" style="margin-top:10px"></div></div>
      <div class="card"><h3>${L('サポート窓口', 'Support desk')}</h3>
        <div class="fg" style="grid-template-columns:1fr"><label class="fld"><span>${L('窓口（メールアドレスなど）', 'Contact (e.g. email)')}</span><input type="text" data-lg="contact" value="${esc(g.contact)}" placeholder="${L('例：support@example.com', 'e.g. support@example.com')}"></label><label class="fld"><span>${L('対応時間', 'Hours')}</span><input type="text" data-lg="hours" value="${esc(g.hours)}"></label></div>
        <div class="scroll"><table style="margin-top:6px;min-width:440px"><thead><tr><th>${L('重大度', 'Severity')}</th><th>${L('例', 'Example')}</th><th>${L('対応の目標', 'Response target')}</th></tr></thead><tbody>
          ${[['s1', '高', 'High', '開けない、データが消えた・壊れた', 'Cannot open; data lost or corrupted'], ['s2', '中', 'Medium', '一部の機能が使えない、計算がおかしい', 'A feature fails; a calculation looks wrong'], ['s3', '低', 'Low', '表示の崩れ、改善の要望', 'Layout glitch; feature request']].map(([k, ja, en, eja, een]) => `<tr><td><b>${L(ja, en)}</b></td><td class="note">${L(eja, een)}</td><td style="min-width:180px"><input type="text" data-lg="${k}" value="${esc(g[k])}"></td></tr>`).join('')}</tbody></table></div>
        <p class="note">${L('ここの内容は、利用規約の「サポートと保守」から参照されます。', 'Referenced by the “Support and maintenance” article of the terms.')}</p></div></div>
    <div class="card"><h3>${L('困ったときの手順', 'When something goes wrong')}</h3><ol class="steps2">
      <li><b>${L('画面がおかしい・エラーが出た', 'A screen looks wrong or errors')}</b><span class="note">${L('「不具合報告を作る」で報告文を作り、サポート窓口に送る。案件のデータは入りません。', 'Create a bug report and send it to support. No case data is included.')}</span></li>
      <li><b>${L('データが消えた・おかしくなった', 'Data is missing or wrong')}</b><span class="note">${L('下の「復元ポイント」から、問題が起きる前の状態に戻す。戻す直前の状態も自動で残ります。', 'Use a restore point below. The state just before restoring is kept too.')}</span></li>
      <li><b>${L('更新のあとから動きがおかしい', 'Problems started after an update')}</b><span class="note">${L('Vercelの「Instant Rollback」で前のデプロイに戻せます。GitHubの履歴からも戻せます。不具合報告にバージョン番号が入るので、それを添えて依頼する。', 'Use Vercel “Instant Rollback” to return to the previous deployment, or revert in GitHub. The bug report includes the version.')}</span></li>
      <li><b>${L('大事な案件の前', 'Before important work')}</b><span class="note">${L('「バックアップ」→ JSONを保存して、手元にも残す。', 'Backup → save JSON and keep a copy.')}</span></li></ol></div>
    <div class="card"><div class="hdr"><h3 style="margin:0">${L('復元ポイント', 'Restore points')}</h3><span class="sp"></span><button class="btn sm" id="spSnap">${L('今の状態を保存', 'Save current state')}</button></div>
      <p class="note">${L('1日1回、自動で保存します（最大7つ、この端末だけ）。他の端末や長期の保管には「バックアップ」のJSONを使ってください。', 'Saved automatically once a day (up to 7, this device only). Use the JSON backup for other devices or long-term storage.')}</p>
      ${snaps.length ? `<div class="scroll"><table style="min-width:560px"><thead><tr><th>${L('日時', 'When')}</th><th>${L('種類', 'Type')}</th><th class="r">${L('案件', 'Cases')}</th><th class="r">KB</th><th>${L('版', 'Ver.')}</th><th></th></tr></thead><tbody>${snaps.map((s, i) => `<tr><td style="white-space:nowrap">${esc(new Date(s.t).toLocaleString(LANG === 'en' ? 'en-US' : 'ja-JP'))}</td><td>${esc(L(...(SNAP_R[s.r] || [s.r, s.r])))}</td><td class="r num">${s.n}</td><td class="r num">${s.kb}</td><td class="note">${esc(s.ver || '')}</td><td><button class="btn sm" data-snap="${i}">${L('この状態に戻す', 'Restore')}</button></td></tr>`).join('')}</tbody></table></div>` : `<p class="note">${L('まだありません。', 'None yet.')}</p>`}</div>
    <div class="card"><div class="hdr"><h3 style="margin:0">${L('エラーの記録', 'Error log')}</h3><span class="sp"></span>${errs.length ? `<button class="btn sm ghost" id="spErrClr">${L('記録を消す', 'Clear')}</button>` : ''}</div>
      <p class="note">${L('この端末で起きたエラーを最大50件残します。案件のデータは記録しません。', 'Keeps up to 50 errors from this device. No case data is recorded.')}</p>
      ${errs.length ? `<div class="scroll"><table><thead><tr><th>${L('日時', 'When')}</th><th>${L('画面', 'Screen')}</th><th>${L('内容', 'Message')}</th><th>${L('場所', 'Where')}</th></tr></thead><tbody>${errs.slice(0, 20).map(x => `<tr><td style="white-space:nowrap">${esc(x.t.slice(0, 19).replace('T', ' '))}</td><td>${esc(x.v)}</td><td style="min-width:260px">${esc(x.m)}</td><td class="note">${esc(x.s)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="note">${L('エラーはありません。', 'No errors.')}</p>`}</div>
    <div class="card"><h3>${L('バージョンと更新履歴', 'Version & changes')}</h3><p class="note">${L('バージョン ', 'Version ')}${APP_VER} · ${L('データ形式 ', 'data format ')}${DATA_VER} · ${L('利用規約 第', 'terms v')}${TERMS_VER}${L('版', '')}</p>
      <div class="scroll"><table style="min-width:520px"><tbody>${CHANGELOG.map(([v, d, ja, en]) => `<tr><td style="white-space:nowrap"><b>${v}</b></td><td style="white-space:nowrap" class="note">${d}</td><td>${esc(L(ja, en))}</td></tr>`).join('')}</tbody></table></div></div>`;
  },
  after() {
    if (typeof platformBind === 'function') platformBind();
    $('spCheck').onclick = async () => { $('spRes').innerHTML = `<p class="note">${L('確認中…', 'Checking…')}</p>`; const R = await selfCheck(); $('spRes').innerHTML = `<table><tbody>${R.map(r => `<tr><td>${chip(r.lv === 'ok' ? 'ok' : r.lv)}</td><td>${esc(L(r.ja, r.en))}</td><td class="note">${esc(r.note)}</td></tr>`).join('')}</tbody></table><button class="btn sm" id="spCopy" style="margin-top:8px">${L('結果をコピー', 'Copy results')}</button>`; $('spCopy').onclick = () => navigator.clipboard?.writeText(checkText(R)).then(() => toast(L('コピーしました', 'Copied')), () => {}); };
    $('spSnap').onclick = () => { snapTake('manual') ? toast(L('保存しました', 'Saved')) : toast(L('保存できませんでした（容量が足りません）', 'Could not save (storage full)')); render(); };
    document.querySelectorAll('[data-snap]').forEach(b => b.onclick = () => { const s = snapLoad()[+b.dataset.snap]; dlg(L('この状態に戻しますか', 'Restore this state?'), `<p>${L('今のデータを、', 'Replace current data with the state from ')}${esc(new Date(s.t).toLocaleString(LANG === 'en' ? 'en-US' : 'ja-JP'))}${L('の状態に戻します（案件', ' (')}${s.n}${L('件）。今の状態は、戻す直前の復元ポイントとして残ります。', ' cases). The current state is kept as a restore point.')}</p>`, [{t: L('キャンセル', 'Cancel'), cls: 'ghost'}, {t: L('戻す', 'Restore'), cls: 'pri', fn: () => snapRestore(+b.dataset.snap)}]); });
    if ($('spErrClr')) $('spErrClr').onclick = () => { try { localStorage.removeItem(LS_ERR); } catch (e) {} renderNav(); render(); };
    document.querySelectorAll('[data-lg]').forEach(i => i.addEventListener('input', () => { ST.pb.legal = Object.assign(legalCfg(), {[i.dataset.lg]: i.value}); savePB(); }));
  }
});
