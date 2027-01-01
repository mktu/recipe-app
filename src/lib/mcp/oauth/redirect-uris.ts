/**
 * 認可コードの送り先として登録を受け付ける相手。
 * クライアントの登録は誰でもできるので、送り先を Google の連携用の URL に絞る。
 *
 * この URL は Google の開発者なら自分のプロジェクトの分を持てるので、Gemini だけには絞れていない。
 * Gemini が使うプロジェクトは資料に無く、つないでみて分かったら完全一致に変える（#322）。
 *
 * https://developers.google.com/connected-apps/mcp/oauth
 */
const GEMINI_HOSTS = new Set([
  'oauth-redirect.googleusercontent.com',
  'oauth-redirect-sandbox.googleusercontent.com',
  'oauth-redirect-test.googleusercontent.com',
])

const isGemini = (url: URL) =>
  url.protocol === 'https:' && !url.port && GEMINI_HOSTS.has(url.hostname) && /^\/[ra]\/./.test(url.pathname)

const isLocalDevelopment = (url: URL) =>
  process.env.NODE_ENV === 'development' && url.protocol === 'http:' && url.hostname === 'localhost'

export function isAllowedRedirectUri(value: string): boolean {
  if (!URL.canParse(value)) return false
  const url = new URL(value)
  if (url.username || url.password || url.hash) return false
  return isGemini(url) || isLocalDevelopment(url)
}

/** 許可画面に出す接続先の名前。クライアントの自己申告の名前は偽れるので、送り先から決める */
export function describeRedirectUri(value: string): string {
  const { hostname } = new URL(value)
  return GEMINI_HOSTS.has(hostname) ? 'Gemini' : hostname
}
