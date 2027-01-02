import { oauthMetadataResponse } from '@modelcontextprotocol/server'
import { mcpNotFound } from '@/lib/mcp/oauth/errors'
import { buildMetadata } from '@/lib/mcp/oauth/metadata'
import { mcpRoute } from '@/lib/mcp/route'

const handler = mcpRoute(
  async (request, config) => oauthMetadataResponse(request, buildMetadata(config)) ?? mcpNotFound()
)

export { handler as GET, handler as OPTIONS }
