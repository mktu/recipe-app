import { NextResponse } from 'next/server'
import { CONSENT_PATH } from '@/lib/mcp/config'
import { attachUser, connectErrorUrl, deny, findAuthorization } from '@/lib/mcp/oauth/authorization'
import { fetchLineUserId, isValidLineState } from '@/lib/mcp/oauth/line-login'
import { readSession } from '@/lib/mcp/oauth/session'
import { mcpRoute } from '@/lib/mcp/route'

/** LINE ログインからの戻り先 */
export const GET = mcpRoute(async (request, config) => {
  const params = request.nextUrl.searchParams
  const session = readSession(request)
  const pending = await findAuthorization(session)
  if (!session || !pending || !isValidLineState(session, params.get('state'))) {
    return NextResponse.redirect(connectErrorUrl(config, 'expired'))
  }

  const code = params.get('code')
  if (!code) return NextResponse.redirect(await deny(pending))

  const lineUserId = await fetchLineUserId(config, session, code).catch((error) => {
    console.error('[mcp] LINE ログインに失敗しました', error)
    return null
  })
  if (!lineUserId) return NextResponse.redirect(connectErrorUrl(config, 'login_failed'))

  const failure = await attachUser(config, pending, lineUserId).catch((error) => {
    console.error('[mcp] 利用者を確認できませんでした', error)
    return 'login_failed' as const
  })
  return NextResponse.redirect(failure ? connectErrorUrl(config, failure) : config.appUrl + CONSENT_PATH)
})
