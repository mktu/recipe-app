/**
 * pg_cron ジョブセットアップスクリプト
 *
 * 本番・ステージングで動かす cron ジョブ定義の正本。
 * ここに無いジョブは「存在しないはず」と読めるように、全ジョブを JOBS に列挙する。
 *
 * Supabase のマネージド環境には任意 SQL を実行する RPC が無いため、
 * このスクリプトは**貼り付け用の冪等な SQL を出力する**役割に徹する。
 * 出力を Supabase ダッシュボードの SQL Editor で実行すること。
 *
 * 使い方（端末に出さずクリップボードへ。docs/EDGE_FUNCTIONS.md）:
 *   npx tsx scripts/setup-cron.ts --env=staging | pbcopy
 *   npx tsx scripts/setup-cron.ts --env=production | pbcopy
 *
 * 注意:
 *   - Edge Function を呼ぶジョブは、対象関数がデプロイ済みであること
 *   - 出力 SQL には secret key が平文で入る（cron.job テーブルにも残る）。
 *     キーをローテーションしたらこのスクリプトを流し直して貼り替える
 */

import { readFileSync, existsSync } from 'fs'

// ===========================================
// ジョブ定義（cron の正本）
// ===========================================

interface EdgeFunctionJob {
  name: string
  schedule: string
  /** 呼び出す Edge Function 名 */
  functionName: string
  /**
   * 指定すると、この条件が真のときだけ Edge Function を呼ぶ（SQL の WHERE 句）。
   * 空振りの呼び出しでも pg_net のキュー・レスポンス行が書かれ、チェックポイントの
   * 書き出しと fsync が5分毎に発生して Disk IO Budget を削るため、処理対象が無いときは呼ばない。
   * 長い条件は改行で区切って書く（1 行が長いと、端末の折り返しからコピーしたときに空白が落ちる。#292）
   */
  onlyIf?: string
  description: string
}

interface SqlJob {
  name: string
  schedule: string
  /** cron.schedule に渡す SQL（$$ で囲まれる） */
  sql: string
  description: string
}

type Job = EdgeFunctionJob | SqlJob

function isEdgeFunctionJob(job: Job): job is EdgeFunctionJob {
  return 'functionName' in job
}

/** schedule はすべて UTC */
const JOBS: Job[] = [
  {
    name: 'generate-embeddings',
    schedule: '*/5 * * * *',
    functionName: 'generate-embeddings',
    // 3 は generate-embeddings の MAX_RETRY_COUNT と揃える
    onlyIf: [
      'EXISTS (SELECT 1 FROM public.recipes',
      '  WHERE title_embedding IS NULL AND embedding_retry_count < 3)',
    ].join('\n'),
    description: '埋め込みベクトル生成（5分毎。未生成レシピがあるときだけ呼ぶ）',
  },
  {
    name: 'generate-note-images',
    schedule: '*/5 * * * *',
    functionName: 'generate-note-images',
    // 3 は NOTE_IMAGE_MAX_ATTEMPTS、10 分は claim_note_image_generations の「生成中のまま止まった」の判定と揃える。
    // 判定に NULL を使わない（image_status で明示的に持つ）。列が NULL に戻っただけで全件の生成が走らないように。
    // 止まった生成中の行は試行回数を問わず呼ぶ（最後の試行で止まった行を failed にするのも claim の中なので）
    onlyIf: [
      'EXISTS (SELECT 1 FROM public.recipe_notes WHERE',
      "  (image_status = 'pending' AND image_retry_count < 3)",
      "  OR (image_status = 'generating'",
      "    AND image_generation_started_at < now() - interval '10 minutes'))",
    ].join('\n'),
    description: 'マイレシピの AI 画像の作り直し（5分毎。作る対象があるときだけ呼ぶ。登録直後の生成はアプリが呼ぶ）',
  },
  {
    name: 'auto-alias-daily',
    schedule: '0 18 * * *',
    functionName: 'auto-alias',
    description: '食材エイリアス自動生成（毎日 JST 03:00）',
  },
  {
    name: 'audit-auto-generated-weekly',
    schedule: '0 0 * * 1',
    functionName: 'audit-auto-generated',
    description: '自動追加食材の監査レポートを管理者へ LINE 通知（毎週月曜 JST 09:00）',
  },
  {
    name: 'cleanup-cron-logs',
    schedule: '0 0 * * *',
    sql: "DELETE FROM cron.job_run_details WHERE end_time < now() - interval '7 days'",
    description: '古い cron 実行ログの削除（毎日 UTC 00:00）',
  },
]

// ===========================================
// 環境変数
// ===========================================

function loadEnv(): { supabaseUrl: string; supabaseKey: string; envName: string } {
  const envArg = process.argv.find((arg) => arg.startsWith('--env='))
  if (!envArg) {
    console.error('エラー: --env=staging または --env=production を指定してください')
    process.exit(1)
  }

  const envName = envArg.split('=')[1]
  if (!['staging', 'production'].includes(envName)) {
    console.error('エラー: 環境は staging または production を指定してください')
    process.exit(1)
  }

  const envFilePath = `.env.${envName}`
  if (!existsSync(envFilePath)) {
    console.error(`エラー: ${envFilePath} が見つかりません`)
    process.exit(1)
  }

  const envFile = readFileSync(envFilePath, 'utf-8')
  for (const line of envFile.split('\n')) {
    const match = line.match(/^([^#][^=]*)=(.*)$/)
    if (match) {
      process.env[match[1].trim()] = match[2].trim()
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SECRET_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('エラー: NEXT_PUBLIC_SUPABASE_URL と SUPABASE_SECRET_KEY が必要です')
    process.exit(1)
  }

  return { supabaseUrl, supabaseKey, envName }
}

// ===========================================
// SQL 生成
// ===========================================

/** Edge Function を叩く net.http_post 呼び出し */
function httpPostSql(functionUrl: string, supabaseKey: string, onlyIf?: string): string {
  const where = onlyIf ? `\n  WHERE ${onlyIf.split('\n').join('\n    ')}` : ''
  return `  SELECT net.http_post(
    url := '${functionUrl}',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ${supabaseKey}'
    ),
    body := '{}'::jsonb
  ) AS request_id${where};`
}

function jobSql(job: Job, supabaseUrl: string, supabaseKey: string): string {
  const command = isEdgeFunctionJob(job)
    ? `\n${httpPostSql(`${supabaseUrl}/functions/v1/${job.functionName}`, supabaseKey, job.onlyIf)}\n  `
    : job.sql

  return [
    `-- ${job.description}`,
    // 冪等化: 既存ジョブがあれば先に外す（cron.schedule は同名でも別ジョブを作り得る）
    `SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = '${job.name}';`,
    `SELECT cron.schedule(`,
    `  '${job.name}',`,
    `  '${job.schedule}',`,
    `  $$${command}$$`,
    `);`,
  ].join('\n')
}

// ===========================================
// メイン
// ===========================================

function main(): void {
  const { supabaseUrl, supabaseKey, envName } = loadEnv()

  console.log(`-- 環境: ${envName}`)
  console.log(`-- Supabase: ${supabaseUrl}`)
  console.log('--')
  console.log('-- 以下を Supabase ダッシュボードの SQL Editor で実行してください。')
  console.log('-- 何度実行しても同じ状態になります（既存ジョブは unschedule してから再作成）。')
  console.log('')

  console.log('-- 拡張機能の有効化（未有効の場合）')
  console.log('CREATE EXTENSION IF NOT EXISTS pg_net;')
  console.log('CREATE EXTENSION IF NOT EXISTS pg_cron;')
  console.log('')

  for (const job of JOBS) {
    console.log(jobSql(job, supabaseUrl, supabaseKey))
    console.log('')
  }

  console.log('-- 登録結果の確認')
  console.log('SELECT jobname, schedule, active FROM cron.job ORDER BY jobname;')
  console.log('')
  // unschedule は同名ジョブしか外さない。旧手順でダッシュボードから作った別名ジョブが残ると二重に動く
  const names = JOBS.map((job) => `'${job.name}'`).join(',\n  ')
  console.log('-- 定義に無いジョブ（0行であること。残っていれば cron.unschedule(jobname) で外す）')
  console.log(`SELECT jobid, jobname, schedule FROM cron.job\nWHERE jobname NOT IN (\n  ${names}\n);`)
  console.log('')
  // SQL が壊れていても cron.schedule は通り、実行のたびに失敗するだけなので、登録の結果からは気付けない
  console.log('-- 直近の実行結果（5 分ほど待って、failed が無いこと。#292）')
  console.log(
    [
      'SELECT j.jobname, d.status, d.start_time, d.return_message',
      'FROM cron.job_run_details d JOIN cron.job j USING (jobid)',
      'ORDER BY d.start_time DESC LIMIT 20;',
    ].join('\n')
  )
}

main()
