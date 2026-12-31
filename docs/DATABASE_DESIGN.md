# データベース設計

## テーブル定義

### `users` テーブル

- `id`: UUID (Primary Key)
- `line_user_id`: String (Unique)
- `display_name`: String
- `created_at`: Timestamp

### `recipes` テーブル

- `id`: UUID (Primary Key)
- `user_id`: UUID (Foreign Key → users.id)
- `title`: String
- `url`: String (user_id + url で Unique)
- `source_name`: String (例: クックパッド)
- `ingredients_raw`: JSONB (材料リスト `[{name, amount}]`。**由来によって中身が2種類ある**)
  - 外部サイト由来: **`amount` は常に空**。分量を保存しない方針（`docs/SCRAPING_POLICY.md`）のため、
    `parse-recipe.ts` が `amount: ''` を決め打ちする。サイトが分量込みで返す場合は `name` 側に混ざる
    （例: `[{"name": "うどん 2玉", "amount": ""}]`）
  - レシピノート由来: 名前と分量を分けて持つ（例: `[{"name": "なす", "amount": "2本"}]`）。
    `recipe_notes.ingredients` の写し
  - **外部由来の空の `amount` はバグではなく仕様。** 読む側（詳細画面の材料一覧など）は空の行がある前提で扱う
- `tags`: String[] (ジャンル等)
- `image_url`: String
- `memo`: String (ユーザーメモ)
- `view_count`: Integer (閲覧回数、デフォルト 0)
- `last_viewed_at`: Timestamp (最終閲覧日時)
- `cooking_time_minutes`: Integer (調理時間・分。不明の場合は NULL)
- `ingredients_linked`: Boolean (食材マッチング完了フラグ、デフォルト false)
- `title_embedding`: vector(3072) (タイトルの埋め込みベクトル。pgvector)
- `embedding_generated_at`: Timestamp (埋め込み生成日時)
- `embedding_retry_count`: Integer (埋め込み生成失敗回数。3回以上でスキップ、デフォルト 0)
- `created_at`: Timestamp
- `updated_at`: Timestamp

### `ingredients` テーブル（食材マスター）

- `id`: UUID (Primary Key)
- `name`: String (Unique) -- "なす"
- `category`: String -- "野菜", "肉", "魚介" 等
- `needs_review`: Boolean (デフォルト false、**手動 NG フラグ**。自動で立てる処理は無い)
- `auto_generated`: Boolean (auto-alias バッチによる自動追加フラグ、デフォルト false)

> **`needs_review` の位置付け**
> 読み取り側は `match-ingredients.ts` / `search/ingredient-index.ts`（Web・LINE Bot 共有） /
> `db/queries/ingredients.ts` / `get-recipes` Edge Function の4箇所が `needs_review = false` で除外している。
> つまり手動で TRUE にすれば、その食材はレシピのマッチング・検索・食材一覧から即座に消える。
> 週次の監査通知（`audit-auto-generated`、Issue #150）で誤登録を見つけたときに
> 「隠す」ための受け皿として残している（#148 以降、自動で TRUE になることはない）。
- `parent_id`: UUID (Foreign Key → ingredients.id) -- 親食材（例: 豚バラ肉 → 豚肉）
- `created_at`: Timestamp

### `ingredient_aliases` テーブル（同義語辞書）

- `alias`: String (Primary Key) -- "茄子", "ナス"
- `ingredient_id`: UUID (Foreign Key → ingredients.id)
- `auto_generated`: Boolean (LLM による自動生成フラグ、デフォルト false)
- `created_at`: Timestamp

### `recipe_ingredients` テーブル（中間テーブル）

- `recipe_id`: UUID (Foreign Key → recipes.id)
- `ingredient_id`: UUID (Foreign Key → ingredients.id)
- `is_main`: Boolean (メイン食材かどうか、デフォルト false)
- PRIMARY KEY (`recipe_id`, `ingredient_id`)

### `unmatched_ingredients` テーブル（未マッチ食材キュー）

- `id`: UUID (Primary Key)
- `raw_name`: String (LLM が出力した生の食材名)
- `normalized_name`: String (正規化後の食材名)
- `recipe_id`: UUID (Foreign Key → recipes.id ON DELETE CASCADE)
- `created_at`: Timestamp

バッチ処理（`auto-alias` Edge Function）の処理待ちキュー。マッチング成功または新規食材追加後に削除される。

### `recipe_notes` テーブル（レシピノート本文）

- `id`: UUID (Primary Key) -- `recipes.url` の `/notes/<id>` に入る
- `user_id`: UUID (Foreign Key → users.id ON DELETE CASCADE)
- `recipe_id`: UUID (Foreign Key → recipes.id ON DELETE CASCADE, **Unique・nullable**)
- `title`: String
- `ingredients`: JSONB (材料。例: `[{"name": "なす", "amount": "2本"}]`)
- `steps`: JSONB (調理手順の配列。例: `["なすを乱切りにする", "炒める"]`)
- `servings`: String (「2人分」など。任意)
- `generated_image_url`: String (AI で作った画像の公開 URL。#287)
- `image_status`: String (`none` / `pending` / `generating` / `ready` / `failed`。既定 `none`)
- `image_retry_count`: Integer (画像の生成を試みた回数。確保した時点で数える)
- `image_generation_started_at`: Timestamp (生成を確保した時刻)
- `created_at`: Timestamp
- `updated_at`: Timestamp

ユーザーが自分で書いた（または AI と相談して作った）レシピの本文。**`recipes` のスキーマは変えず**、
図鑑側には通常どおりレシピ行を作って `url` に相対パス `/notes/<note_id>` を入れる（Epic #172）。

> `url` が相対パスになることで既存の導線に手当てが要る箇所がある。対応状況は
> `docs/ARCHITECTURE.md` の「レシピノートと図鑑の関係」を参照。

> **「このレシピはノートか」の判定に URL は使わない。** `recipe_notes.recipe_id` の外部キーで分かるため、
> `recipes` にフラグ列を足す必要もない。`recipe_id` が nullable なのは、将来のアレンジを図鑑に出すか
> どうかを後から選べるようにするため。UNIQUE は NULL を複数許すので nullable のまま1対1を保証できる。

**書き込みは RPC 経由。** ノート行・レシピ行・`recipe_ingredients`・`unmatched_ingredients` は
`create_recipe_note` / `update_recipe_note`（何度も作り直しているので、定義は `supabase/migrations/` の最も新しいものを見る）
にまとめてある。PostgREST はリクエスト1本が1トランザクションのため、supabase-js を複数回呼ぶ形では
原子性を張れない。削除は専用 RPC を持たず、対のレシピ行を消せば CASCADE でノートも消える。

**AI 画像（#287）は `generated_image_url` に持ち、RPC が
`recipes.image_url`（表示用の写し）に写す。** 表示側は `image_url` だけを読むので、
図鑑側はノートを知らないまま画像を出せる。`update_recipe_note` は保存のたびに `image_url` を作り直すので、
`image_url` に直接書くと次の編集で消える。列にはパスでなく公開 URL を持つ（SQL は Supabase の URL を知らない）。

**生成の対象は `image_status = 'pending'` で明示的に持つ。「NULL なら作る」にしない。**
migration や手作業の SQL で列が NULL に戻っただけで、全件の生成（課金）が走るため。
確保は `claim_note_image_generations`（SKIP LOCKED。登録直後の呼び出しと cron が重なっても片方だけが確保する）、
月の上限もその中で `image_generations` を数えて見る。ノートの列で数えると作り直し（#293）で上書きされて少なく数える。
月の区切り（JST の暦月）は `claim_note_image_generations` と `count_monthly_note_image_generations` の 2 か所に書いてある。変えるときは両方を揃える。

**生成の完了（`complete_note_image_generation`）は `image_status = 'generating'` の行しか通さない。** 作り直しの受付（`pending`）や
外す（`none`）で状態を変えると、走っている生成の完了は失敗し、上げたファイルは消される。生成中に外した画像が後から戻らないのはこのため。
完了の条件を緩めると、この競合が壊れる。

**Storage の `generated-images` バケットに `storage.objects` の SELECT ポリシーを付けない。** 公開バケットなので
URL を知っていれば取れるが、一覧は取れない。利用規約 第5条の「URL を知る第三者は閲覧できる場合がある」はこの前提で書いている。
ファイルは DB の CASCADE では消えないので、レシピ削除（`deleteRecipe`）と退会（`delete-user`）で消している。

### `mcp_oauth_clients` / `mcp_oauth_requests` / `mcp_connections` / `mcp_access_tokens` テーブル（AI との連携。#322）

列の意味は `20261231000000_add_mcp_oauth.sql` のコメントを参照。鍵の類はハッシュしか無いので、漏れても元の値は戻せないが、
**調べものでも平文は取り出せない。**

- 連携を切るには `mcp_connections` の行を消す（アクセストークンも CASCADE で消える）。退会でも消える
- 期限切れの行は、次に誰かが連携・更新したときに消える。`mcp_connections` と `mcp_oauth_clients` は自動では消えない

## ER図（概要）

```
users ─────< recipes >───── recipe_ingredients >───── ingredients
               │                                           │
         recipe_notes                          ingredient_aliases
         （1対1・ノート由来のみ）
```

## 食材のマッチングフロー

```
入力: "豚肉細切れ 200g"
  ↓
正規化: "豚肉細切れ"（分量・単位を除去）
  ↓
調味料チェック: 塩・砂糖・醤油等はスキップ（登録しない）
  ↓
マッチング（優先順）:
  1. エイリアス検索 → なければ次へ
  2. 完全一致検索 → なければ次へ
  3. 部分一致検索（マスター食材が入力に含まれるか、最長優先）
     例: "豚肉細切れ".includes("豚肉") → マッチ！
  4. マッチなし → unmatched_ingredients に記録
     → auto-alias Edge Function（バッチ）が後からエイリアス登録 or 新規食材追加（auto_generated=true）
  ↓
recipe_ingredients に紐づけを保存
```

## 正規化ロジックの設計方針

**基本方針: 精度（Precision）重視**

ルールベースの正規化では、複雑なパターンを追加するほど意図しない除去が発生するリスクが高まる。
そのため「確実にマッチするもの」だけを処理し、曖昧なケースはマッチさせない方針とする。

マッチしなかったものは将来的に LLM による解析フェーズに回すことで、段階的に精度を向上できる。

**正規化で除去するもの:**

| 対象 | 例 | 備考 |
|------|-----|------|
| ブランド名 | キッコーマン醤油 → 醤油 | 主要20ブランドをリスト管理 |
| 数字+単位（スペースなし） | 200g, 2本, 1/2個 | 確実なもののみ |
| 調理用語 | 少々, 適量, 大さじ, 小さじ | |
| 孤立した数字 | 醤油 1 → 醤油 | 調理用語除去後の残り |
| 括弧記号 | （皮なし）→ 皮なし | 中身は保持 |

**意図的に除去しないもの:**

| 対象 | 理由 |
|------|------|
| 玉, 株, 房 | 「玉ねぎ」「しめじ1株」など食材名の一部になりうる |
| スペースを挟んだ数字+単位 | 「1/2 玉ねぎ」の「玉」を誤除去しないため |

**参考: クックパッドの事例**

クックパッドでは Encoder-Decoder モデルによる材料名正規化を実装している。
- 正規表現のみ: 28.6% の正答率
- Encoder-Decoder: 71.2〜73.3% の正答率

ルールベースには限界があるため、本プロジェクトでは「精度重視のシンプルなルール + エイリアステーブル」で対応し、
必要に応じて LLM フォールバックを検討する。

## 検索時の親子展開

「豚肉」で検索すると、子食材（豚バラ肉、豚こま切れ肉等）を含むレシピもヒットする。

```
検索: "豚肉"
  ↓
展開: "豚肉" + 子食材（"豚バラ肉", "豚こま切れ肉", "豚ロース", "豚ひき肉"）
  ↓
結果: いずれかを含むレシピがヒット
```

## 親子関係の設定

| 親食材 | 子食材 |
|--------|--------|
| 鶏肉 | 鶏むね肉, 鶏もも肉, 鶏ささみ, 鶏手羽先, 鶏手羽元, 鶏ひき肉 |
| 豚肉 | 豚バラ肉, 豚ロース, 豚こま切れ肉, 豚ひき肉 |
| 牛肉 | 牛薄切り肉, 牛こま切れ肉, 牛ひき肉 |
| 豆腐 | 木綿豆腐, 絹ごし豆腐, 高野豆腐 |
| トマト | ミニトマト |

## シードデータ

食材マスターの初期データを `seed/ingredients.json` に用意済み。

**ファイル:** `seed/ingredients.json`

**件数:** 152件

**カテゴリ内訳:**

| カテゴリ | 件数 | 例 |
|----------|------|-----|
| 野菜 | 50件 | なす, きゅうり, トマト, にんじん |
| きのこ | 8件 | しいたけ, しめじ, えのき |
| 肉 | 20件 | 鶏肉, 鶏むね肉, 豚バラ肉, 牛肉 |
| 魚介 | 27件 | 鮭, さば, えび, いか, ツナ缶 |
| 卵・乳製品 | 7件 | たまご, 牛乳, バター, チーズ |
| 豆腐・大豆製品 | 11件 | 豆腐, 厚揚げ, 油揚げ, 納豆 |
| 穀物・麺類 | 10件 | ごはん, うどん, パスタ |
| その他 | 19件 | こんにゃく, わかめ, アボカド |

**データ形式:**
```json
[
  { "name": "なす", "category": "野菜" },
  { "name": "鶏肉", "category": "肉" },
  ...
]
```

**表記方針:**
- 一般名称（「鶏肉」）と詳細名称（「鶏むね肉」「鶏もも肉」）の両方を用意
- カタカナが一般的なもの（トマト, ブロッコリー）はカタカナ
- ひらがなが一般的なもの（なす, にんじん）はひらがな

**運用方針:**
- 初期データとして DB に投入
- AI が新規食材を出力した場合は即時有効な状態で自動追加（`auto_generated` フラグ付き）
- 事後監査: `audit-auto-generated` Edge Function が毎週月曜 JST 09:00 に
  「直近7日の自動追加食材（名前＋カテゴリ）」を管理者へ LINE 通知する。
  カテゴリ誤りは `UPDATE ingredients SET category=...`、誤登録は `needs_review = true` で対処する

## RPC 関数

PostgreSQL ストアドプロシージャ（Supabase RPC）として定義された関数。

| 関数名 | 説明 | 主な用途 |
|--------|------|---------|
| `get_frequent_ingredients(p_user_id, p_limit)` | ユーザーがよく使う食材を頻度順で取得 | レシピ一覧の食材フィルター候補表示 |
| `claim_note_image_generations(p_note_id, p_limit, p_monthly_limit, p_max_attempts)` | AI 画像を作るノートを確保（月の上限超過は `none` に戻す） | `generate-note-images` |
| `complete_note_image_generation(p_note_id, p_image_url)` | AI 画像の URL を保存して `image_url` を組み立て直す。差し替え前の URL を返す | `generate-note-images` |
| `count_monthly_note_image_generations(p_user_id)` | 今月（JST）の AI 画像の生成数 | ノート画面の残り枚数の表示 |
| `request_note_image_regeneration(p_note_id, p_user_id, p_monthly_limit)` | AI 画像の作り直しを受け付けて `pending` にする。試すのは 1 回だけ（失敗はすぐ `failed`）。生成中・上限なら断る | `POST /api/notes/[id]/image` |
| `remove_note_generated_image(p_note_id, p_user_id)` | AI 画像を外して `none` に戻す。外した URL を返す | `DELETE /api/notes/[id]/image` |
| `search_recipes_by_embedding(p_user_id, p_query_embedding, p_match_threshold, p_match_count)` | コサイン類似度によるベクトル検索 | セマンティック検索（pgvector `<=>` 演算子） |
| `get_unmatched_ingredient_counts(limit_count)` | 未マッチ食材を頻度順で集計 | `auto-alias` バッチの優先処理対象選定 |
| `get_recipes_few_ingredients(p_user_id, p_limit)` | 材料が少ないレシピ取得 | LINE Bot のカテゴリ検索 |
| `get_recipes_short_cooking_time(p_user_id, p_limit)` | 調理時間が短いレシピ取得 | LINE Bot のカテゴリ検索 |

### RPC の EXECUTE 権限（#173 で判明）

**Postgres 関数の EXECUTE は既定で `anon` / `authenticated` に付く。**
Supabase が `public` スキーマに対してデフォルト権限を設定しているため、
`REVOKE EXECUTE ... FROM PUBLIC` だけでは剥がれない。

**書き込み RPC を足したら `FROM PUBLIC, anon, authenticated` まで REVOKE すること。**

```sql
REVOKE EXECUTE ON FUNCTION <fn>(<引数型>) FROM PUBLIC, anon, authenticated;
```

確認:

```sql
SELECT has_function_privilege('anon', '<fn>(<引数型>)', 'EXECUTE');
```

> 上表の**読み取り RPC 5本は `SECURITY DEFINER` かつ `p_user_id` を引数に取る**ため、
> この権限が付いたままだと RLS のバックストップを迂回して他ユーザーのデータを読めてしまう。
> 調査結果と対応方針は #110 に記載済み（EXECUTE を絞るのと `SECURITY DEFINER` を外すの2段構え）。
