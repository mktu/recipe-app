/**
 * マイレシピの AI 画像（#287）の定数
 *
 * Edge Function `generate-note-images` にもビルドでコピーされる（`scripts/build-edge-functions.ts`）。
 * このフォルダのファイルは相互に相対パスで import し、`@/` を使わないこと（Deno 側で解決できない）
 */

/** AI 画像専用の公開バケット。写真（#223）は載せない */
export const NOTE_IMAGE_BUCKET = 'generated-images'

export const NOTE_IMAGE_MODEL = 'gemini-nano-banana-2.1'

/**
 * 1 ノートあたりの試行回数の上限（登録時の生成。人が押した作り直しは 1 回だけ試す）。
 * `claim_note_image_generations`・`request_note_image_regeneration` の既定値と、cron の onlyIf（`scripts/setup-cron.ts`）と揃える
 */
export const NOTE_IMAGE_MAX_ATTEMPTS = 3

/** 1 ユーザーあたりの月の上限（JST の暦月）。`claim_note_image_generations` の既定値と揃える */
export const NOTE_IMAGE_MONTHLY_LIMIT = 30

/**
 * 1 回の呼び出しで生成する最大件数。Edge Function の CPU 時間の上限（1 リクエスト 2 秒）は
 * 縮小（ローカルで 1 枚約 140ms）の合計にかかるので、まとめて処理しない。cron が拾うのは失敗の作り直しだけで数は少ない
 */
export const NOTE_IMAGE_BATCH_LIMIT = 1
