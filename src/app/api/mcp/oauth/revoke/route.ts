import { deleteConnectionByToken } from '@/lib/db/queries/mcp-connections'
import { authenticateClient } from '@/lib/mcp/oauth/clients'
import { oauthError, oauthJson } from '@/lib/mcp/oauth/errors'
import { hashSecret } from '@/lib/mcp/oauth/secrets'
import { mcpRoute } from '@/lib/mcp/route'

/** AI 側で連携を外したときに呼ばれる（RFC 7009）。知らないトークンでも 200 を返すのは仕様どおり */
export const POST = mcpRoute(async (request) => {
  const form = new URLSearchParams(await request.text())
  const client = await authenticateClient(request, form)
  if (!client) return oauthError('invalid_client', 'クライアントを確認できません', 401)
  await deleteConnectionByToken(hashSecret(form.get('token') ?? ''), client.id)
  return oauthJson({})
})
