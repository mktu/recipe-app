import {
  approveRequest,
  deleteRequest,
  findPendingRequest,
  insertRequest,
  setRequestUser,
  type McpOAuthClient,
  type McpOAuthRequest,
} from '@/lib/db/queries/mcp-oauth'
import { createServerClient } from '@/lib/db/client'
import { getUserIdByLineUserId } from '@/lib/db/queries/users'
import { CONSENT_PATH, MCP_PATH, type McpConfig } from '@/lib/mcp/config'
import { hashSecret, randomSecret } from './secrets'
import { REQUEST_TTL_SECONDS } from './session'

const CODE_TTL_SECONDS = 60

/** 許可画面に出す失敗の理由 */
export type ConnectError = 'expired' | 'not_allowed' | 'no_account' | 'login_failed'

const after = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString()

export function connectErrorUrl(config: McpConfig, error: ConnectError): string {
  return `${config.appUrl}${CONSENT_PATH}?error=${error}`
}

export function clientRedirectUrl(redirectUri: string, state: string | null, params: Record<string, string>): string {
  const url = new URL(redirectUri)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  if (state !== null) url.searchParams.set('state', state)
  return url.toString()
}

/** 認可リクエストの誤り。無ければ null。送り先の確認は済んでいる前提で、誤りはクライアントに送り返す */
export function findAuthorizeError(config: McpConfig, params: URLSearchParams): string | null {
  if (params.get('response_type') !== 'code') return 'unsupported_response_type'
  if (params.get('code_challenge_method') !== 'S256') return 'invalid_request'
  if (!/^[\w-]{43}$/.test(params.get('code_challenge') ?? '')) return 'invalid_request'
  const resource = params.get('resource')
  if (resource && resource.replace(/\/$/, '') !== config.appUrl + MCP_PATH) return 'invalid_target'
  return null
}

/** 認可を始め、ブラウザに持たせる cookie の値を返す */
export async function startAuthorization(client: McpOAuthClient, params: URLSearchParams): Promise<string> {
  const session = randomSecret()
  await insertRequest({
    client_id: client.id,
    redirect_uri: params.get('redirect_uri')!,
    client_state: params.get('state'),
    code_challenge: params.get('code_challenge')!,
    session_hash: hashSecret(session),
    expires_at: after(REQUEST_TTL_SECONDS),
  })
  return session
}

export async function findAuthorization(session: string | null): Promise<McpOAuthRequest | null> {
  return session ? findPendingRequest(hashSecret(session)) : null
}

/** ログインした LINE アカウントを認可に結び付ける。使えないアカウントなら理由を返す */
export async function attachUser(
  config: McpConfig,
  request: McpOAuthRequest,
  lineUserId: string
): Promise<ConnectError | null> {
  if (!config.allowedLineUserIds.includes(lineUserId)) return 'not_allowed'
  const userId = await getUserIdByLineUserId(createServerClient(), lineUserId)
  if (!userId) return 'no_account'
  await setRequestUser(request.id, userId)
  return null
}

/** 許可して、クライアントに戻る URL を返す。LINE ログインが済んでいない・処理済みなら null */
export async function approve(request: McpOAuthRequest): Promise<string | null> {
  const code = randomSecret()
  if (!(await approveRequest(request.id, hashSecret(code), after(CODE_TTL_SECONDS)))) return null
  return clientRedirectUrl(request.redirect_uri, request.client_state, { code })
}

export async function deny(request: McpOAuthRequest): Promise<string> {
  await deleteRequest(request.id)
  return clientRedirectUrl(request.redirect_uri, request.client_state, { error: 'access_denied' })
}
