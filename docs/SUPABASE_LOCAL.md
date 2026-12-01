# ローカル開発環境 (Supabase)

ローカル開発では Supabase CLI + Docker を使用し、リモート DB に接続せずに開発できる。

## セットアップ（初回のみ）

```bash
# Supabase CLI インストール (macOS)
brew install supabase/tap/supabase

# Docker が起動していることを確認
docker info
```

Node は fnm で `.nvmrc` に合わせる。シェルの起動時に `eval "$(fnm env --use-on-cd --shell zsh)"` が要る
（`~/.zshrc` に書く）。無いと `.nvmrc` と違う Node で動く。

> **CLI は v2.108.0 以降が必要。** `config.toml` のメールサーバ設定が `[local_smtp]`（旧 `[inbucket]`）で、
> それより古い CLI はこの名前を読めない。CI は v2.122.1 に固定している（`docs/OPERATIONS.md`）。

## 起動・停止

```bash
# ローカル Supabase 起動
supabase start

# 停止
supabase stop

# 状態確認
supabase status
```

## DB 操作

```bash
# マイグレーション + シード適用（DBリセット）
supabase db reset

# 新しいマイグレーション作成
supabase migration new <migration_name>

# ローカル DB に直接接続
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

## 環境変数

| 環境 | ファイル | 用途 |
|------|----------|------|
| ローカル | `.env.local` | `http://127.0.0.1:54321` を指す |
| 本番 | `.env.production` | リモート Supabase を指す |

## Studio (管理画面)

ローカル起動後、http://127.0.0.1:54323 でアクセス可能。

## 本番マイグレーション

`supabase/migrations/` にファイルを追加して push すると、GitHub Actions が自動でマイグレーションを適用する。
- `develop` ブランチへの push → staging DB に適用
- `main` ブランチへの push → 本番 DB に適用

### 必要な GitHub Secrets

| Secret 名 | 取得方法 |
|-----------|----------|
| `SUPABASE_ACCESS_TOKEN` | [Supabase Dashboard](https://supabase.com/dashboard/account/tokens) → Access Tokens |
| `SUPABASE_PROJECT_REF` | Project Settings → General → Reference ID |

### 手動適用（緊急時）

GitHub Actions が設定されていない場合や緊急時は、Supabase Dashboard の **SQL Editor** で直接実行する。

## ローカル開発の注意点

### レシピ追加には `dev-user-001` の users 行が必要

`supabase/seed.sql` で投入される。無いとレシピ作成が失敗するので、
その場合は `npx supabase db reset` で seed を再投入する。

### pull したマイグレーションはローカルに自動では当たらない

develop を取り込んでも、ローカル DB は古い定義のまま動き続ける。**エラーにならず、黙って古い挙動になる**ので
原因に気付きにくい（#176 の実例: `20260923000000_set_note_image_url.sql` が未適用で、ノートを作っても
`recipes.image_url` が空のままだった。RPC が古い定義のまま置き換わっていなかったため）。

```bash
supabase migration up   # 未適用分だけ当てる。手で入れたデータは残る
```

`supabase db reset` でも揃うが、seed 以外のデータ（`npm run seed:dev` で入れたもの等）は消える。

### `supabase gen types` の出力は、今の `database.ts` と書式が違う

`supabase gen types typescript --local` は、整形されていない書式で出力する。生成器が新しく、`ComputedFields` や `NonNullable<Json>` も混ざる。
中身は正しいが、上書きすると全行が差分になり、壊れたように見える（#298）。
CLI を v2.122.1（CI の固定版）にしても同じ出力だった。
スキーマの変更だけを入れたいときは、変わった列・引数の行だけを手で反映する。

### レシピ取得には `supabase functions serve` が別途必要

解析・検索は Edge Function 経由なので、`npm run dev` だけでは動かない。
別ターミナルで起動しておくこと（詳細は `docs/EDGE_FUNCTIONS.md`）。

```bash
npm run functions:serve
```

E2E（`npm run test:e2e`）も同じ理由で必要。ホーム一覧の検証が `get-recipes` を通るため、
起動していないと `/api/recipes/list` が 503 になる。
CI ではクリーンな `supabase start` が Edge Runtime ごと立ち上げるのでこの手順は不要。

### worktree には `.env.local` が無い

`.env.local` は追跡対象外なので、worktree を作った先には存在しない（`node_modules` も無い）。
`playwright.config.ts` はここから Supabase キーを読むため、worktree で E2E を回すなら
メインのチェックアウトからコピーしておくこと。
**`npm run build` も、無いとページデータの収集で Supabase の URL 未設定により落ちる**（#230 で踏んだ）。
lint と test は無くても通るので、build で初めて気付く。

```bash
npm ci
cp "$(git worktree list --porcelain | sed -n '1s/^worktree //p')/.env.local" .env.local
```

### worktree から `functions:serve` すると、worktree を消した後も壊れたまま残る

Edge Runtime コンテナ（`supabase_edge_runtime_recipe-app`）は**起動したディレクトリの
絶対パス**を握る。worktree で `npm run functions:serve` して、その worktree を消すと、
コンテナは生きたまま存在しないパスを参照し続ける。

**症状が原因から遠い。** ホーム一覧が全滅し、E2E は詳細・削除だけでなく
`add-recipe.spec.ts` の既存テストまで一斉に落ちるので、自分の変更が壊したように見える。
`docker logs supabase_edge_runtime_recipe-app` に出るまで分からない。

```
worker boot error: ... Module not found
"file:///.../.claude/worktrees/<消えた worktree>/supabase/functions/get-recipes/index.ts"
```

掴んでいるパスの確認と、メインのチェックアウトからの復旧:

```bash
docker inspect supabase_edge_runtime_recipe-app --format '{{range .Mounts}}{{.Source}}{{"\n"}}{{end}}'

# 生成物は gitignore なので worktree 側には無い。build から
npm run functions:build && npm run functions:serve
```

> 予防は `/cleanup-worktrees`（worktree を消す前の確認。`/work-issue` の片付けもこれに従う）、検出は
> `e2e/global-setup.ts`（E2E 実行前の probe）に入れてある。ここは、
> **どちらも通らずに症状だけ踏んだとき**の受け皿。
> （セッション開始時の確認は `/start-session` にあったが、実際には起動されていなかったため廃止した。#254）

### ローカルではアカウント削除ができない

`DevAuthProvider` の `getAccessToken` が `null` を返すため。
削除フローの確認は staging で行う。

### API は ID トークン検証必須

dev 環境は `NEXT_PUBLIC_LIFF_ID` を空にすることでバイパスされる。
クライアントからの API 呼び出しは `useAuthedFetch` を使うこと
（`src/lib/auth/verify-line-token.ts` / `src/lib/api/auth-guard.ts`）。

### Supabase キーの使い分け

| 用途 | キー |
|------|------|
| アプリ全体 | `SUPABASE_SECRET_KEY`（`sb_secret_...`） |
| Edge Functions 内部 | `SUPABASE_SERVICE_ROLE_KEY`（Supabase が自動インジェクト） |
