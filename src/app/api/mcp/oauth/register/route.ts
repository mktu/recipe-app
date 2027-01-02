import { registerClient } from '@/lib/mcp/oauth/clients'
import { oauthError, oauthJson } from '@/lib/mcp/oauth/errors'
import { mcpRoute } from '@/lib/mcp/route'

export const POST = mcpRoute(async (request) => {
  const client = await registerClient(await request.json().catch(() => null))
  return client ? oauthJson(client, 201) : oauthError('invalid_client_metadata', '登録できないクライアントです')
})
