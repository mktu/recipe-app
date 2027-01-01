import { NextResponse } from 'next/server'
import { approve, connectErrorUrl, deny, findAuthorization } from '@/lib/mcp/oauth/authorization'
import { clearSession, readSession } from '@/lib/mcp/oauth/session'
import { mcpRoute } from '@/lib/mcp/route'

/** 許可画面のフォームの送り先 */
export const POST = mcpRoute(async (request, config) => {
  const form = await request.formData()
  const current = await findAuthorization(readSession(request))
  // 画面を開いたまま別の認可が始まると cookie が入れ替わる。見ていない方を許可させない
  const pending = current?.id === form.get('request_id') ? current : null
  const next = pending && (form.get('decision') === 'approve' ? await approve(pending) : await deny(pending))

  // 303 でないと、戻り先にも POST で送られる
  const response = NextResponse.redirect(next ?? connectErrorUrl(config, 'expired'), 303)
  clearSession(response)
  return response
})
