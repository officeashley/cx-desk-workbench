# 02 構成とMVC対応

## 全体

```
ブラウザ
 ├─ /index.html（スイート）
 │    ├─ js/services/platform.js … claude.ai の機能を普通のWebの部品で置き換える
 │    ├─ controllers / models / views / services …スイート本体
 │    └─ <iframe src="/tools/xxx/"> … 5つのツール（同じサイト）
 └─ /api/ai（Vercel Function）→ Vercel AI Gateway
                    └─ 任意：Supabase（ログイン確認、クラウド保存）
```

ビルド（`npm run build`）は `src/main/webapp` を `dist/` にコピーし、環境変数から `dist/js/config.js`（公開してよい値だけ）を作ります。フレームワークもnpmの依存もありません。

## Eclipse の Java Web プロジェクトとの対応

| Java（Eclipse / Tomcat） | このリポジトリ | 役割 |
|---|---|---|
| `src/main/webapp/*.jsp` | `src/main/webapp/index.html`、`js/views/*.js` | 画面。各ビューは `reg({id, view(), after(), upd()})` で登録 |
| Servlet（Controller） | `js/controllers/core.js`（画面遷移・描画・共通部品）、`boot.js`（起動） | URLの `#ビュー名` で画面を切り替える |
| Model（JavaBeans、DAO） | `js/models/data.js`（判定基準・プレイブック・テンプレート）、`store.js`（保存・読み込み・移行） | 計算の基準とデータ |
| Service | `js/services/*.js` | AI、ツール連携、検索、CSV取り込み、規約・保守、プラットフォーム接続 |
| `WEB-INF/web.xml` | `vercel.json` | ビルド・ヘッダー・関数の設定 |
| サーバー側の Servlet | `api/ai.js` → `server/controllers/AiController.js` | `/api/ai` の受付、入力チェック |
| サーバー側の Model / Service | `server/models/AuthService.js`、`server/services/aiService.js` | 利用者の確認、AI Gateway の呼び出し |
| MySQL のテーブル | `database/01_schema.sql`（Supabase / PostgreSQL） | クラウド保存（任意） |

## 画面側のファイル

| ファイル | 内容 |
|---|---|
| `controllers/core.js` | 共通関数（`$`、`esc`、`L(日本語, 英語)`）、アーランC、KPI判定、画面一覧（NAV）、描画とエラーの受け止め |
| `controllers/boot.js` | 起動。保存データの読み込み、プレイブックの移行、規約の同意画面、検索の準備 |
| `models/data.js` | 業界テンプレート、KPIの判定基準、打ち手（レバー）と相場、プレイブック初期値、改善実績、研修の知見 |
| `models/store.js` | LocalStorage（`cxs.v1`）、クラウド保存、古い形式からの移行、バックアップ |
| `views/home.js` | 案件ハブ |
| `views/reasons.js` | 呼量削減・AI自動化のROI（「ROIの計算と根拠」カード） |
| `views/rta.js`、`people.js`、`bpo.js`、`impact.js` | 当日運用、人材・労務、委託比較、効果測定 |
| `views/pm.js` | タスク・スケジュール（ガント）・RACI |
| `views/report.js`、`playbook.js` | レポート（QBR）、プレイブック |
| `views/account.js` | クラウド保存のログイン、AIのアクセスコード（「保守・サポート」の中） |
| `services/platform.js` | `window.claude.use(name)` を提供：`sample`→`/api/ai`、`downloads`→普通のダウンロード、`db`/`user`→Supabase、`embed`→iframe連携 |
| `services/embed.js` | 5つのツールの埋め込みと、結果の受け取り |
| `services/search.js` | ヘッダーの検索（`/` または Ctrl+K）。見出し・項目名・タブ・KPI・タスク・プレイブックの行を索引にする |
| `services/sfdc.js` | Salesforce レポートCSVの取り込み（個人情報の列は読まない、担当者名は仮IDに置換） |
| `views/voc.js` | VOC分析：Salesforceのケース（件名・説明）を伏せ字にしてから、用件・不満の種類・防げた問い合わせかに分類。結果を呼量削減・ROI、タスク、FAQ・スクリプト・研修、レポート、効果測定に渡す。集計と下書きは `services/embed.js` 経由でトレーニング（VOCのロールプレイ・研修のテーマ）とトークスクリプト（「顧客の声（VOC）」タブ）にも渡る |
| `services/ops.js` | 利用規約、免責、エラーの記録、復元ポイント、自己診断、不具合報告、更新履歴 |
| `services/ai.js` | AIパネル（プレイブックを前提にした質問） |

読み込み順は `index.html` に書いてあります（config → platform → core → data → store → ops → … → search → boot）。順番を変えると動きません。

## スイートとツールの連携

1. スイートが `<iframe src="/tools/wfm/index.html">` を作る。
2. ツールが読み込まれると、親に `{type:'cx-ready'}` を送る。
3. スイートが案件の情報 `{type:'cx-input', input:{suite:'cx-suite', caseId, case, kpi, vol, lang}}` を送る。
4. ツールで作業すると、ツールが `{type:'cx-emit', msg:{suite:'cx-suite', tool, caseId, data}}` を送り、スイートが案件の `sum` に保存して案件ハブ・レポートに出す。

メッセージは同じサイト（同じ origin）からのものだけ受け取ります。ツールは単独で開いても動きます（その場合は連携なし）。各ツールのデータはそれぞれのブラウザ保存（`wfm-planner-v1` など）に入り、スイートの保存（`cxs.v1`）とは混ざりません。

## AIの流れ

```
スイート（ai.js）→ platform.js の sample(input)
 → POST /api/ai  {input, tier}  ＋ X-Access-Code（方式A）または Bearer トークン（方式B）
 → AiController：方法・設定・利用者・回数・サイズを確認
 → aiService：AI Gateway の chat/completions に model と max_tokens を付けて送る
 ← {text, truncated}
```

## データの保存先

| データ | 保存先 |
|---|---|
| 案件、プレイブック | ブラウザ（`cxs.v1`）。ログインしていれば Supabase の `suite_docs` にも |
| 規約の同意、エラーの記録、復元ポイント | ブラウザ（`cxs.accept`、`cxs.err`、`cxs.snap`） |
| AIのアクセスコード | ブラウザ（`cxs.aicode`） |
| Supabase のログイン | ブラウザ（`cxs.session`） |
| 各ツールのデータ | ブラウザ（ツールごとのキー） |

項目は `database/table_layout.csv` と `payload_layout.csv`、中身の例は `database/sample_case.json`（架空）。
