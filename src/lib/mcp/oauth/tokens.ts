import {
  extendConnection,
  findAccessTokenOwner,
  insertAccessToken,
  insertConnection,
} from '@/lib/db/queries/mcp-connections'
import { takeRequestByCode, type McpOAuthClient } from '@/lib/db/queries/mcp-oauth'
import { getMcpConfig } from '@/lib/mcp/config'
import { hashSecret, randomSecret, verifyPkce } from './secrets'

export const MCP_SCOPE = 'notes:write'

const ACCESS_TOKEN_TTL_SECONDS = 60 * 60
/** 使うたびに延びる。この期間いちども使わなければ、連携は切れる */
const REFRESH_TOKEN_TTL_SECONDS = 90 * 24 * 60 * 60

const after = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString()

async function issue(connectionId: string, refreshToken: string) {
  const accessToken = randomSecret()
  await insertAccessToken(connectionId, hashSecret(accessToken), after(ACCESS_TOKEN_TTL_SECONDS))
  return {
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    refresh_token: refreshToken,
    scope: MCP_SCOPE,
  }
}

/** 認可コードをトークンに引き換える。受け付けられなければ null */
export async function exchangeCode(client: McpOAuthClient, form: URLSearchParams) {
  const request = await takeRequestByCode(hashSecret(form.get('code') ?? ''))
  if (!request?.user_id || new Date(request.expires_at) <= new Date()) return null
  if (request.client_id !== client.id || request.redirect_uri !== form.get('redirect_uri')) return null
  if (!verifyPkce(form.get('code_verifier') ?? '', request.code_challenge)) return null

  const refreshToken = randomSecret()
  const connectionId = await insertConnection({
    user_id: request.user_id,
    client_id: client.id,
    refresh_token_hash: hashSecret(refreshToken),
    expires_at: after(REFRESH_TOKEN_TTL_SECONDS),
  })
  return issue(connectionId, refreshToken)
}

/**
 * アクセストークンを更新する。受け付けられなければ null。
 *
 * リフレッシュトークンは取り替えず、同じものの期限を延ばす。Gemini が取り替えないことを求めているため
 * （取り替えると、応答が届かなかったときに連携が切れる）。https://developers.google.com/connected-apps/mcp/oauth
 */
export async function refreshAccessToken(client: McpOAuthClient, form: URLSearchParams) {
  const refreshToken = form.get('refresh_token') ?? ''
  const connectionId = await extendConnection(hashSecret(refreshToken), client.id, after(REFRESH_TOKEN_TTL_SECONDS))
  return connectionId && issue(connectionId, refreshToken)
}

export interface VerifiedToken {
  clientId: string
  lineUserId: string
  /** 秒 */
  expiresAt: number
}

/** 許可する LINE アカウントかどうかは呼び出しのたびに見る。設定から外せば、発行済みのトークンもすぐ使えなくなる */
export async function verifyAccessToken(token: string): Promise<VerifiedToken | null> {
  const owner = await findAccessTokenOwner(hashSecret(token))
  if (!owner || !getMcpConfig()?.allowedLineUserIds.includes(owner.lineUserId)) return null
  return { ...owner, expiresAt: Math.floor(new Date(owner.expiresAt).getTime() / 1000) }
}
