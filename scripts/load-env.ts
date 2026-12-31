import { existsSync } from 'fs'
import path from 'path'
import { config } from 'dotenv'

/**
 * `--env=<名前>`（既定は local）の .env ファイルを読み、環境名を返す。
 *
 * シェルに残った別環境の値と混ざらないよう、ファイルの値を優先する。
 */
export function loadEnv(): string {
  const env = process.argv.find((arg) => arg.startsWith('--env='))?.split('=')[1] || 'local'
  const file = path.join(__dirname, '..', `.env.${env}`)
  if (!existsSync(file)) {
    console.error(`エラー: ${file} が見つかりません`)
    process.exit(1)
  }
  // dotenv は既定で標準出力に書くため、quiet が無いと MCP の通信が壊れる
  config({ path: file, override: true, quiet: true })
  // src/lib/db/client.ts は import した時点で公開キーを要求するが、ここでは使わない（.env.production には無い）
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||= 'unused'
  return env
}

export function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    console.error(`エラー: ${name} が設定されていません`)
    process.exit(1)
  }
  return value
}
