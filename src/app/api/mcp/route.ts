import {
  getOAuthProtectedResourceMetadataUrl,
  OAuthError,
  OAuthErrorCode,
  requireBearerAuth,
} from '@modelcontextprotocol/server'
import { MCP_PATH } from '@/lib/mcp/config'
import { MCP_SCOPE, verifyAccessToken } from '@/lib/mcp/oauth/tokens'
import { mcpRoute } from '@/lib/mcp/route'
import { mcpHandler } from '@/lib/mcp/server'

const verifier = {
  async verifyAccessToken(token: string) {
    const verified = await verifyAccessToken(token)
    if (!verified) throw new OAuthError(OAuthErrorCode.InvalidToken, 'トークンが無効です')
    const { clientId, expiresAt, lineUserId } = verified
    return { token, clientId, expiresAt, scopes: [MCP_SCOPE], extra: { lineUserId } }
  },
}

const handler = mcpRoute(async (request, config) => {
  const authInfo = await requireBearerAuth({
    verifier,
    resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(new URL(config.appUrl + MCP_PATH)),
  })(request)
  return authInfo instanceof Response ? authInfo : mcpHandler.fetch(request, { authInfo })
})

export { handler as GET, handler as POST, handler as DELETE }
