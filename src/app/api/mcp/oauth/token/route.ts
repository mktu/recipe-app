import { authenticateClient } from '@/lib/mcp/oauth/clients'
import { oauthError, oauthJson } from '@/lib/mcp/oauth/errors'
import { exchangeCode, refreshAccessToken } from '@/lib/mcp/oauth/tokens'
import { mcpRoute } from '@/lib/mcp/route'

const grants = new Map([
  ['authorization_code', exchangeCode],
  ['refresh_token', refreshAccessToken],
])

export const POST = mcpRoute(async (request) => {
  const form = new URLSearchParams(await request.text())
  const client = await authenticateClient(request, form)
  if (!client) return oauthError('invalid_client', 'クライアントを確認できません', 401)

  const grant = grants.get(form.get('grant_type') ?? '')
  if (!grant) return oauthError('unsupported_grant_type', '対応していない grant_type です')

  const tokens = await grant(client, form)
  return tokens ? oauthJson(tokens) : oauthError('invalid_grant', 'コードまたはトークンが無効です')
})
