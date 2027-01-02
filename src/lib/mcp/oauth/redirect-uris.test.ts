import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAllowedRedirectUri } from './redirect-uris'

afterEach(() => vi.unstubAllEnvs())

describe('isAllowedRedirectUri', () => {
  it.each([
    'https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-0123456789abcdef01234567',
    'https://oauth-redirect-sandbox.googleusercontent.com/a/user_bound_custom-mcp-0123456789abcdef01234567',
  ])('Gemini の送り先は受け付ける: %s', (uri) => {
    expect(isAllowedRedirectUri(uri)).toBe(true)
  })

  it.each([
    'https://evil.example/r/user_bound_custom-mcp-0123',
    'https://oauth-redirect.googleusercontent.com/r/other-developer-project',
    'https://oauth-redirect.googleusercontent.com/r/custom-mcp-0123',
    'https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-0123/other',
    'https://oauth-redirect.googleusercontent.com.evil.example/r/user_bound_custom-mcp-0123',
    'https://oauth-redirect.googleusercontent.com@evil.example/r/user_bound_custom-mcp-0123',
    'https://evil@oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-0123',
    'https://oauth-redirect.googleusercontent.com:8443/r/user_bound_custom-mcp-0123',
    'https://oauth-redirect.googleusercontent.com/r/../other',
    'https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-0123#fragment',
    'http://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-0123',
    'http://localhost:3000/callback',
    'javascript:alert(1)',
    'not a url',
  ])('それ以外は断る: %s', (uri) => {
    expect(isAllowedRedirectUri(uri)).toBe(false)
  })

  it('localhost は開発中だけ受け付ける', () => {
    vi.stubEnv('NODE_ENV', 'development')
    expect(isAllowedRedirectUri('http://localhost:3939/callback')).toBe(true)
  })
})
