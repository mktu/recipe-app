import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findClient, insertClient } from '@/lib/db/queries/mcp-oauth'
import { authenticateClient, registerClient } from './clients'
import { hashSecret } from './secrets'

vi.mock('@/lib/db/queries/mcp-oauth', () => ({ findClient: vi.fn(), insertClient: vi.fn() }))

const redirect_uris = ['https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-0123']

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(insertClient).mockResolvedValue('client-1')
})

describe('registerClient', () => {
  it('シークレットを渡し、ハッシュだけを保存する', async () => {
    const client = await registerClient({ redirect_uris })
    expect(client?.token_endpoint_auth_method).toBe('client_secret_basic')
    expect(insertClient).toHaveBeenCalledWith(redirect_uris, hashSecret(client!.client_secret))
  })

  it('シークレット無しの登録は断る', async () => {
    expect(await registerClient({ redirect_uris, token_endpoint_auth_method: 'none' })).toBeNull()
    expect(insertClient).not.toHaveBeenCalled()
  })
})

describe('authenticateClient', () => {
  const authenticate = (secret_hash: string | null, secret: string) => {
    vi.mocked(findClient).mockResolvedValue({ id: 'client-1', secret_hash, redirect_uris })
    const form = new URLSearchParams({ client_id: 'client-1', client_secret: secret })
    return authenticateClient(new Request('https://example.com', { method: 'POST' }), form)
  }

  it('シークレットが合えば通す', async () => {
    expect(await authenticate(hashSecret('s'), 's')).toMatchObject({ id: 'client-1' })
  })

  it.each([
    ['違う', hashSecret('s'), 'x'],
    ['空', hashSecret('s'), ''],
    ['登録に無い', null, ''],
  ])('シークレットが%sなら断る', async (_, hash, secret) => {
    expect(await authenticate(hash, secret)).toBeNull()
  })
})
