# CXデスク診断ワークベンチ — GitHub / Vercel版

元のHTML一体型アプリを、Eclipse/Tomcat不要のWebプロジェクトに分割したものです。画面8ステップ、待ち行列計算、成熟度、施策、NPV/ROI/感度分析、提案書自動生成を維持。ブラウザ標準のファイル出力と案件JSONバックアップを追加しました。

## 最短で使う（クラウド設定なし）

1. このZIPを展開。プロジェクトフォルダをVS Code等で開く。
2. Node.js 22をインストール。
3. ターミナルで次を実行。

```bash
npm ci
npm test
npm run dev
```

ブラウザで http://127.0.0.1:4173 を開く。データはブラウザのLocalStorageに保存されます。
静的ファイルは `npm run build` で `dist/` に出力。HTMLを直接ダブルクリックせずHTTP環境で開いてください。

## GitHub → Vercel

GitHubで空のリポジトリを作り、このフォルダの中身をコミット。VercelでGitHubリポジトリをImport。
Framework PresetはOther、Root Directoryはリポジトリのルート。Build Commandは `npm run build`、Output Directoryは `dist`（vercel.jsonで指定済み）。
初期設定なしでも診断・計算・保存・提案書出力が利用可能です。

## 任意機能

- クラウド：Supabaseの認証＋PostgreSQL。現在の案件を手動アップロードし、別端末から取得できます。ローカルとクラウドを勝手に統合しません。
- AI文章リライト：Vercel AI Gatewayを利用するサーバー関数を設定可能。費用、機密情報、利用許可を確認後に使います。未設定でも数値・提案書は自動生成。
- 構築手順：[docs/01_環境構築手順書.md](docs/01_環境構築手順書.md)
- 構成と仕様：[docs/02_システム設計.md](docs/02_システム設計.md)
- 画面設計：[docs/03_画面設計.md](docs/03_画面設計.md)
- テーブル定義・リリースチェック：[docs/04_DB設計とテスト.md](docs/04_DB設計とテスト.md)
- DB構築SQL、項目定義、サンプルJSON：[database/](database/)

## 注意

公開デモには架空の情報だけを使ってください。本番データは公開GitHubに入れないでください。環境変数はVercelの設定に保存し、Gitにコミットしないこと。LocalStorageは暗号化された企業向け保管庫ではありません。
