import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAllowedRedirectUri } from './redirect-uris'

afterEach(() => vi.unstubAllEnvs())

describe('isAllowedRedirectUri', () => {
  it.each([
    'https://oauth-redirect.googleusercontent.com/r/project',
    'https://oauth-redirect-sandbox.googleusercontent.com/a/project',
  ])('Gemini の送り先は受け付ける: %s', (uri) => {
    expect(isAllowedRedirectUri(uri)).toBe(true)
  })

  it.each([
    'https://evil.example/r/project',
    'https://oauth-redirect.googleusercontent.com.evil.example/r/project',
    'https://oauth-redirect.googleusercontent.com@evil.example/r/project',
    'https://evil@oauth-redirect.googleusercontent.com/r/project',
    'https://oauth-redirect.googleusercontent.com:8443/r/project',
    'https://oauth-redirect.googleusercontent.com/r/../other',
    'https://oauth-redirect.googleusercontent.com/r/project#fragment',
    'http://oauth-redirect.googleusercontent.com/r/project',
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
