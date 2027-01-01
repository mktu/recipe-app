import { afterEach, describe, expect, it, vi } from 'vitest'
import { getMcpConfig } from './config'

afterEach(() => vi.unstubAllEnvs())

describe('getMcpConfig', () => {
  it.each(['', ' , '])('許可する LINE アカウントが無ければ使えない（%j）', (ids) => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com')
    vi.stubEnv('MCP_ALLOWED_LINE_USER_IDS', ids)
    expect(getMcpConfig()).toBeNull()
  })

  it('空白と末尾のスラッシュを除く', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.com/')
    vi.stubEnv('MCP_ALLOWED_LINE_USER_IDS', 'U1, U2')
    expect(getMcpConfig()).toEqual({ appUrl: 'https://example.com', allowedLineUserIds: ['U1', 'U2'] })
  })
})
