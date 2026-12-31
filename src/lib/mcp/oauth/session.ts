import type { NextRequest, NextResponse } from 'next/server'
import type { McpConfig } from '@/lib/mcp/config'

export const SESSION_COOKIE = 'mcp_oauth'
export const REQUEST_TTL_SECONDS = 10 * 60

export function readSession(request: NextRequest): string | null {
  return request.cookies.get(SESSION_COOKIE)?.value || null
}

/** SameSite=Lax なので、LINE から戻る GET では届き、他サイトからの許可の POST では届かない */
export function writeSession(response: NextResponse, config: McpConfig, session: string): void {
  response.cookies.set(SESSION_COOKIE, session, {
    httpOnly: true,
    secure: config.appUrl.startsWith('https:'),
    sameSite: 'lax',
    path: '/',
    maxAge: REQUEST_TTL_SECONDS,
  })
}

export function clearSession(response: NextResponse): void {
  response.cookies.delete(SESSION_COOKIE)
}
