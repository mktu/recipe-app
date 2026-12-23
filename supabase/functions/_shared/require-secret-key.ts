import { createHash, timingSafeEqual } from 'node:crypto'

type GetEnv = (name: string) => string | undefined

/**
 * サーバー（Next.js / pg_cron）からの呼び出しだけを通す。通してよければ null、だめなら 401 を返す。
 *
 * config.toml の verify_jwt では代わりにならない。ブラウザに公開している publishable / anon キーも通すため
 */
export function requireSecretKey(req: Request, getEnv: GetEnv): Response | null {
  const tokens = [
    req.headers.get('apikey'),
    // 貼り付け済みの cron ジョブはこちらで送ってくる
    req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1],
  ]
  const keys = acceptedKeys(getEnv)
  if (tokens.some((token) => token && keys.some((key) => isSameKey(key, token)))) return null

  return new Response(JSON.stringify({ error: 'Unauthorized' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  })
}

/**
 * 呼び出し側の SUPABASE_SECRET_KEY は sb_secret_ 形式だが、SUPABASE_SERVICE_ROLE_KEY に入るのは旧形式の JWT。
 * sb_secret_ 形式は SUPABASE_SECRET_KEYS（キー名 → 値の JSON）に入るので、両方と照合する。
 * ローカルには SUPABASE_SECRET_KEYS が無いが、apikey で送れば gateway が旧形式の JWT に置き換える
 */
function acceptedKeys(getEnv: GetEnv): string[] {
  return [getEnv('SUPABASE_SERVICE_ROLE_KEY'), ...parseSecretKeys(getEnv('SUPABASE_SECRET_KEYS'))].filter(
    (key): key is string => typeof key === 'string' && key !== ''
  )
}

function parseSecretKeys(json: string | undefined): unknown[] {
  if (!json) return []
  try {
    return Object.values(JSON.parse(json) ?? {})
  } catch {
    console.error('[requireSecretKey] SUPABASE_SECRET_KEYS is not valid JSON')
    return []
  }
}

function isSameKey(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(a), digest(b))
}
