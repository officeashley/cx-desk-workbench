'use strict';
/* KPI definitions, playbook defaults (from the hearing sheet), industry templates, levers, demo case */

const KPI_DEF = [
  {k: 'sl', ja: 'サービスレベル', en: 'Service level', u: '%', hi: 1},
  {k: 'aban', ja: '放棄率', en: 'Abandon rate', u: '%'},
  {k: 'aht', ja: 'AHT', en: 'AHT', u: '分', ue: 'min'},
  {k: 'fcr', ja: 'FCR（一次解決率）', en: 'FCR', u: '%', hi: 1},
  {k: 'rcr', ja: '再入電率', en: 'Repeat contact rate', u: '%'},
  {k: 'tr', ja: '転送率', en: 'Transfer rate', u: '%'},
  {k: 'csat', ja: 'CSAT', en: 'CSAT', u: '%', hi: 1},
  {k: 'occ', ja: '稼働率', en: 'Occupancy', u: '%'},
  {k: 'adh', ja: 'スケジュール遵守率', en: 'Schedule adherence', u: '%', hi: 1},
  {k: 'abs', ja: '欠勤率', en: 'Absenteeism', u: '%'},
  {k: 'attr', ja: '年間離職率', en: 'Annual attrition', u: '%'},
  {k: 'ret90', ja: '90日定着率', en: '90-day retention', u: '%', hi: 1},
  {k: 'sme', ja: 'SME1人あたりの新人', en: 'New hires per SME', u: '人', ue: 'ppl', d: 1},
  {k: 'tqbq', ja: 'TQとBQのFCR差', en: 'TQ–BQ FCR gap', u: 'pt', d: 1},
  {k: 'qacs', ja: 'QAとCSATの相関 r', en: 'QA–CSAT r', u: '', d: 2, hi: 1},
  {k: 'hold', ja: '平均保留時間', en: 'Avg hold', u: '秒', ue: 'sec', d: 0},
  /* outbound (x: 'ob') and email (x: 'em') KPIs: shown only for industries that use them */
  {k: 'dph', ja: '1時間あたりの架電数（1人）', en: 'Dials per agent-hour', u: '件', ue: '', d: 0, hi: 1, x: 'ob'},
  {k: 'conn', ja: '接続率（相手が出た割合）', en: 'Connect rate', u: '%', hi: 1, x: 'ob'},
  {k: 'rpc', ja: '本人接続率', en: 'Right-party contact rate', u: '%', hi: 1, x: 'ob'},
  {k: 'conv', ja: 'アポ獲得率（本人接続あたり）', en: 'Appointment rate (per RPC)', u: '%', hi: 1, x: 'ob'},
  {k: 'show', ja: '来場率（宿泊体験・説明会に参加）', en: 'Show rate', u: '%', hi: 1, x: 'ob'},
  {k: 'close', ja: '成約率（参加者あたり）', en: 'Close rate (per show)', u: '%', hi: 1, x: 'ob'},
  {k: 'cpa', ja: '1アポあたりの費用', en: 'Cost per appointment', u: '円', ue: 'JPY', d: 0, x: 'ob'},
  {k: 'cmpl', ja: '苦情・架電停止の依頼率（本人接続あたり）', en: 'Complaint / do-not-call rate (per RPC)', u: '%', x: 'ob'},
  {k: 'qa', ja: '勧誘ルールの順守率（通話モニタリング）', en: 'Solicitation-rule compliance (monitoring)', u: '%', hi: 1, x: 'ob'},
  {k: 'erl', ja: 'メールの期限内返信率', en: 'Emails answered on time', u: '%', hi: 1, x: 'em'},
  {k: 'bl', ja: '期限を過ぎた未返信メール', en: 'Overdue email backlog', u: '件', ue: '', d: 0, x: 'em'}
];

/* Playbook = Alex's standards. Thresholds from hearing sheet A-2 (adopted), plus I-2 additions. */
const PB_DEFAULT = {
  v: 1,
  th: {
    sl: {dir: 'hi', good: 80, warn: 70}, aban: {dir: 'lo', good: 3, warn: 8}, aht: {dir: 'rel', good: 10, warn: 20},
    fcr: {dir: 'hi', good: 80, warn: 70}, rcr: {dir: 'lo', good: 10, warn: 20}, tr: {dir: 'lo', good: 5, warn: 10},
    csat: {dir: 'hi', good: 85, warn: 75}, occ: {dir: 'band', good: [80, 88], warn: [75, 92]}, adh: {dir: 'hi', good: 90, warn: 85},
    abs: {dir: 'lo', good: 5, warn: 8}, attr: {dir: 'lo', good: 25, warn: 40}, ret90: {dir: 'hi', good: 85, warn: 70},
    sme: {dir: 'lo', good: 5, warn: 8}, tqbq: {dir: 'lo', good: 8, warn: 12}, qacs: {dir: 'hi', good: .4, warn: .3}, hold: {dir: 'lo', good: 60, warn: 120},
    /* outbound and email: starting guides, adjust to the client's own history */
    dph: {dir: 'hi', good: 25, warn: 18}, conn: {dir: 'hi', good: 30, warn: 20}, rpc: {dir: 'hi', good: 20, warn: 12}, conv: {dir: 'hi', good: 12, warn: 7}, show: {dir: 'hi', good: 70, warn: 55},
    close: {dir: 'hi', good: 15, warn: 10}, cpa: {dir: 'rel', good: 10, warn: 25, plus: true}, cmpl: {dir: 'lo', good: 1, warn: 2}, qa: {dir: 'hi', good: 98, warn: 95}, erl: {dir: 'hi', good: 90, warn: 80}, bl: {dir: 'lo', good: 20, warn: 100}
  },
  principles: [
    'サービスレベルが回復する前に人を減らさない。順番は「立て直し → 呼量削減と自動化 → 人員の最適化」。',
    '人数の削減は自然減と派遣・契約の調整で行い、解雇はしない。',
    'AIの導入を最初の打ち手にしない。まず業務と知識を整え、オペレーター支援から入れる。',
    '最初に人を入れ替えない。ツールの導入から入らない。すべての指標を同時に追わない。',
    '現場の声を聞かずに目標だけ上げない。初週に通話を聞き、AHTが長い原因を用件別に分解する。',
    'AHTは短いほど良いのではない。目標の±10%の帯で見て、短すぎる人は応対の抜けを確認する（保険は本人確認と説明があるため上振れだけを見る）。',
    'QAのフィードバックは監査後24時間以内に本人へ。週次のグループコーチングを併用する。',
    'キャリブレーションは2週ごと、ばらつき5%未満。監査者の監査を週次で行う。',
    '監査の不備は「本人が防げたもの」と「仕組みの問題」に分けて扱う。',
    '効果は導入前8週と導入後8週で比べ、週ごとのぶれ（標準偏差）の2倍を超えたら効果ありとする。',
    'インプット指標（自分で動かせる行動）とアウトプット指標（結果）を分けて追う。目標未達は数字と原因で語る。',
    '人選は言語力だけでなく応対への適性で行う。非音声業務からの異動は電話応対への抵抗に注意する。'
  ],
  rmap: [
    {ph: 30, ja: 'データの棚卸しとKPI定義の統一。日次で見える化する', en: 'Inventory data; align KPI definitions; daily visibility'},
    {ph: 30, ja: '現場の観察と全員との1on1。初週に通話を聞く', en: 'Floor observation and 1:1s; listen to calls in week 1'},
    {ph: 30, ja: 'AHTが長い原因を用件別に分解する', en: 'Break down long AHT by contact reason'},
    {ph: 30, ja: '最大の痛み1〜2つを止める（ピークの配置、エスカレーションの詰まり）', en: 'Stop the 1–2 biggest pains (peak coverage, escalation jams)'},
    {ph: 30, ja: '研修と会議を呼量の少ない時間帯へ移す', en: 'Move training and meetings to low-volume hours'},
    {ph: 60, ja: '根本原因への打ち手（シフトの形、TQ・BQのコーチング、ナレッジ、QA基準）', en: 'Root-cause fixes: shift shapes, TQ/BQ coaching, knowledge, QA criteria'},
    {ph: 60, ja: 'SV・リーダーの時間の使い方を決め、週次レビュー（WBR）を定着させる', en: 'Define SV time use; embed weekly business review'},
    {ph: 60, ja: '状況の先回り通知を始め、状況確認の電話を減らす', en: 'Start proactive status notifications'},
    {ph: 90, ja: '仕組み化（研修体系、SME制度、評価とインセンティブ）', en: 'Systemize: curriculum, SME program, evaluation & incentives'},
    {ph: 90, ja: 'AIの要約（オペレーター支援）を1チームで試験導入', en: 'Pilot AI summarization with one team'},
    {ph: 90, ja: '90日目の効果測定をもとに、経営と人員計画を話す', en: 'Discuss staffing plan with leadership based on day-90 results'},
    {ph: 90, ja: '月次レビュー（MBR）と次の四半期の計画', en: 'Monthly review and next-quarter plan'},
    {ph: 30, ja: 'RTA担当を1名置き、アラートを出す運用を始める', en: 'Assign one RTA owner and start sending alerts'},
    {ph: 30, ja: '勤怠・残業のデータを確認する', en: 'Check attendance and overtime data'},
    {ph: 60, ja: 'オペレーターの要件（言語レベルなど）を満たしているか確認し、配置を見直す', en: 'Check agents meet role requirements (e.g. language level) and re-place'},
    {ph: 60, ja: 'バディ制度を始める', en: 'Start the buddy system'}
  ],
  site: ['席の配置と動線', 'SVの席と動き', '待ち呼の表示', '朝会', 'エスカレーションの流れ', 'ナレッジの探し方', '後処理のやり方', '休憩の回し方', '本人確認にかかる時間', '他部署への確認の待ち時間', '保留の理由'],
  itv: ['いちばん時間がかかる問い合わせは何か', 'どこで詰まるか', '困ったとき誰に聞くか', 'ナレッジは使えるか', '研修で足りなかったことは', '評価に納得しているか', '辞めたいと思うのはどんなときか', '1日で一番つらい時間帯は', 'お客さまによく言われる不満は', '一つだけ変えられるなら何を変えるか', 'お客さまに二度電話させてしまうのはどんなときか'],
  data: ['30分ごとの呼量とSL', '曜日別の呼量', '担当者別のAHT・FCR・QA', '勤続別の成績', '問い合わせ理由の上位', '再入電', '欠勤と離職', 'シフトと実績の差', '用件別のAHTと件数', '保留時間', '他部署への転送件数'],
  plays: [
    'データ（AHT・習熟度・CRM）で課題を絞り込んでから手を打つ',
    'リアルタイム管理：RTA担当を1名置き、アラートを徹底する',
    'TQのやり方をBQに展開する（隣席・通話ライブラリ）',
    '需要に合わせたシフトの形',
    '研修の見直し：ライブコールをリアルタイムで聞かせる',
    'バディ制度でSMEと新人のレベルをそろえる',
    'QA評価シートの見直しと、すばやいフィードバック（監査後24時間以内、遅くとも48時間以内）',
    '1on1で離職の原因を洗い出す',
    'CRMデータで原因を特定してSOPを直し、部署間の連携を強める',
    'ボトルネックの解消と、お客さま（クライアント）向けセミナー',
    '講義ごとの確認テストを置き、合格してから現場に出す',
    '画面操作の練習を研修の中心に入れる（新人がいちばん時間を取られる）',
    'SMEの席を人数計算に入れ、新人の質問はチャットの窓口にまとめる',
    'ナレッジの整備', 'エスカレーション基準の明確化', 'SME比率のルール', '再入電の理由の集計', '朝会とKPIの見える化', '新人の卒業基準（修了グリッド）', 'その場で決められる権限（返品・返金など）', '影響の大きい用件に絞った集中研修'],
  pits: [
    'AHTだけを下げる目標。短すぎるAHT（5分以下など）も問題で、目標の±10%の帯で見る',
    'コールバック予約でCSATが下がった（お客さまは話したいときに電話してくる）。勧めるときは必ずこの点を伝える',
    'オペレーターの要件（言語レベルなど）を管理しないまま配置する',
    '残業・勤怠のデータを見ない（残業の不正を見逃す）',
    'SMEのサポート待ちを見込まずに人数を組む（人手不足の日にAHTが異常に延びる）',
    '研修時間を増やすだけ', '顧客評価と関係ないQA', '新人の一斉大量投入', 'SVが現場対応に追われたままの改善計画', '説明義務を守るためにスクリプトを長くしすぎてAHTが延びる',
    '言語力だけで人選し、応対の適性を見ない', 'QAの認定が遅れ、新人へのコーチングが不足する', '新拠点のトレーナーが未認定で、既存拠点に依存する', '機械翻訳の教材をそのまま使う'],
  cases: [
    {id: 'c1', seg: '外資EC・電話・日本80席＋マレーシア80席', per: '6か月',
      iss: 'サービスレベル未達、CSAT 50点台、業務の要件を満たせないオペレーターが多い、残業の不正、リアルタイム管理がない、実地の研修がない、リーダーがCRMの数字を読めない',
      act: 'AHTと習熟度のデータで課題を絞る／TQのやり方をBQへ展開／体制の見直し（L1を必須に）／残業の不正をデータで見つけて説明を求め、悪質な人は退職／RTA担当を1名置きアラートを徹底／研修を作り直し、ライブコールを聞かせる／リーダーに数字を見る習慣をつける',
      kpi: 'SL 65%→95%、CSAT 55→83、残業 月90時間→5時間'},
    {id: 'c2', seg: '外資EC・電話・日本＋マレーシア160席', per: '6か月',
      iss: '離職が多い、AHTが長い、QAのやり方が悪い、SMEのレベルがばらばら',
      act: '1on1で離職の原因を洗い出す／リアルタイム管理の徹底／QAの現状を評価し評価シートを作り直す／バディ制度',
      kpi: 'AHTを約10分にそろえた（5分以下の短すぎる人も、13分以上の長すぎる人も10分へ）、CSAT 55%→83%'},
    {id: 'c3', seg: 'SaaS・メール／チャット／電話・70席', per: '4か月',
      iss: 'エラー率40%、各プロセスに時間がかかりすぎる、クライアント教育ができていない',
      act: 'CRMデータで原因を特定しSOPを修正、部署間の連携を強化／ボトルネックを見つけて解消／クライアント向けセミナーを導入',
      kpi: 'エラー率 40%→13%'}
  ],
  train: {
    exp: '外資ECで新人研修を設計・実施（1回30名、2週間、毎月）',
    worked: ['ライブコールをリアルタイムで聞かせる', 'バディ制度（経験者と新人を組ませる）'],
    stumble: ['画面の操作に慣れず、1件に時間がかかる', 'SMEのサポート待ち。人手が足りない日はAHTが異常に長くなる'],
    mat: ['本社のeラーニングモジュール（メイン）', 'トレーナーが作った補助ツール', '講義ごとの確認テスト（合格しないと現場に出られない）']
  },
  meet: [
    {n: '朝会（15分）', d: '前日の数字、今日のピークと配置、注意点を1つ'},
    {n: 'WBR（週次・30分以内）', d: 'KPIの前週比、未達の原因と対策、次週の予測'},
    {n: 'MBR（月次）', d: '目標との差、打ち手の進み具合と効果、課題とリスク。クライアントの部長も参加'},
    {n: 'QBR（四半期）', d: '成果のまとめ、投資対効果、次の四半期の計画。役員向けにAI導入の判断材料と人員計画'}
  ],
  grid: [
    {n: 'OJT 1週目', hrs: 4, cnt: 50, gap: 10},
    {n: 'OJT 2週目', hrs: 4, cnt: 50, gap: 7},
    {n: '修了判定', hrs: 6, cnt: 75, gap: 7},
    {n: '延長', hrs: 6, cnt: 75, gap: 7}
  ],
  rta: {queuePct: [20, 50], wait: [60, 120], slDrop: [5, 10], fcErr: [10, 20], staffGap: [5, 10], acw: [1.5, 2]},
  rtaActs: ['研修・ミーティング・事務作業を止めて応答に戻す', '休憩の時間をずらす（法定の休憩は必ず取らせる）', '他のスキルの担当者を応援に回す', 'メールや書類発送など急がない業務を後回しにする', '音声ガイダンスで混雑を案内し、コールバック予約へ誘導する', '残業の打診（36協定の上限を確認してから）'],
  rtaIdle: ['新人のロールプレイ', 'TQの通話を聞く時間', 'コーチング・ナレッジ更新', 'メール処理・書類作業', '早退の希望を取る']
};

/* Automation levers (hearing sheet C-3). dfl = deflection % of that reason's volume [cons, base, aggr]; cut = AHT cut %. Costs are placeholders (仮). */
const LEVERS = {
  none: {ja: 'なし（人が対応）', en: 'None (human)', dfl: [0, 0, 0], cut: [0, 0, 0], init: 0, mon: 0},
  faq: {ja: 'FAQ・ヘルプページ改善', en: 'FAQ / help pages', dfl: [5, 10, 15], cut: [0, 0, 0], init: 1500000, mon: 50000},
  notify: {ja: '状況の先回り通知', en: 'Proactive notifications', dfl: [20, 35, 50], cut: [0, 0, 0], init: 3000000, mon: 200000},
  ivr: {ja: 'IVRのセルフ手続き', en: 'IVR self-service', dfl: [20, 30, 40], cut: [0, 0, 0], init: 8000000, mon: 400000},
  bot: {ja: 'シナリオ型チャットボット', en: 'Scripted chatbot', dfl: [20, 25, 30], cut: [0, 0, 0], init: 5000000, mon: 300000},
  genai: {ja: '生成AIの一次受付', en: 'GenAI front door', dfl: [15, 25, 40], cut: [0, 0, 0], init: 3000000, mon: 400000, src: 'market'},
  assist: {ja: 'オペレーター支援（要約・回答候補）', en: 'Agent assist (summaries, answers)', dfl: [0, 0, 0], cut: [10, 15, 20], init: 5000000, mon: 600000},
  callback: {ja: 'コールバック予約', en: 'Callback booking', dfl: [0, 0, 0], cut: [0, 0, 0], init: 1000000, mon: 50000},
  /* outbound: they remove agent time spent on calls that cannot lead to an appointment */
  dialer: {ja: '予測発信（プレディクティブ）と留守電の自動判定', en: 'Predictive dialer with answering-machine detection', dfl: [50, 65, 80], cut: [0, 0, 0], init: 1000000, mon: 400000, ob: 1},
  listq: {ja: 'リストの精査（不通番号・重複・架電禁止の照合）', en: 'List hygiene (invalid numbers, duplicates, do-not-call)', dfl: [40, 60, 80], cut: [0, 0, 0], init: 300000, mon: 100000, ob: 1},
  besttime: {ja: 'つながる時間帯に架ける（時間帯の最適化）', en: 'Call when people answer (time-of-day)', dfl: [10, 20, 30], cut: [0, 0, 0], init: 200000, mon: 0, ob: 1},
  presms: {ja: '事前のSMS・メールで架電を予告', en: 'Pre-call SMS / email', dfl: [5, 10, 15], cut: [0, 0, 0], init: 300000, mon: 100000, ob: 1}
};
/* Basis of the in-house cost defaults (market, researched 2026-12-24). Shown in the ROI basis card and the outsourcing screen. */
const COST_BASIS = {
  fte: {v: 300000, ja: '時給1,580円×月160時間＝25.3万円に、会社負担の社会保険料など約16%を足して約29万円→30万円。派遣が中心なら、派遣料金（時給1,800円÷(1−平均マージン率30.4%)×160時間）で約41万円', en: 'JPY 1,580/h × 160 h = 253k plus ~16% employer social insurance ≈ 293k → 300k. For mostly dispatched staff, the agency rate (1,800 ÷ (1 − 30.4% avg margin) × 160 h) ≈ 410k'},
  svr: {v: 10, ja: '日本コールセンター協会（CCAJ）の調査ではSV1人あたり平均8.83人。一般には10〜20人', en: 'CCAJ survey: 8.83 agents per SV on average; 10–20 is common'},
  svc: {v: 400000, ja: 'SVの平均年収414万円÷12に社会保険料など約16%で約40万円', en: 'Average SV salary JPY 4.14M ÷ 12 plus ~16% ≈ 400k'},
  fac: {v: 40000, ja: '都心の大型オフィスの平均募集賃料 約3.4万円/坪×1席約1坪＋コールセンターシステム 約7,000円（中央値）', en: 'Central Tokyo average asking rent ~34k/tsubo × ~1 tsubo per seat + contact-center system ~7k (median)'},
  genai: {ja: '自己解決で完全に解決する問い合わせは全体の14%、「とても簡単」なものでも36%（Gartner、2024年）。生成AIの先行事例は対象を絞ったチャットで6〜7割。電話中心のセンターでは、生成AIに回す定型の用件の25%を標準（保守15%、積極40%）とした。費用は生成AI型チャットボットの月額30万円以上を踏まえ、初期300万円・月40万円', en: 'Only 14% of issues fully resolve in self-service; 36% of very simple ones (Gartner, 2024). Leading GenAI chat cases reach 60–70% on narrow scopes. For phone-heavy centers: 25% of the routed routine contacts (15% / 40%). Cost: GenAI chatbots run JPY 300k+/month → 3M initial, 400k/month'}
};
/* Alex's own experience (interview 2026-12-22, EC and SaaS/IT). Effect given as one number: low/high set at ±5 points. */
const ALEX_LEVER = {
  faq: {dfl: [15, 20, 25], init: 1500000, mon: 150000, src: 'alex'},
  notify: {dfl: [10, 15, 20], init: 1500000, mon: 150000, src: 'alex'},
  ivr: {src: 'alex'},
  bot: {dfl: [25, 30, 35], init: 3000000, mon: 150000, src: 'alex'},
  assist: {cut: [5, 10, 15], init: 3000000, mon: 300000, src: 'alex'}
};

/* Centers run mostly on dispatched/contract staff: attrition threshold (hearing sheet A-2) */
const TH_TEMP = {attr: {dir: 'lo', good: 30, warn: 45}};
/* Bring a stored playbook up to date: defaults for new keys + one-time merges of interview answers */
const PB_OLD = {plays: ['需要に合わせたシフトの形', 'リアルタイム管理', 'TQの型をBQへ展開（隣席・バディ・通話ライブラリ）', 'QAの24時間以内のフィードバック', 'ナレッジの整備', 'エスカレーション基準の明確化', 'SME比率のルール', '再入電の理由の集計', '朝会とKPIの見える化', '新人の卒業基準（修了グリッド）', 'その場で決められる権限（返品・返金など）', '影響の大きい用件に絞った集中研修'], pits: ['コールバック予約でCSATが下がった（お客さまは話したいときに電話してくる）。勧めるときは必ずこの点を伝える', 'AHTだけを下げる目標', '研修時間を増やすだけ', '顧客評価と関係ないQA', '新人の一斉大量投入', 'SVが現場対応に追われたままの改善計画', '説明義務を守るためにスクリプトを長くしすぎてAHTが延びる', '言語力だけで人選し、応対の適性を見ない', 'QAの認定が遅れ、新人へのコーチングが不足する', '新拠点のトレーナーが未認定で、既存拠点に依存する', '機械翻訳の教材をそのまま使う']};
function fixPB(pb) {
  pb = Object.assign(clone(PB_DEFAULT), pb || {}); pb.th = Object.assign(clone(PB_DEFAULT.th), pb.th || {}); pb.rta = Object.assign(clone(PB_DEFAULT.rta), pb.rta || {});
  pb.mig = pb.mig || [];
  if (!pb.mig.includes('cb-csat')) { pb.pits = pb.pits || []; if (!pb.pits.some(x => /コールバック予約/.test(x))) pb.pits.unshift(PB_DEFAULT.pits[1]); pb.mig.push('cb-csat'); }
  if (!pb.mig.includes('iv-p234')) {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), addMissing = (cur, dfl) => { const miss = dfl.filter(x => !cur.includes(x)); return [...miss, ...cur]; };
    for (const k of ['plays', 'pits']) { const cur = pb[k] || []; pb[k] = same(cur, PB_OLD[k]) || same(cur.filter(x => !/コールバック予約/.test(x)), PB_OLD[k].filter(x => !/コールバック予約/.test(x))) ? clone(PB_DEFAULT[k]) : addMissing(cur, PB_DEFAULT[k].slice(0, k === 'plays' ? 13 : 5)); }
    pb.rmap = pb.rmap || []; PB_DEFAULT.rmap.forEach(r => { if (!pb.rmap.some(x => x.ja === r.ja)) { pb.rmap.push(clone(r)); } });
    PB_DEFAULT.principles.forEach(x => { if (!pb.principles.includes(x) && /AHTは短いほど良いのではない/.test(x)) pb.principles.push(x); });
    pb.cases = pb.cases && pb.cases.length ? pb.cases : clone(PB_DEFAULT.cases); pb.train = pb.train || clone(PB_DEFAULT.train);
    pb.mig.push('iv-p234');
  }
  return pb;
}

/* Industry templates: reasons, threshold overrides, default targets */
const TPL = {
  ins: {ja: '保険', en: 'Insurance',
    th: {aht: {dir: 'rel', good: 10, warn: 25, plus: true}, tr: {dir: 'lo', good: 8, warn: 15}},
    lever: {genai: {dfl: [10, 15, 20]}},
    tgt: {sl: 80, aban: 3, aht: 8, fcr: 80, rcr: 10, tr: 8, csat: 85, occ: 85, adh: 90, abs: 5, attr: 30, ret90: 85, sme: 5},
    reasons: [
      ['給付金・保険金の請求', 25, 15, false, 'assist'], ['契約内容の確認', 15, 11, false, 'assist'], ['住所・名義などの変更', 14, 10, false, 'ivr'],
      ['保険料の支払い', 8, 9, false, 'ivr'], ['解約・減額', 7, 14, false, 'none'], ['書類の再送・届かない（状況確認を含む）', 20, 8, true, 'notify'],
      ['見直しの相談', 5, 16, false, 'none'], ['苦情', 6, 17, false, 'none']],
    note: '保険は誤案内のリスクが高い。最初の6か月は生成AIの自動完結を10〜20%で見込み、お客さまに直接答えるのは定型の手続き案内に限る。'},
  ec: {ja: 'EC・通販', en: 'E-commerce', th: {}, lever: ALEX_LEVER,
    tgt: {sl: 80, aban: 3, aht: 6, fcr: 80, rcr: 10, tr: 5, csat: 85, occ: 85, adh: 90, abs: 5, attr: 25, ret90: 85, sme: 5},
    reasons: [
      ['配送・状況確認', 30, 5, true, 'notify'], ['注文の変更・キャンセル', 15, 6, false, 'bot'], ['返品・返金', 18, 7, false, 'genai'],
      ['商品の使い方・仕様', 10, 7, false, 'faq'], ['支払い・請求', 10, 6, false, 'ivr'], ['不具合・初期不良', 10, 9, false, 'assist'], ['苦情', 7, 12, false, 'none']]},
  saas: {ja: 'SaaS・IT', en: 'SaaS / IT', th: {}, lever: ALEX_LEVER,
    tgt: {sl: 80, aban: 3, aht: 12, fcr: 75, rcr: 12, tr: 10, csat: 85, occ: 85, adh: 90, abs: 5, attr: 25, ret90: 85, sme: 5},
    reasons: [
      ['ログイン・アカウント', 20, 8, false, 'genai'], ['使い方', 25, 12, false, 'genai'], ['不具合・障害', 20, 18, false, 'assist'],
      ['請求・契約', 12, 9, false, 'bot'], ['設定・連携', 15, 16, false, 'assist'], ['解約', 8, 12, false, 'none']]},
  tsob: {ja: 'アウトバウンド：富裕層向けタイムシェア（宿泊体験＋説明会のアポ）', en: 'Outbound: luxury timeshare (stay + presentation appointments)', ob: true,
    kpis: ['dph', 'conn', 'rpc', 'conv', 'show', 'close', 'cpa', 'aht', 'cmpl', 'qa', 'occ', 'adh', 'abs', 'attr', 'ret90', 'sme'], head: ['rpc', 'conv', 'show', 'cpa', 'cmpl', 'attr'],
    th: {aht: {dir: 'rel', good: 15, warn: 30}, attr: {dir: 'lo', good: 35, warn: 50}},
    tgt: {dph: 25, conn: 30, rpc: 20, conv: 12, show: 70, close: 15, cpa: 10000, aht: 5, cmpl: 1, qa: 98, occ: 85, adh: 90, abs: 5, attr: 40, ret90: 75, sme: 5},
    hours: '11:00-20:00',
    grid: [{n: 'OJT 1週目（同席・ロールプレイ）', hrs: 3, cnt: 60, gap: 5}, {n: 'OJT 2週目（宿泊者・会員のリストだけ）', hrs: 5, cnt: 100, gap: 4}, {n: '修了判定（ルール順守の評価が合格）', hrs: 6, cnt: 130, gap: 3}, {n: '延長', hrs: 6, cnt: 130, gap: 3}],
    rmap: [
      {ph: 30, ja: 'リスト別・時間帯別の歩留まり（接続・本人接続・アポ・来場）を日次で見える化する', en: 'Daily view of yield by list and hour (connect, right-party, appointment, show)'},
      {ph: 30, ja: '録音を聞き、名乗り・勧誘目的の明示・再勧誘をしていないかを全員分確かめる', en: 'Listen to calls for everyone: name and purpose stated, no re-solicitation'},
      {ph: 30, ja: '架電停止の依頼を、その日のうちに架電禁止リストへ反映する', en: 'Add stop-call requests to the do-not-call list the same day'},
      {ph: 30, ja: '外部リストの入手元と利用目的を確かめ、説明できないリストを止める', en: 'Check sources and purpose of external lists; stop any you cannot explain'},
      {ph: 30, ja: 'アポの定義（本人の関心・日程・同伴者・参加条件）をそろえる', en: 'One appointment definition (interest, date, companions, eligibility)'},
      {ph: 30, ja: 'RTA担当を1名置き、アポのペースを2時間ごとに確認する', en: 'One RTA owner checks appointment pace every two hours'},
      {ph: 60, ja: '来場前日・前々日の確認連絡を始める', en: 'Start confirmation calls one and two days before visits'},
      {ph: 60, ja: 'つながる時間帯（夕方・週末）に人を厚くするシフトに組み替える', en: 'Shift staffing toward reachable hours (evenings, weekends)'},
      {ph: 60, ja: '断り文句のロールプレイと、上位者の通話の共有を週次で行う', en: 'Weekly objection role-plays and top-performer call sharing'},
      {ph: 60, ja: '評価とインセンティブを、来場・成約まで通して見直す', en: 'Rework reviews and incentives through to visits and closes'},
      {ph: 90, ja: '予測発信（ダイヤラー）と留守電の自動判定を比較し、試験導入する', en: 'Compare and pilot a predictive dialer with voicemail detection'},
      {ph: 90, ja: '研修体系（最初の15秒・断りへの対応・ルール順守）とSME制度を整える', en: 'Build the curriculum (first 15 seconds, objections, compliance) and an SME program'},
      {ph: 90, ja: '90日目の効果測定（来場率・1アポあたりの費用・苦情）をもとに経営と話す', en: 'Review day-90 results (show rate, cost per appointment, complaints) with leadership'},
      {ph: 90, ja: '月次レビュー（MBR）と次の四半期の計画', en: 'Monthly review and next-quarter plan'}],
    lbl: {gH: [['架電時間/日', 'Dial hrs/day'], ['架電数/日', 'Dials/day'], ['アポ率の差の上限', 'Max appt-rate gap']], gNote: ['段階ごとに、1日の架電時間・架電数・既存メンバーとのアポ率の差の上限を決めます。修了判定では、ルール順守（名乗り・勧誘目的の明示・再勧誘しない）の評価も合格にします。', 'Per phase: daily dialing hours, dials and the maximum appointment-rate gap vs tenured staff. Graduation also requires passing the compliance review (name and purpose stated, no re-solicitation).'],
      title: ['架電の効率化と売上の試算', 'Dialing efficiency & revenue'], reason: ['架電の結果（1件の架電ごと）', 'Call outcome (per dial)'], vol: ['月間の架電数', 'Monthly dials'], fd: ['ムダ', 'Waste'],
      fdNote: ['アポにつながらない架電（不在・不通など）に使っている時間の割合。人を増やす前に、ダイヤラーとリストの精査で減らす。', 'Share of agent time on dials that cannot lead to an appointment (no answer, invalid numbers). Cut it with a dialer and list hygiene before adding staff.']},
    /* share of dials %, handling minutes per dial (incl. wrap-up), wasted time, lever. Starting guides for a mix of cold, inquiry and hotel-guest lists */
    reasons: [
      ['不在・留守番電話', 60, 0.6, true, 'dialer'], ['番号が使われていない・誤り', 8, 0.3, true, 'listq'], ['本人以外が出た（家族・受付）', 10, 1.2, false, 'besttime'],
      ['断られた（関心なし・時間がない）', 12, 2.0, false, 'none'], ['検討中・かけ直しの約束', 5, 3.5, false, 'none'], ['アポ獲得（宿泊体験＋説明会）', 3, 14, false, 'none'],
      ['架電停止の依頼・苦情', 1.5, 3, false, 'listq'], ['折り返し・問い合わせの受電', 0.5, 6, false, 'none']],
    lists: [['外部リスト（コールド）', 50, 12, 6, 55], ['資料請求・Web問い合わせ', 30, 35, 20, 70], ['宿泊者・ホテル会員', 20, 30, 15, 75]],
    note: '電話勧誘販売として特定商取引法の対象。勧誘の前に事業者名・担当者名・勧誘の目的（タイムシェアを販売する説明会への招待であること）を告げ、断られたら再勧誘しない（その日のうちに架電禁止リストへ）。宿泊特典だけを強調して販売目的を伏せると「勧誘目的の不明示」になる。契約にはクーリング・オフ（8日間）と書面交付の義務がある。日本には電話勧誘の拒否登録制度（Do Not Call）がまだないので、自社の架電禁止リストの管理が要。', noteEn: 'Outbound sales calls fall under Japan\'s Act on Specified Commercial Transactions (telephone solicitation). Before pitching, state the company, your name and the purpose (an invitation to a presentation that sells timeshares); after a refusal, do not call again (add the number to the do-not-call list the same day). Stressing only the free stay while hiding the sales purpose counts as not stating the purpose. Contracts carry an 8-day cooling-off period and written-document duties. Japan has no national Do Not Call registry yet, so your own do-not-call list is essential.',
    ai: 'アウトバウンド（電話勧誘）のセンター。商材は富裕層向けのタイムシェア（バケーション・オーナーシップ）。電話の目的は「宿泊体験＋説明会」の予約（アポ）で、契約は説明会の場で行う。リストは外部リスト（コールド）・資料請求やWeb問い合わせ・宿泊者やホテル会員の3種類で、つながりやすさとアポ率が大きく違う。見るKPIは、1時間あたりの架電数、接続率、本人接続率、アポ獲得率、来場率、成約率、1アポあたりの費用、苦情・架電停止の依頼率、勧誘ルールの順守率。売上はアポの数より来場と成約で決まるので、アポの質（本人の関心・日程・同伴者の確認）と来場までのフォローを重視する。インバウンドの指標（サービスレベル・放棄率）はこのセンターには当てはまらない。特定商取引法（電話勧誘販売：氏名・勧誘目的の明示、再勧誘の禁止、不実告知・威迫困惑の禁止、書面交付、クーリング・オフ8日間）と個人情報保護法（リストの入手元と利用目的）を守る前提で提案し、違反につながる打ち手（目的を伏せた誘い文句、断った人への再架電、過度な特典での誘引）は出さない。'},
  temu: {ja: '越境EC：TEMUのカスタマーサービス（電話・メール）', en: 'Cross-border e-commerce: Temu customer service (phone & email)', email: true,
    grid: [{n: 'OJT 1週目（電話・配送と返品だけ）', hrs: 4, cnt: 40, gap: 10}, {n: 'OJT 2週目（電話＋メール）', hrs: 5, cnt: 55, gap: 7}, {n: '修了判定（ポリシーの確認テスト合格）', hrs: 6, cnt: 70, gap: 7}, {n: '延長', hrs: 6, cnt: 70, gap: 7}],
    lbl: {gH: [['応対時間/日', 'Hrs/day'], ['件数（電話＋メール）', 'Contacts (phone + email)'], ['品質差の上限', 'Max gap']], gNote: ['段階ごとに、1日の応対時間・件数（電話とメールの合計）・既存メンバーとの品質差の上限を決めます。修了判定では、返品・返金・補償のポリシーの確認テストも合格にします。', 'Per phase: daily handling hours, contacts (phone + email) and the max quality gap vs tenured staff. Graduation also requires passing the return / refund / compensation policy quiz.']},
    rmapAdd: [
      {ph: 30, ja: 'メールの受付から返信までの期限と、期限切れの件数を毎日見る', en: 'Track the email reply deadline and overdue count daily'},
      {ph: 60, ja: '返品・返金・補償の条件を1か所にまとめ、変更を当日共有する', en: 'One source for return, refund and compensation rules, shared the day they change'},
      {ph: 60, ja: 'メールのテンプレートを、結論先頭・手順番号・期日の型にそろえる', en: 'Email templates: answer first, numbered steps, dates'},
      {ph: 90, ja: '生成AIによるメールの下書きを1チームで試験導入する', en: 'Pilot generative-AI email drafts with one team'}], head: ['sl', 'erl', 'aht', 'fcr', 'csat', 'attr'],
    th: {aht: {dir: 'rel', good: 15, warn: 30}},
    tgt: {sl: 80, aban: 5, aht: 7, fcr: 70, rcr: 15, tr: 5, csat: 75, occ: 85, adh: 90, abs: 5, attr: 35, ret90: 80, sme: 5, hold: 60, erl: 90, bl: 20},
    lever: ALEX_LEVER,
    reasons: [
      ['配送状況・遅れ（追跡）', 26, 5, true, 'notify'], ['未着・配達済みなのに届かない', 9, 8, true, 'assist'], ['返品・返金（手続き・返金の時期）', 20, 7, false, 'genai'],
      ['商品の不足・違う商品・破損・品質', 12, 8, true, 'assist'], ['注文のキャンセル・変更', 8, 5, false, 'bot'], ['支払い・不明な請求・Temuクレジット・クーポン', 10, 7, false, 'assist'],
      ['差額返金・遅配補償', 5, 6, false, 'faq'], ['アカウント・ログイン・個人情報', 5, 6, false, 'genai'], ['不審なメール・SMS・電話の確認', 2, 6, false, 'faq'], ['苦情', 3, 12, false, 'none']],
    note: '越境ECは配送日数が長く「いまどこにあるか」が最多。返品は購入から90日以内・1注文の初回は無料（同じ注文の2回目以降は送料500円）など、ポリシーを正確に案内する（2026年12月時点の公開情報。差額返金・遅配補償の条件も含め、台本に入れる前に最新の公式ヘルプで確認）。メールは件数と期限内返信率を電話とは別に管理する。', noteEn: 'Cross-border delivery takes long, so "where is my parcel" is the top contact. Explain policies exactly, e.g. returns within 90 days of purchase, the first return per order free (later returns on the same order ¥500 shipping) — public information as of December 2026; check the latest official help, including price adjustment and late-delivery credit terms, before putting it in a script. Track email volume and replies within the deadline separately from phone.',
    ai: '越境ECのTemuの日本向けカスタマーサービス。窓口は電話とメール。問い合わせは配送状況・遅れ、未着、返品・返金、商品の不足や破損、支払い・不明な請求・Temuクレジット、差額返金・遅配補償、アカウント、不審なメールやSMSの確認が中心。返品・返金・差額返金・遅配補償にはTemuの公式ポリシーがあり、条件は変わることがあるので、案内文や台本は最新の公式ヘルプに合わせる前提で書く。メールは期限内返信率と期限切れの未返信件数で管理し、電話のサービスレベルとは別に要員を見積もる。なりすましの詐欺メール・SMSへの注意喚起も応対の一部。'},
  gen: {ja: '汎用', en: 'General', th: {},
    tgt: {sl: 80, aban: 3, aht: 8, fcr: 80, rcr: 10, tr: 5, csat: 85, occ: 85, adh: 90, abs: 5, attr: 25, ret90: 85, sme: 5},
    reasons: [['状況確認', 20, 6, true, 'notify'], ['手続き・変更', 25, 8, false, 'ivr'], ['問い合わせ・相談', 30, 10, false, 'assist'], ['不具合・苦情', 15, 13, false, 'none'], ['その他', 10, 8, false, 'none']]}
};
const leverOf = (key, c) => { const b = LEVERS[key] || LEVERS.none, o = (TPL[c?.industry]?.lever || {})[key]; return Object.assign({}, b, o || {}); };

const DEMO_SHIFTS = `name,date,start,end,break_min
佐藤,2027-01-04,09:00,18:00,60
佐藤,2027-01-05,09:00,18:00,60
佐藤,2027-01-06,09:00,20:30,60
佐藤,2027-01-07,09:00,18:00,60
佐藤,2027-01-08,09:00,18:00,60
佐藤,2027-01-09,09:00,18:00,60
佐藤,2027-01-10,09:00,18:00,60
佐藤,2027-01-11,09:00,18:00,60
鈴木,2027-01-04,10:00,17:30,30
鈴木,2027-01-05,13:00,22:00,60
鈴木,2027-01-06,08:00,17:00,60
鈴木,2027-01-08,09:00,18:00,60
高橋,2027-01-04,09:00,15:30,0
高橋,2027-01-05,09:00,18:00,45
高橋,2027-01-06,09:00,18:00,60`;

/* English names for the template reasons and lists (shown in English mode; the stored names stay as entered) */
const RN_EN = {'給付金・保険金の請求': 'Benefit & claim requests', '契約内容の確認': 'Policy questions', '住所・名義などの変更': 'Address / name changes', '保険料の支払い': 'Premium payments', '解約・減額': 'Cancellation / reduction',
  '書類の再送・届かない（状況確認を含む）': 'Document resends / not received (incl. status)', '見直しの相談': 'Coverage review', '苦情': 'Complaints', '配送・状況確認': 'Delivery & status', '注文の変更・キャンセル': 'Order changes & cancellations',
  '返品・返金': 'Returns & refunds', '商品の使い方・仕様': 'Product use & specs', '支払い・請求': 'Payments & billing', '不具合・初期不良': 'Defects / DOA', 'ログイン・アカウント': 'Login & account', '使い方': 'How-to',
  '不具合・障害': 'Bugs & outages', '請求・契約': 'Billing & contract', '設定・連携': 'Setup & integrations', '解約': 'Cancellation', '不在・留守番電話': 'No answer / voicemail', '番号が使われていない・誤り': 'Invalid / wrong number',
  '本人以外が出た（家族・受付）': 'Someone else answered (family, front desk)', '断られた（関心なし・時間がない）': 'Declined (not interested / no time)', '検討中・かけ直しの約束': 'Considering / callback promised',
  'アポ獲得（宿泊体験＋説明会）': 'Appointment booked (stay + presentation)', '架電停止の依頼・苦情': 'Stop-call request / complaint', '折り返し・問い合わせの受電': 'Callbacks & inbound inquiries',
  '外部リスト（コールド）': 'External list (cold)', '資料請求・Web問い合わせ': 'Brochure / web inquiries', '宿泊者・ホテル会員': 'Hotel guests & members', '配送状況・遅れ（追跡）': 'Delivery status & delays (tracking)',
  '未着・配達済みなのに届かない': 'Missing / delivered but not received', '返品・返金（手続き・返金の時期）': 'Returns & refunds (process, timing)', '商品の不足・違う商品・破損・品質': 'Missing parts, wrong item, damage, quality',
  '注文のキャンセル・変更': 'Order cancellations & changes', '支払い・不明な請求・Temuクレジット・クーポン': 'Payments, unknown charges, Temu credit, coupons', '差額返金・遅配補償': 'Price adjustment & late-delivery credit',
  'アカウント・ログイン・個人情報': 'Account, login & personal data', '不審なメール・SMS・電話の確認': 'Checking suspicious emails, texts or calls', '状況確認': 'Status checks', '手続き・変更': 'Procedures & changes',
  '問い合わせ・相談': 'Questions & advice', '不具合・苦情': 'Defects & complaints', 'その他': 'Other', 'その他（VOCで分類できない）': 'Other (unclassified in VOC)'};
function blankCase(ind = 'gen') {
  const T = TPL[ind] || TPL.gen;
  return {
    id: uid(), name: '', industry: ind, demo: false, created: Date.now(), updated: Date.now(), start: today(),
    seats: null, hc: null, hours: T.hours || '9:00-18:00', temp: false,
    kpi: {base: {}, cur: {}, tgt: clone(T.tgt)},
    vol: {month: null, agents: null, days: 21, shrink: 30, occT: 85, hpf: 160, fte: 300000, slSec: 20},
    rmap: {}, notes: '', itv: '',
    ob: {deal: 3000000, stay: 40000, other: 0, lists: (T.lists || []).map(l => ({n: l[0], sh: l[1], rpc: l[2], conv: l[3], show: l[4]})), tgtA: null, appt: null, dials: null, conn: null, rpc: null, login: null, plan: null, slot: '15:00', log: []},
    reasons: {scn: 1, rows: T.reasons.map(r => ({n: r[0], sh: r[1], aht: r[2], fd: r[3], lv: r[4], dfl: null, cut: null})), inv: {}},
    rta: {cur: {slot: '10:30', fc: null, act: null, plan: null, login: null, avail: null, q: null, wait: null, slI: null, acw: null}, log: []},
    ppl: {tab: 'train', grid: clone(T.grid || PB_DEFAULT.grid), batches: [], why: [], cost: {hc: null, attr: null, rec: 400000, wk: 2, wage: 1580, trn: 30, trnRate: 3000, ramp: 3, loss: 35, vac: 50000}, shifts: '', vari: false, mlim: 45},
    bpo: {ft: null, fte: 300000, svr: 10, svc: 400000, fac: 40000, seats: null, hr: 2200, hrs: 160, seat: 350000, cpc: 400, vol: null, evol: null, ecpc: 300, mgmt: 0, init: 2000000, part: 15,
      sla: {}, vend: [{n: 'A社', s: [3, 3, 3, 3, 3]}, {n: 'B社', s: [3, 3, 3, 3, 3]}, {n: 'C社', s: [3, 3, 3, 3, 3]}]},
    imp: {metric: 'sl', start: 8, win: 8, data: {}},
    rep: {type: 'qbr', period: '', org: '', hi: '', lo: '', plan: '', eng: '', risks: '', exec: ''},
    pm: {tasks: [], roles: [], raci: {}},
    sum: {}
  };
}

function demoCase() {
  const c = blankCase('ins');
  Object.assign(c, {name: 'X生命保険（架空）', demo: true, seats: 60, hc: 75, hours: '9:00-18:00', temp: true});
  const d = new Date(); d.setDate(d.getDate() - 38); c.start = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  c.kpi.base = {sl: 48, aban: 16, aht: 11.8, fcr: 62, rcr: 24, tr: 14, csat: 66, occ: 92, adh: 78, abs: 9, attr: 52, ret90: 64, sme: 12, tqbq: 15, qacs: .22, hold: 140};
  c.kpi.cur = {sl: 63, aban: 9.5, aht: 10.6, fcr: 67, rcr: 20, tr: 12, csat: 71, occ: 89, adh: 84, abs: 7.5, attr: 48, ret90: 70, sme: 9, tqbq: 12, qacs: .31, hold: 110};
  c.vol = {month: 42000, agents: 68, days: 21, shrink: 30, occT: 85, hpf: 160, fte: 300000, slSec: 20};
  c.rmap = {0: true, 1: true, 2: true, 3: true, 4: true, 6: true};
  c.notes = 'センター長より：1年で人件費20%削減。AIの活用も含めて提案してほしい。社内に運営の経験者がいない。シフトはExcel、研修は商品資料の読み合わせが中心。';
  c.itv = '【SV・Aさん】請求の電話は本人確認と書類の説明で15分を超えることが多い。査定部門に確認すると保留が長くなる。\n【オペレーター・Bさん】「書類が届かない」「いつ振り込まれるか」の電話が1日中ある。答えはシステムを見ればわかるが、画面の行き来が多い。\n【新人・Cさん】研修は資料の読み合わせだけで、いきなり電話に出た。お客さまが入院や家族の死亡の話をすると、どう返していいかわからない。\n【センター長】昼の12〜13時と月曜午前に電話がつながらないと苦情が来る。';
  const rta = c.rta.cur; Object.assign(rta, {slot: '10:30', fc: 170, act: 205, plan: 52, login: 46, avail: 2, q: 24, wait: 185, slI: 41, acw: 5});
  c.rta.log = [{t: '09:30', fc: 150, act: 158, login: 47, q: 6, slI: 72, lv: 'warn'}, {t: '10:00', fc: 165, act: 189, login: 46, q: 15, slI: 55, lv: 'bad'}];
  c.ppl.batches = [{n: '第1期', hired: 12, active: 7, fpy: 4, spy: 2}, {n: '第2期', hired: 10, active: 6, fpy: 3, spy: 2}, {n: '第3期', hired: 14, active: 11, fpy: 8, spy: 2}, {n: '第4期', hired: 9, active: 8, fpy: 6, spy: 1}];
  c.ppl.why = [{n: 'より良い機会', c: 6}, {n: '業務の難しさ', c: 5}, {n: 'お客さまの病気・死亡の話がつらい', c: 3}, {n: 'シフト・働き方', c: 2}, {n: '健康', c: 2}, {n: '家庭の事情', c: 1}];
  Object.assign(c.ppl.cost, {hc: 68, attr: 52});
  c.ppl.shifts = DEMO_SHIFTS;
  Object.assign(c.bpo, {ft: 53, seats: 45, vol: 35700});
  c.bpo.vend = [{n: 'A社（大手BPO）', s: [4, 4, 4, 3, 3]}, {n: 'B社（地方拠点）', s: [3, 3, 3, 5, 3]}, {n: 'C社（保険特化）', s: [5, 4, 4, 2, 4]}];
  const wk = i => 'W' + String(i + 1).padStart(2, '0');
  const sl = [47, 49, 46, 50, 48, 45, 51, 48, 55, 58, 61, 63, 66, 68, 71, 73], aht = [11.9, 11.7, 12.0, 11.8, 11.6, 11.9, 11.7, 11.8, 11.4, 11.1, 10.9, 10.6, 10.3, 10.1, 9.9, 9.6];
  const slp = [48, 50, 47, 49, 47, 46, 50, 49, 60, 64, 67, 70, 72, 74, 76, 78], slc = [46, 48, 45, 50, 49, 44, 51, 47, 52, 54, 56, 57, 60, 62, 65, 67];
  c.imp.data.sl = sl.map((v, i) => ({w: wk(i), v, p: slp[i], c: slc[i], note: i === 8 ? '新シフト開始' : ''}));
  c.imp.data.aht = aht.map((v, i) => ({w: wk(i), v, note: i === 11 ? 'AI要約の試験導入（1チーム）' : ''}));
  Object.assign(c.rep, {period: '開設4〜5か月目', org: 'センター長 1名\nSV 6名（1チーム約11名）\nオペレーター 68名（契約社員・派遣）\nAlex CX Advisory（改善支援・オンサイト週3日）',
    risks: '・昼休み帯と月曜午前の人員不足（スプリットシフトで対応中）\n・新人の早期離職（研修の作り直しで対応）\n・査定部門への確認で保留が長い（確認窓口の一本化を交渉中）',
    eng: '月1回のチーム表彰（計画外の欠勤が少ないチーム）を開始。つらい応対の後に相談できる「話せる時間」を週2回設定。'});
  if (typeof pmDemo === 'function') pmDemo(c);
  return c;
}

/* ---- demo cases for the outbound timeshare and cross-border e-commerce (Temu-type) templates; all fictional ---- */
const DEMO_SHIFTS_OB = `name,date,start,end,break_min
青木,2027-01-04,11:00,20:00,60
青木,2027-01-05,11:00,20:00,60
青木,2027-01-06,11:00,21:30,60
青木,2027-01-07,11:00,20:00,60
青木,2027-01-08,11:00,20:00,60
青木,2027-01-09,11:00,20:00,60
青木,2027-01-10,11:00,20:00,60
石井,2027-01-04,12:00,18:30,30
石井,2027-01-05,14:00,22:30,60
石井,2027-01-06,11:00,20:00,60
石井,2027-01-08,11:00,20:00,60
上田,2027-01-04,11:00,17:30,0
上田,2027-01-05,11:00,20:00,45
上田,2027-01-06,13:00,20:00,60`;
const demoStart = (days = 38) => { const d = new Date(); d.setDate(d.getDate() - days); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const demoWk = i => 'W' + String(i + 1).padStart(2, '0');
function demoCaseOb(id) {
  const c = blankCase('tsob');
  Object.assign(c, {id: id || c.id, demoV: 2, name: 'Yホテルズ バケーションクラブ（架空）', demo: true, seats: 40, hc: 48, hours: '11:00-20:00', temp: false, start: demoStart()});
  c.kpi.base = {dph: 16.5, conn: 25, rpc: 14.5, conv: 8.2, show: 57, close: 10.5, cpa: 12500, aht: 5.4, cmpl: 2.8, qa: 89, occ: 76, adh: 79, abs: 9, attr: 62, ret90: 55, sme: 11};
  c.kpi.cur = {dph: 21.8, conn: 28.5, rpc: 17.6, conv: 10.4, show: 65, close: 12.8, cpa: 8800, aht: 5.1, cmpl: 1.5, qa: 95.2, occ: 83, adh: 86, abs: 6.8, attr: 54, ret90: 66, sme: 8};
  c.vol = {month: 98000, agents: 38, days: 22, shrink: 25, occT: 85, hpf: 160, fte: 350000, slSec: 20};
  Object.assign(c.ob, {deal: 2800000, stay: 45000, other: 3500000, close: null,
    lists: [{n: '外部リスト（コールド）', sh: 45, rpc: 9, conv: 5, show: 48}, {n: '資料請求・Web問い合わせ', sh: 35, rpc: 27, conv: 13, show: 66}, {n: '宿泊者・ホテル会員', sh: 20, rpc: 22, conv: 12, show: 72}],
    slot: '16:00', tgtA: 88, appt: 41, dials: 3400, conn: 985, rpc: 578, login: 33, plan: 37,
    log: [{t: '13:00', dials: 1350, rpc: 228, appt: 17, tgtA: 88, login: 31, lv: 'warn'}, {t: '14:30', dials: 2380, rpc: 401, appt: 29, tgtA: 88, login: 34, lv: 'warn'}]});
  c.rmap = {0: true, 1: true, 2: true, 3: true, 4: true, 6: true};
  c.notes = 'クライアント（バケーションクラブ営業本部）より：1アポあたりの費用が上がり、来場率が57%まで下がった。法務から「架電停止の依頼と苦情が増えている」と指摘があった。来期は外部リストの購入を減らしたい。CRMはSalesforce、発信は手動。';
  c.itv = '【SV・Aさん】夕方18時以降のほうが本人につながるのに、シフトは11〜18時が中心。\n【オペレーター・Bさん】外部リストは番号違いが多く、「どこで番号を知ったのか」と聞かれることも多い。答え方が決まっていない。\n【新人・Cさん】断られたあとに「もう一押し」と言われるが、強引に感じてつらい。\n【QA・Dさん】名乗りと勧誘目的の明示が抜ける通話が月に数件ある。録音の確認は週10件だけ。\n【マネージャー・Eさん】アポ数で評価しているので、来場しないアポが混ざる。';
  c.ppl.batches = [{n: '第1期', hired: 14, active: 6, fpy: 3, spy: 2}, {n: '第2期', hired: 12, active: 7, fpy: 4, spy: 2}, {n: '第3期', hired: 15, active: 10, fpy: 7, spy: 2}, {n: '第4期', hired: 10, active: 9, fpy: 6, spy: 1}];
  c.ppl.why = [{n: '断られ続けるのがつらい', c: 7}, {n: 'アポのノルマ・評価', c: 5}, {n: 'より良い機会', c: 4}, {n: '夜のシフト', c: 3}, {n: '苦情・強い言葉', c: 2}, {n: '家庭の事情', c: 1}];
  Object.assign(c.ppl.cost, {hc: 38, attr: 54, wage: 1650});
  c.ppl.shifts = DEMO_SHIFTS_OB;
  Object.assign(c.bpo, {ft: 36, fte: 350000, seats: 34, vol: 1900, cpc: 9000});
  c.bpo.vend = [{n: 'A社（大手テレマーケティング）', s: [4, 3, 4, 3, 3]}, {n: 'B社（成果報酬型）', s: [3, 4, 2, 4, 3]}, {n: 'C社（リゾート・旅行に強い）', s: [4, 4, 4, 2, 4]}];
  const show = [56, 58, 55, 57, 56, 58, 57, 55, 60, 62, 63, 64, 66, 65, 67, 68], shp = [57, 58, 56, 57, 55, 58, 58, 56, 64, 67, 69, 70, 72, 72, 74, 75], shc = [55, 57, 54, 56, 57, 57, 56, 54, 56, 57, 57, 58, 59, 58, 60, 60];
  const conv = [8.1, 8.4, 8.0, 8.3, 8.2, 8.5, 8.1, 8.3, 8.9, 9.4, 9.8, 10.1, 10.3, 10.4, 10.6, 10.5], cmpl = [2.9, 2.7, 3.0, 2.8, 2.9, 2.6, 2.8, 2.7, 2.2, 1.9, 1.7, 1.6, 1.5, 1.4, 1.5, 1.3];
  c.imp = {metric: 'show', start: 8, win: 8, data: {
    show: show.map((v, i) => ({w: demoWk(i), v, p: shp[i], c: shc[i], note: i === 8 ? '来場前の確認連絡を開始（2チーム）' : ''})),
    conv: conv.map((v, i) => ({w: demoWk(i), v, note: i === 8 ? '断り文句のロールプレイ開始' : ''})),
    cmpl: cmpl.map((v, i) => ({w: demoWk(i), v, note: i === 8 ? '架電禁止リストの即日反映を開始' : ''}))}};
  Object.assign(c.rep, {period: '支援開始から2か月目', org: 'バケーションクラブ営業本部長 1名\nアウトバウンドSV 4名（1チーム約10名）\nオペレーター 38名（契約社員・パート）\n品質管理（QA）1名\nAlex CX Advisory（改善支援・週2日オンサイト）',
    risks: '・外部リストの入手元と利用目的の確認が終わっていない（法務と確認中）\n・夕方の人員不足（シフトの組み替えを準備中）\n・来場率の改善が一部のチームにとどまっている',
    eng: '上位者の通話を毎朝1本共有。断られ続ける負担を減らすため、1時間ごとの小休憩を導入。'});
  if (typeof pmDemo === 'function') pmDemo(c);
  return c;
}
function demoCaseTemu(id) {
  const c = blankCase('temu');
  Object.assign(c, {id: id || c.id, demoV: 2, name: 'T社 越境ECマーケットプレイス（架空）', demo: true, seats: 70, hc: 86, hours: '9:00-20:00', temp: true, start: demoStart()});
  c.kpi.base = {sl: 52, aban: 14, aht: 7.4, fcr: 58, rcr: 26, tr: 11, csat: 63, occ: 90, adh: 80, abs: 8, attr: 48, ret90: 66, sme: 10, tqbq: 14, qacs: .2, hold: 95, erl: 71, bl: 640};
  c.kpi.cur = {sl: 68, aban: 8.5, aht: 6.9, fcr: 64, rcr: 21, tr: 9, csat: 69, occ: 87, adh: 85, abs: 6.9, attr: 44, ret90: 72, sme: 8, tqbq: 11, qacs: .29, hold: 80, erl: 84, bl: 180};
  c.vol = {month: 46000, agents: 74, days: 22, shrink: 30, occT: 85, hpf: 160, fte: 300000, slSec: 20};
  c.rmap = {0: true, 1: true, 2: true, 3: true, 4: true, 6: true};
  c.notes = 'クライアント（CS部門長）より：セールの翌週に配送の問い合わせが急増し、電話がつながらない。メールの未返信が600件を超えた。返品・返金の案内が人によって違うという苦情がある。生成AIでメールの下書きを作りたい。';
  c.itv = '【SV・Aさん】セールの翌週は「いつ届くか」の電話が倍になる。追跡画面を見れば分かる内容がほとんど。\n【オペレーター・Bさん】返品の条件（期限・送料）が変わったことを、お客さまから聞いて知ることがある。\n【メール担当・Cさん】1件に何往復もかかる。テンプレートが古い。\n【新人・Dさん】「配達済みなのに届かない」の調査の進め方が人によって違う。\n【QA・Eさん】不審なSMSの問い合わせに、公式の確認方法を案内できていない人がいる。';
  Object.assign(c.rta.cur, {slot: '11:00', fc: 210, act: 248, plan: 58, login: 52, avail: 1, q: 31, wait: 165, slI: 44, acw: 6, mq: 420, mOver: 60, mIn: 75, mAg: 8, mAht: 7});
  c.rta.log = [{t: '10:00', fc: 190, act: 205, login: 50, q: 12, slI: 66, lv: 'warn'}, {t: '10:30', fc: 200, act: 236, login: 51, q: 22, slI: 51, lv: 'bad'}];
  c.ppl.batches = [{n: '第1期', hired: 16, active: 10, fpy: 6, spy: 3}, {n: '第2期', hired: 12, active: 8, fpy: 5, spy: 2}, {n: '第3期', hired: 18, active: 15, fpy: 10, spy: 3}, {n: '第4期', hired: 14, active: 13, fpy: 9, spy: 2}];
  c.ppl.why = [{n: '問い合わせの多さ・忙しさ', c: 6}, {n: '苦情・強い言葉', c: 4}, {n: 'より良い機会', c: 4}, {n: 'ポリシーの変更が多い', c: 3}, {n: 'シフト・働き方', c: 2}, {n: '家庭の事情', c: 1}];
  Object.assign(c.ppl.cost, {hc: 74, attr: 44});
  c.ppl.shifts = DEMO_SHIFTS;
  Object.assign(c.bpo, {ft: 60, seats: 55, vol: 25000, evol: 14000, ecpc: 300});
  c.bpo.vend = [{n: 'A社（大手BPO）', s: [4, 4, 4, 3, 3]}, {n: 'B社（多言語に強い）', s: [3, 3, 4, 4, 3]}, {n: 'C社（EC特化）', s: [5, 4, 3, 3, 4]}];
  const sl = [51, 53, 50, 52, 49, 54, 52, 50, 57, 60, 62, 64, 66, 67, 69, 70], slp = [52, 54, 51, 52, 50, 55, 53, 51, 62, 66, 69, 71, 73, 74, 76, 77], slc = [50, 52, 49, 51, 48, 53, 51, 49, 52, 54, 55, 57, 58, 59, 61, 62];
  const erl = [70, 72, 69, 71, 70, 73, 72, 71, 76, 79, 82, 84, 85, 86, 87, 88], bl = [620, 650, 700, 640, 610, 680, 660, 640, 520, 430, 350, 300, 250, 210, 190, 170], aht = [7.5, 7.4, 7.6, 7.4, 7.3, 7.5, 7.4, 7.4, 7.2, 7.1, 7.0, 6.9, 6.9, 6.8, 6.8, 6.7];
  c.imp = {metric: 'erl', start: 8, win: 8, data: {
    sl: sl.map((v, i) => ({w: demoWk(i), v, p: slp[i], c: slc[i], note: i === 8 ? '配送の先回り通知を開始（一部の注文）' : ''})),
    erl: erl.map((v, i) => ({w: demoWk(i), v, note: i === 8 ? 'メールのテンプレート刷新と期限管理を開始' : ''})),
    bl: bl.map((v, i) => ({w: demoWk(i), v, note: i === 8 ? 'メールのテンプレート刷新と期限管理を開始' : ''})),
    aht: aht.map((v, i) => ({w: demoWk(i), v, note: i === 11 ? '返品・返金の条件を1か所に集約' : ''}))}};
  Object.assign(c.rep, {period: '支援開始から2か月目', org: 'CS部門長 1名\nSV 7名（電話5チーム・メール2チーム）\nオペレーター 74名（派遣・契約社員）\nナレッジ担当 1名\nAlex CX Advisory（改善支援・週2日オンサイト）',
    risks: '・セール期の呼量の急増（先回り通知の対象拡大で対応予定）\n・ポリシー変更の現場への伝達の遅れ（変更日の確認テストを準備中）\n・メール担当の採用の遅れ',
    eng: 'ポリシーが変わった日に5分の確認テストを開始。強い苦情のあとにSVと話せる時間を設定。'});
  if (typeof pmDemo === 'function') pmDemo(c);
  return c;
}
/* the demo to add for each industry; the insurance demo is the default */
const DEMO_BY_IND = {ins: () => demoCase(), tsob: () => demoCaseOb(), temu: () => demoCaseTemu()};
