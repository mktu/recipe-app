import { describe, expect, it, vi } from 'vitest'
import { requireSecretKey } from './require-secret-key'

const ENV: Record<string, string> = {
  SUPABASE_SERVICE_ROLE_KEY: 'legacy-service-role',
  SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'secret-default', batch: 'secret-batch' }),
}

function statusOf(headers: Record<string, string>, env: Record<string, string> = ENV) {
  const req = new Request('http://localhost/', { method: 'POST', headers })
  return requireSecretKey(req, (name) => env[name])?.status ?? null
}

describe('requireSecretKey', () => {
  it.each(['secret-default', 'secret-batch', 'legacy-service-role'])('サーバーのキー %s は通す', (key) => {
    expect(statusOf({ Authorization: `Bearer ${key}` })).toBeNull()
    expect(statusOf({ apikey: key })).toBeNull()
  })

  it('gateway が片方のヘッダーを書き換えても、もう片方が正しければ通す', () => {
    expect(statusOf({ apikey: 'secret-default', Authorization: 'Bearer rewritten' })).toBeNull()
    expect(statusOf({ apikey: 'publishable', Authorization: 'Bearer secret-default' })).toBeNull()
  })

  it('キーが無い・違うときは 401', () => {
    expect(statusOf({})).toBe(401)
    expect(statusOf({ Authorization: 'Bearer ' })).toBe(401)
    expect(statusOf({ Authorization: 'Bearer publishable' })).toBe(401)
    expect(statusOf({ apikey: 'publishable' })).toBe(401)
  })

  it('環境変数が無い・壊れているときは、誰も通さない', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(statusOf({ Authorization: 'Bearer undefined' }, {})).toBe(401)
    expect(statusOf({ Authorization: 'Bearer x' }, { SUPABASE_SECRET_KEYS: '{broken' })).toBe(401)
    expect(statusOf({ Authorization: 'Bearer ' }, { SUPABASE_SECRET_KEYS: '{"default":""}' })).toBe(401)
  })
})
