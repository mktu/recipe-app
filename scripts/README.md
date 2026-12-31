# Scripts

開発・テスト用スクリプト集

## 開発用データの投入

```bash
npm run seed:dev            # 投入（既にあれば飛ばす）
npm run seed:dev -- --clean # このスクリプトが入れた分だけ削除
```

実装後に**自分で動かして確認する**ための土台を1コマンドで作る。
外部サイトへは一切アクセスせず、決め打ちのレシピ4件を DB に入れるだけ。
食材リンク（`recipe_ingredients`）も張るので、ホームのカードが実物どおりに見える。

見た目の確認で詰まりやすいケースを入れてある:

| レシピ | 確認できること |
|---|---|
| 鶏むね肉の照り焼き | 画像あり・食材5件（カードのバッジが `+2` になる） |
| 麻婆豆腐 | 画像なし（🍳 プレースホルダ）・メモ複数行 |
| 休日にまとめて作る…（長いタイトル） | タイトルの折り返し |
| 材料が取れなかったレシピ | 出典なし・材料が空（「材料情報がありません」） |

**前提条件:**
- ローカル Supabase が起動していること (`supabase start`)
- `dev-user-001` の users 行があること（無ければ `npx supabase db reset`）

> **ローカル専用。** `.env.local` が localhost を指していないと実行を拒否する。
>
> **ローカルで E2E を回すと消える。** fixture が `dev-user-001` のレシピを
> 全削除するため（Issue #190）。消えたら再実行する。

解析まで含めて実データで試したい場合は、下の「レシピ登録テスト」を使う。

## ノートのプレースホルダー画像（`public/placeholders/`）

生成スクリプトは #292 で消した（プリセットは AI 画像に置き換えた）。**画像ファイルは消さない。**
LINE のトーク履歴にある古いカードが `/placeholders/<key>.png` を指しているため。

## レシピ登録テスト

### URL収集

```bash
npm run collect:urls
```

サイトマップから自動でレシピURLを収集し、`seed/test-recipe-urls.txt` に保存する。

**収集対象サイト:**
- Delish Kitchen (50件)
- クラシル (50件)
- みんなのきょうの料理 (15件)
- 味の素パーク (13件)
- 白ごはん.com (10件)

### レシピ登録テスト

```bash
# 全件実行
npm run test:recipe

# 件数制限
npm run test:recipe --limit=10

# パースのみ（登録しない）
npm run test:recipe --dry-run

# 単発実行
npm run test:recipe https://example.com/recipe/123

# リクエスト間隔を調整（ミリ秒）
npm run test:recipe --delay=2000
```

**前提条件:**
- 開発サーバーが起動していること (`npm run dev`)
- ローカル Supabase が起動していること (`supabase start`)

**出力例:**
```
🧪 レシピ登録一括テスト
========================
サーバー: http://localhost:3000
ユーザー: dev-user-001
対象件数: 10件

[1/10] https://delishkitchen.tv/recipes/xxx
   パース中...
   タイトル: サンプルレシピ
   食材数: 5件
   登録中...
   ✅ 登録完了 (ID: xxx)

========================================
📊 実行結果レポート
========================================
✅ 成功: 8件
⏭️  スキップ（登録済み）: 2件
❌ 失敗: 0件
合計: 10件
```

## Flex Message プレビュー

```bash
npm run preview:flex           # デフォルト (5件)
npm run preview:flex -- --count=3  # 件数指定 (1〜5)
```

出力された JSON を [LINE Flex Message Simulator](https://developers.line.biz/flex-simulator/) に貼り付けるとデプロイ前に見た目を確認できる。

**ダミーデータに含まれるエッジケース:**
- 画像なし（料理名の表紙の確認。APP_URL が https のときだけ出る）
- ソース名なし（レイアウト崩れの確認）

## AI 用プロンプトの手確認

```bash
npm run -s try:note-prompt -- --prompt | pbcopy   # 文面をコピーして AI に渡す
pbpaste | npm run -s try:note-prompt              # AI の出力をコピーしてパース結果を見る
```

AI 用プロンプト（`src/lib/recipe/note-markdown/prompt.ts`）を実際の AI に投げ、出力が LINE のワンパスで登録できるか（`registrable`）と警告を確かめる。仕様は `docs/NOTE_MARKDOWN_FORMAT.md`。

## ローカル MCP サーバー（自分用・読み取り専用）

Claude から自分の図鑑を引く（#309）。ツールは `search_recipes` と `get_recipe` の 2 つ。

1. メインのチェックアウトの `.env.production` に `MCP_LINE_USER_ID=<自分の line_user_id>` を足す
   （分からなければ、下の LINE Login の疎通確認で表示される）
2. Claude Code に登録する。パスはメインのチェックアウトにする（worktree を指すと、消したときに動かなくなる）

```bash
claude mcp add --scope user recipehub -- npm --prefix <メインのチェックアウトの絶対パス> run -s mcp:local -- --env=production
```

- `--env` を省くと `.env.local`（ローカル DB・`dev-user-001`）につながる
- `npm --prefix` で起動するのは、tsx が `@/` の解決に使う `tsconfig.json` を起動時のディレクトリから探すため
- `-s` は外さない。npm の表示が標準出力に混ざると、MCP の通信が壊れる

## Gemini からの登録を試すサーバー

スマホの Gemini からマイレシピに登録できるかを試す（#309）。ツールは `save_note` だけ。

```bash
npm run mcp:trial      # 表示されたパスを控える
npx ngrok http 3940    # 別ターミナル。<ngrok の URL><控えたパス> を Gemini に登録する
```

- **認証が無い。** URL を知っている人は誰でも登録できるので、試す間だけ公開する。ローカル DB 以外では起動しない
- パスは起動のたびに変わる。`MCP_TRIAL_PATH=/mcp-xxxx` を渡すと固定できる（Gemini に登録し直さずに済む）
- 届いた内容はそのまま標準エラーに出る

## LINE Login の疎通確認

ウェブログインで得た userId が、`users.line_user_id` にあるかを見る（#309）。

1. LINE Developers の LINE Login チャネル（staging なら開発用）で「ウェブアプリ」を有効にし、コールバック URL に
   `http://localhost:3939/callback` を足す
2. `.env.<環境>` に `LINE_LOGIN_CHANNEL_ID` と `LINE_LOGIN_CHANNEL_SECRET` を足す
   （`LINE_CHANNEL_SECRET` は Messaging API のもので、別物）
3. 実行して、表示された URL をブラウザで開く

```bash
npm run check:line-login -- --env=staging
```

終わったら、足したコールバック URL と `LINE_LOGIN_CHANNEL_SECRET` を消す。

## LINE Botレスポンステスト

```bash
# 食材検索プロンプト
npm run test:bot "食材"

# 通常検索
npm run test:bot "鶏肉 玉ねぎ"

# ヘルプ
npm run test:bot "使い方"

# レシピ Markdown（複数行はファイルから。[レシピ入力] 付きならノートとして登録される）
npm run test:bot -- --file recipe.md
```

> レシピ Markdown の登録は**ローカル DB に実際に書き込まれる**（返信だけがモック）。確認後に消すこと。

LINE Botのレスポンスをローカルで確認できる。ngrok不要。

**前提条件:**
- ローカル Supabase が起動していること (`supabase start`)

**出力例:**
```
🧪 LINE Bot Response Test
========================================
📤 Input: "食材"
👤 User: dev-user-001

🔀 Route: Ingredient Search Prompt

📥 Response:
   type: text
   text: 🔍 食材で検索
         ...

   quickReply:
     - [鶏肉] → "鶏肉"
     - [豚肉] → "豚肉"
     ...
```

## 埋め込み生成（ベクトル検索用）

レシピ登録時は `title_embedding = NULL` で保存され、バッチ処理で埋め込みを生成する。

### ローカルでの埋め込み生成

**方法1: バックフィルスクリプト（推奨）**

```bash
# レシピ登録 + 埋め込み生成をセットで実行
npm run test:recipe:with-embeddings -- --limit=5

# 埋め込みのみ生成（既存レシピ対象）
npm run backfill:embeddings
```

**方法2: Edge Function をローカル実行**

```bash
# 1. Edge Function サーバーを起動（別ターミナル）
npm run functions:serve

# 2. Edge Function を呼び出し
npm run functions:invoke
```

**出力例:**
```json
{"message":"Embedding generation completed","processed":3,"succeeded":3,"failed":0}
```

### ステージング/本番環境

```bash
# ステージング環境のバックフィル
npm run backfill:embeddings -- --env=staging
```

本番では pg_cron + Edge Function で5分毎に自動実行される。

### リトライ制限

- 埋め込み生成に失敗したレシピは `embedding_retry_count` がインクリメントされる
- 3回失敗すると処理対象から除外される
- リセット: `UPDATE recipes SET embedding_retry_count = 0 WHERE ...`

## 食材マッチング解析

```bash
./scripts/check-ingredient-match-rate.sh
```

DBに登録されたレシピの食材マッチング率と未マッチ食材TOP20を表示する。

## 自動追加食材の監査レポート

auto-alias が自動追加した食材（`auto_generated = TRUE`）を洗い出し、管理者向け LINE 通知の本文を組み立てる。
本番では `audit-auto-generated` Edge Function が毎週月曜 JST 09:00 に同じ処理を実行する（Issue #150）。

```bash
# 本文を標準出力するだけ（送信しない）
npm run audit:auto-generated

# 期間を広げる（ローカルは自動追加食材が少ないため）
npm run audit:auto-generated -- --days=3650

# 実際に管理者へ LINE 送信する（LINE_CHANNEL_ACCESS_TOKEN / LINE_ADMIN_USER_ID が必要）
npm run audit:auto-generated -- --push

# ステージング環境
npm run audit:auto-generated -- --env=staging
```

カテゴリ誤りを見つけたら SQL で直す（管理 UI は無い）:

```sql
UPDATE ingredients SET category='豆腐・大豆製品' WHERE name='厚揚げ';  -- カテゴリ修正
UPDATE ingredients SET needs_review=true WHERE name='ゴミ食材';        -- 誤登録を非表示に
```

## pg_cron ジョブのセットアップ

```bash
npx tsx scripts/setup-cron.ts --env=staging
npx tsx scripts/setup-cron.ts --env=production
```

**ジョブ定義の正本はこのスクリプト。** DB は変更せず、貼り付け用の冪等な SQL を出力するだけなので、
出力を Supabase ダッシュボードの SQL Editor で実行する。詳細は `docs/EDGE_FUNCTIONS.md` を参照。
