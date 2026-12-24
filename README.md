# CX Advisory Suite — GitHub / Vercel版

コールセンター・カスタマーサービス改善のコンサルティング用ワークスペースです。
案件ハブ、診断、改善設計、要員・シフト、研修、トークスクリプト、呼量削減とAI自動化のROI、委託比較、当日運用、人材・労務、タスク・スケジュール・RACI、効果測定、QBRレポート、プレイブック、検索、利用規約、保守を1つのサイトにまとめています。

claude.ai の中だけで動いていた版を、claude.ai なしで動くように作り替えたものです。5つのツール（診断ワークベンチ、センター課題ナビ、WFMプランナー、エージェントトレーニング、トークスクリプト）は同じサイトの `/tools/` 以下に入っていて、スイートと案件の情報をやり取りします。

## 最短で動かす（設定なし）

```bash
npm ci
npm test
npm run dev
```

http://127.0.0.1:4173 を開きます。設定がなくても、計算・保存（このブラウザの中）・レポート・バックアップはすべて使えます。AIとクラウド保存だけが「未設定」と表示されます。

## Vercel で公開する

GitHub の main に push すると、Vercel が自動でビルドして本番に出します（`vercel.json` で設定済み：ビルドは `npm run build`、出力は `dist`）。
AIやクラウド保存を使うときだけ、Vercel の Environment Variables に値を入れて再デプロイします。手順は [docs/01_環境構築手順書.md](docs/01_環境構築手順書.md)。

| 使いたい機能 | Vercel に入れる環境変数 |
|---|---|
| AI（アクセスコード方式） | `AI_GATEWAY_API_KEY`、`AI_GATEWAY_MODEL`、`AI_ACCESS_CODE`（8文字以上） |
| AI（ログインした人だけ） | 上の2つ＋`SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY`、`AI_ALLOWED_USER_IDS` |
| クラウド保存（別の端末と共有） | `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY`（＋`database/01_schema.sql` を実行） |

## フォルダ構成（Eclipse の Java Web プロジェクトとの対応）

```
src/main/webapp/            ← Eclipse の WebContent / webapp と同じ役割（画面側）
  index.html                ← スイートの画面（JSPに当たる）
  css/  images/
  js/controllers/           ← 画面遷移と起動（Servletのコントローラーに当たる）
  js/models/                ← データ、計算の基準、保存（Model）
  js/views/                 ← 各画面（JSPに当たる）
  js/services/              ← AI、ツール連携、検索、CSV取り込み、規約・保守、プラットフォーム接続
  tools/                    ← 5つのツール（同じサイトの別ページ）
api/ai.js                   ← Vercel Function（/api/ai の入口）
server/controllers|models|services/  ← サーバー側のMVC（AIの呼び出しと利用者の確認）
database/                   ← Supabase用のSQL、項目定義、架空のサンプル案件
scripts/                    ← ビルドとローカルサーバー
tests/                      ← 計算・取り込み・サーバー・ビルドのテスト（npm test）
docs/                       ← 手順書
```

詳しくは [docs/02_構成とMVC対応.md](docs/02_構成とMVC対応.md)。

## ドキュメント

- [01 環境構築手順書](docs/01_環境構築手順書.md) — Vercel、AI Gateway、Supabase の設定
- [02 構成とMVC対応](docs/02_構成とMVC対応.md) — ファイルの役割、データの流れ、ツール連携
- [03 運用と保守](docs/03_運用と保守.md) — 更新、テスト、ロールバック、不具合の直し方
- [04 セキュリティとデータ](docs/04_セキュリティとデータ.md) — 鍵の扱い、個人情報、公開リポジトリの注意

## 大事な注意

- **このリポジトリが Public だと、プレイブック（判定基準・打ち手・改善実績・研修の知見）とコードが誰でも読めます。** Vercel は Private リポジトリでも同じように動くので、Private にすることをおすすめします（GitHub の Settings → General → Danger Zone → Change visibility）。
- APIキー・アクセスコードは Vercel の環境変数にだけ入れ、Git にはコミットしないでください（`.env.local` は `.gitignore` 済み）。
- 実在の顧客名・個人情報は入れないでください。サンプルはすべて架空です。
- 試算は保証ではありません。シフトの法令チェックは参考情報です（利用規約 第9条・第10条）。
