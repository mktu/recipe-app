export const MCP_PATH = '/api/mcp'
export const CONSENT_PATH = '/mcp/consent'

export interface McpConfig {
  /** 認可サーバーの issuer を兼ねる。末尾にスラッシュを付けない */
  appUrl: string
  allowedLineUserIds: string[]
}

/**
 * MCP の設定。許可する LINE アカウントが無い環境では null（機能ごと無いものとして扱う）。
 *
 * URL をリクエストの Host から作らないのは、認可の宛先を呼び出し側に決めさせないため。
 */
export function getMcpConfig(): McpConfig | null {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
  const allowedLineUserIds = (process.env.MCP_ALLOWED_LINE_USER_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  if (!appUrl || allowedLineUserIds.length === 0) return null
  return { appUrl: new URL(appUrl).origin, allowedLineUserIds }
}
