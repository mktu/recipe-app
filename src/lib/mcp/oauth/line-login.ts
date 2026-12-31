import { hashSecret, safeEqual } from './secrets'
import type { McpConfig } from '@/lib/mcp/config'

/** LINE Developers の LINE Login チャネルに、コールバック URL として登録しておく */
export const LINE_CALLBACK_PATH = '/api/mcp/oauth/callback'

/** state と nonce は cookie の値から導く。別に保存せずに、同じブラウザの続きであることを確かめられる */
const deriveState = (session: string) => hashSecret(`line-state:${session}`)
const deriveNonce = (session: string) => hashSecret(`line-nonce:${session}`)

/** LIFF と同じチャネルを使う（チャネルが違っても userId は同じだが、設定を増やさないため） */
function getChannel() {
  const id = process.env.NEXT_PUBLIC_LIFF_ID?.split('-')[0]
  const secret = process.env.LINE_LOGIN_CHANNEL_SECRET
  if (!id || !secret) throw new Error('NEXT_PUBLIC_LIFF_ID または LINE_LOGIN_CHANNEL_SECRET が未設定です')
  return { id, secret }
}

export function buildLineLoginUrl(config: McpConfig, session: string): string {
  const url = new URL('https://access.line.me/oauth2/v2.1/authorize')
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: getChannel().id,
    redirect_uri: config.appUrl + LINE_CALLBACK_PATH,
    state: deriveState(session),
    nonce: deriveNonce(session),
    scope: 'openid',
  }).toString()
  return url.toString()
}

export function isValidLineState(session: string, state: string | null): boolean {
  return !!state && safeEqual(state, deriveState(session))
}

async function postForm(path: string, body: Record<string, string>) {
  const res = await fetch(`https://api.line.me/oauth2/v2.1/${path}`, {
    method: 'POST',
    body: new URLSearchParams(body),
  })
  if (!res.ok) throw new Error(`LINE Login の ${path} が ${res.status} を返しました`)
  return res.json()
}

/** LINE の認可コードから、検証済みの userId を得る */
export async function fetchLineUserId(config: McpConfig, session: string, code: string): Promise<string> {
  const channel = getChannel()
  const token = await postForm('token', {
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.appUrl + LINE_CALLBACK_PATH,
    client_id: channel.id,
    client_secret: channel.secret,
  })
  const claims = await postForm('verify', {
    id_token: token.id_token,
    client_id: channel.id,
    nonce: deriveNonce(session),
  })
  if (typeof claims.sub !== 'string' || claims.aud !== channel.id) throw new Error('LINE の ID トークンが不正です')
  return claims.sub
}
