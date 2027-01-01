import { NextResponse } from 'next/server'
import { DEV_USER } from '@/lib/auth/constants'
import { findClient } from '@/lib/db/queries/mcp-oauth'
import { CONSENT_PATH } from '@/lib/mcp/config'
import {
  attachUser,
  clientRedirectUrl,
  connectErrorUrl,
  findAuthorization,
  findAuthorizeError,
  startAuthorization,
} from '@/lib/mcp/oauth/authorization'
import { oauthError } from '@/lib/mcp/oauth/errors'
import { buildLineLoginUrl } from '@/lib/mcp/oauth/line-login'
import { isAllowedRedirectUri } from '@/lib/mcp/oauth/redirect-uris'
import { writeSession } from '@/lib/mcp/oauth/session'
import { mcpRoute } from '@/lib/mcp/route'

/** LIFF を使わない手元の環境では、LINE ログインを省いて開発ユーザーで進める（DevAuthProvider と同じ） */
const skipsLineLogin = () => process.env.NODE_ENV === 'development' && !process.env.NEXT_PUBLIC_LIFF_ID

export const GET = mcpRoute(async (request, config) => {
  const params = request.nextUrl.searchParams
  const client = await findClient(params.get('client_id') ?? '')
  const redirectUri = params.get('redirect_uri') ?? ''
  // 送り先を確かめられないうちは、エラーでもリダイレクトしない（オープンリダイレクトになる）
  // 登録時にも見ているが、あとで送り先を絞ったときに登録済みのクライアントにも効かせる
  if (!client?.redirect_uris.includes(redirectUri) || !isAllowedRedirectUri(redirectUri)) {
    return oauthError('invalid_request', 'client_id または redirect_uri が不正です')
  }

  const error = findAuthorizeError(config, params)
  if (error) return NextResponse.redirect(clientRedirectUrl(redirectUri, params.get('state'), { error }))

  const session = await startAuthorization(client, params)
  let next = config.appUrl + CONSENT_PATH
  if (skipsLineLogin()) {
    const pending = await findAuthorization(session)
    const failure = pending && (await attachUser(config, pending, DEV_USER.lineUserId))
    if (failure) next = connectErrorUrl(config, failure)
  } else {
    next = buildLineLoginUrl(config, session)
  }

  const response = NextResponse.redirect(next)
  writeSession(response, config, session)
  return response
})
