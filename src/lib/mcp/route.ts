import type { NextRequest } from 'next/server'
import { getMcpConfig, type McpConfig } from './config'
import { mcpNotFound, oauthError } from './oauth/errors'

type Handler = (request: NextRequest, config: McpConfig) => Promise<Response>

/** MCP の入口に共通の扱い。設定が無い環境では、機能ごと無いものとして 404 を返す */
export function mcpRoute(handler: Handler) {
  return async (request: NextRequest): Promise<Response> => {
    const config = getMcpConfig()
    if (!config) return mcpNotFound()
    try {
      return await handler(request, config)
    } catch (error) {
      console.error(`[mcp] ${request.nextUrl.pathname}`, error)
      return oauthError('server_error', 'エラーが発生しました', 500)
    }
  }
}
