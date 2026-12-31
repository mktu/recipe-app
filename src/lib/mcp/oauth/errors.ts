import { NextResponse } from 'next/server'

const NO_STORE = { 'Cache-Control': 'no-store' }

/** OAuth のエラー応答（RFC 6749 5.2 / RFC 7591 3.2.2） */
export function oauthError(error: string, description: string, status = 400): NextResponse {
  return NextResponse.json({ error, error_description: description }, { status, headers: NO_STORE })
}

export function oauthJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export function mcpNotFound(): NextResponse {
  return NextResponse.json({ error: 'not_found' }, { status: 404 })
}
