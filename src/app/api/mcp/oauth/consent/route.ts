import { NextResponse } from 'next/server'
import { approve, connectErrorUrl, deny, findAuthorization } from '@/lib/mcp/oauth/authorization'
import { clearSession, readSession } from '@/lib/mcp/oauth/session'
import { mcpRoute } from '@/lib/mcp/route'

/** 許可画面のフォームの送り先 */
export const POST = mcpRoute(async (request, config) => {
  const decision = (await request.formData()).get('decision')
  const pending = await findAuthorization(readSession(request))
  const next = pending && (decision === 'approve' ? await approve(pending) : await deny(pending))

  // 303 でないと、戻り先にも POST で送られる
  const response = NextResponse.redirect(next ?? connectErrorUrl(config, 'expired'), 303)
  clearSession(response)
  return response
})
