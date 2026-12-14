# タイムカード

Cloudflare Pages + Pages Functions + D1 で動く、シンプルな勤怠打刻アプリです。

- **打刻画面 `/`**：スタッフを選んで「出勤」「退勤」。時刻（サーバー時刻）と位置情報を記録します。
  位置情報が取れない場合は、確認のうえ位置情報なしで記録できます。
- **管理画面 `/admin.html`**：パスワードでログイン。
  - 月次集計（スタッフごとの出勤日数・勤務時間、明細、出退勤位置の地図リンク）
  - 打刻の修正・削除・手動追加（打刻忘れ対応）
  - CSV ダウンロード（Excel で開けます）
  - スタッフの追加・名前変更・無効化

集計は日本時間で、出勤した日の属する月に入ります。休憩時間は差し引きません。

## ローカルで動かす

```sh
npm install
npm run db:migrate:local
echo "ADMIN_PASSWORD=好きなパスワード" > .dev.vars
npm run dev            # http://localhost:8788
```

## 本番（Cloudflare Pages）へ公開

```sh
npx wrangler login
npx wrangler d1 create timecard-db        # 表示された database_id を wrangler.toml に貼る
npm run db:migrate:remote
npx wrangler pages project create timecard --production-branch main
npm run deploy
npx wrangler pages secret put ADMIN_PASSWORD --project-name timecard   # 管理者パスワードを入力
npm run deploy                             # シークレット反映のため再デプロイ
```

公開後 `https://timecard.pages.dev`（またはプロジェクト名に応じた URL）で使えます。
位置情報は HTTPS でのみ取得できます（pages.dev は HTTPS なので問題ありません）。

## 自動デプロイ（GitHub Actions）

`main` に push すると `.github/workflows/deploy.yml` が D1 マイグレーション適用 → Pages デプロイを行います。
事前に以下が必要です（未設定の間はデプロイをスキップします）。

1. 上の「本番へ公開」の手順で D1 と Pages プロジェクトを作成し、`database_id` を wrangler.toml に反映して push
2. Cloudflare で API トークンを作成（権限：**アカウント → D1：編集**、**アカウント → Cloudflare Pages：編集**）
3. GitHub リポジトリの Settings → Secrets and variables → Actions に登録
   - `CLOUDFLARE_API_TOKEN`：作成したトークン
   - `CLOUDFLARE_ACCOUNT_ID`：Cloudflare のアカウント ID

`ADMIN_PASSWORD` は Cloudflare 側（`wrangler pages secret put`）に保存されるので、GitHub には登録不要です。

## 構成

| パス | 内容 |
| --- | --- |
| `public/` | 画面（打刻 `index.html` / 管理 `admin.html`） |
| `functions/api/staff.ts`, `clock.ts` | 打刻用 API |
| `functions/api/admin/*` | 管理 API（`_middleware.ts` でログイン必須） |
| `lib/` | 共通処理・認証 |
| `migrations/` | D1 のテーブル定義 |
