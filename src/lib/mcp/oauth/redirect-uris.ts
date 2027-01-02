/**
 * 認可コードの送り先として登録を受け付ける相手。
 * クライアントの登録は誰でもできるので、Gemini の「カスタム」の連携が使う URL に絞る。
 *
 * ホストだけでは絞れない。Google の開発者なら誰でも、自分のプロジェクト ID の付いた URL を持てる。
 * `user_bound_custom-mcp-` は資料に無く、2027-01-01 に Gemini をつないで分かった形（#322）。
 * プロジェクト ID に `_` は使えないので、ほかの開発者の URL とは重ならない。
 * 末尾の英数字はつなぎ直すと変わりうるので、完全一致にはしない。
 *
 * https://developers.google.com/connected-apps/mcp/oauth
 */
const GEMINI_HOSTS = new Set([
  'oauth-redirect.googleusercontent.com',
  'oauth-redirect-sandbox.googleusercontent.com',
  'oauth-redirect-test.googleusercontent.com',
])
const GEMINI_PATH = /^\/[ra]\/user_bound_custom-mcp-[\w-]+$/

const isGemini = (url: URL) =>
  url.protocol === 'https:' && !url.port && GEMINI_HOSTS.has(url.hostname) && GEMINI_PATH.test(url.pathname)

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
