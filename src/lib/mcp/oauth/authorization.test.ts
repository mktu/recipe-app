import { describe, expect, it, vi } from 'vitest'
import { clientRedirectUrl, findAuthorizeError } from './authorization'
import { hashSecret, verifyPkce } from './secrets'

vi.mock('@/lib/db/client', () => ({ createServerClient: vi.fn() }))

const config = { appUrl: 'https://example.com', allowedLineUserIds: ['U1'] }
const valid = { response_type: 'code', code_challenge_method: 'S256', code_challenge: hashSecret('verifier') }
const check = (overrides: Record<string, string>) =>
  findAuthorizeError(config, new URLSearchParams({ ...valid, ...overrides }))

describe('findAuthorizeError', () => {
  it('正しいリクエストは通す', () => {
    expect(check({})).toBeNull()
    expect(check({ resource: 'https://example.com/api/mcp/' })).toBeNull()
  })

  it.each([
    [{ response_type: 'token' }, 'unsupported_response_type'],
    [{ code_challenge_method: 'plain' }, 'invalid_request'],
    [{ code_challenge: '' }, 'invalid_request'],
    [{ resource: 'https://other.example/mcp' }, 'invalid_target'],
  ])('%j は断る', (overrides, error) => {
    expect(check(overrides)).toBe(error)
  })
})

it('clientRedirectUrl は、もとのクエリを残して state を返す', () => {
  expect(clientRedirectUrl('https://a.example/r/x?k=1', 's&1', { code: 'c' })).toBe(
    'https://a.example/r/x?k=1&code=c&state=s%261'
  )
})

it('verifyPkce は RFC 7636 の例と一致する', () => {
  const challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
  expect(verifyPkce('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk', challenge)).toBe(true)
  expect(verifyPkce('wrong', challenge)).toBe(false)
})
