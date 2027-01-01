import { z } from 'zod'
import { findClient, insertClient, type McpOAuthClient } from '@/lib/db/queries/mcp-oauth'
import { hashSecret, randomSecret, safeEqual } from './secrets'
import { isAllowedRedirectUri } from './redirect-uris'

export const CLIENT_AUTH_METHODS = ['client_secret_basic', 'client_secret_post'] as const

const registration = z.object({
  // 登録は誰でもでき、行は自動では消えないので、1 件を小さく抑える
  redirect_uris: z.array(z.string().max(300).refine(isAllowedRedirectUri)).min(1).max(10),
  // シークレット無し（none）は断る。リフレッシュトークンを取り替えないので、漏れたときにそれだけで使えてしまう。
  // 省かれたときの既定は RFC 7591 のとおり
  token_endpoint_auth_method: z.enum(CLIENT_AUTH_METHODS).default('client_secret_basic'),
})

/** 登録の応答（RFC 7591 3.2.1）。受け付けられなければ null */
export async function registerClient(body: unknown) {
  const parsed = registration.safeParse(body)
  if (!parsed.success) return null
  const { redirect_uris, token_endpoint_auth_method } = parsed.data

  const secret = randomSecret()
  const clientId = await insertClient(redirect_uris, hashSecret(secret))
  return {
    client_id: clientId,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_secret: secret,
    client_secret_expires_at: 0,
    redirect_uris,
    token_endpoint_auth_method,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
  }
}

function readCredentials(request: Request, form: URLSearchParams): { id: string; secret: string } {
  const basic = request.headers.get('authorization')?.match(/^Basic (.+)$/i)?.[1]
  if (!basic) return { id: form.get('client_id') ?? '', secret: form.get('client_secret') ?? '' }
  const [id, secret = ''] = Buffer.from(basic, 'base64').toString('utf-8').split(':')
  return { id, secret }
}

/** シークレットの渡し方は、登録時の申告と違っても受け付ける（値が合っていれば安全さは変わらない） */
export async function authenticateClient(request: Request, form: URLSearchParams): Promise<McpOAuthClient | null> {
  const { id, secret } = readCredentials(request, form)
  const client = await findClient(id)
  if (!client?.secret_hash || !safeEqual(hashSecret(secret), client.secret_hash)) return null
  return client
}
